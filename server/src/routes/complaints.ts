import { Router, type Request } from 'express';
import { z } from 'zod';
import { getDb, save } from '../db/store';
import { requireAuth, requireRole } from '../middleware/auth';
import { toMedia, upload } from '../middleware/upload';
import { ACTIVE_JOB_STATUSES, CATEGORIES, CATEGORY_SPECIALIZATION, PRIORITIES, STATUSES } from '../lib/constants';
import { broadcastComplaint, logActivity, notify, societyAdminIds } from '../lib/notify';
import { actorOf, ah, HttpError, nowIso, publicUser, uid } from '../lib/util';
import type { Complaint, MediaFile, Priority, Status, User } from '../types';

const router = Router();
router.use(requireAuth);

// ---------- helpers ----------

export function canView(u: User, c: Complaint) {
  switch (u.role) {
    case 'SUPER_ADMIN':
      return true;
    case 'SOCIETY_ADMIN':
      return c.societyId === u.societyId;
    case 'RESIDENT':
      return c.residentId === u.id;
    case 'TECHNICIAN':
      return c.technicianId === u.id;
  }
}

export function scopedComplaints(u: User) {
  return getDb().complaints.filter((c) => canView(u, c));
}

export function workloadOf(techId: string) {
  return getDb().complaints.filter((c) => c.technicianId === techId && ACTIVE_JOB_STATUSES.includes(c.status)).length;
}

export function populate(c: Complaint) {
  const db = getDb();
  const resident = db.users.find((u) => u.id === c.residentId);
  const tech = c.technicianId ? db.users.find((u) => u.id === c.technicianId) : null;
  const society = db.societies.find((s) => s.id === c.societyId);
  return {
    ...c,
    resident: resident ? { id: resident.id, name: resident.name, email: resident.email, phone: resident.phone, flat: resident.flat, building: resident.building } : null,
    technician: tech ? { id: tech.id, name: tech.name, phone: tech.phone, email: tech.email, specialization: tech.specialization } : null,
    society: society ? { id: society.id, name: society.name, code: society.code, location: society.location } : null,
  };
}

function load(req: Request) {
  const c = getDb().complaints.find((x) => x.id === req.params.id || x.code === req.params.id);
  // Respond 404 (not 403) for out-of-scope records so IDs from other societies are not confirmable.
  if (!c || !canView(req.user!, c)) throw new HttpError(404, 'Complaint not found');
  return c;
}

function expect(c: Complaint, allowed: Status[], action: string) {
  if (!allowed.includes(c.status)) {
    throw new HttpError(409, `Cannot ${action} while complaint is ${c.status.replace('_', ' ').toLowerCase()}`);
  }
}

function addEvent(c: Complaint, user: User, status: Status, action: string, remarks?: string, images?: MediaFile[]) {
  const at = nowIso();
  c.timeline.push({ id: uid(), status, action, by: actorOf(user), at, remarks: remarks || undefined, images: images?.length ? images : undefined });
  c.status = status;
  c.updatedAt = at;
}

function nextCode(societyId: string) {
  const db = getDb();
  const society = db.societies.find((s) => s.id === societyId)!;
  const year = new Date().getFullYear();
  const key = `${society.code}-${year}`;
  db.counters[key] = (db.counters[key] || 0) + 1;
  return `SC-${society.code}-${year}-${String(db.counters[key]).padStart(4, '0')}`;
}

function finish(res: import('express').Response, c: Complaint, extra: string[] = []) {
  save();
  broadcastComplaint(c, extra);
  res.json(populate(c));
}

const remarksSchema = z.object({ remarks: z.string().trim().max(1000).optional().default('') });
const requiredRemarks = z.object({ remarks: z.string().trim().min(3, 'Please add a short remark').max(1000) });

// ---------- list / read ----------

router.get('/', (req, res) => {
  const u = req.user!;
  const { status, category, priority, q, societyId, assigned, technicianId } = req.query as Record<string, string | undefined>;
  let list = scopedComplaints(u);
  if (societyId && u.role === 'SUPER_ADMIN') list = list.filter((c) => c.societyId === societyId);
  if (status) {
    const set = status.split(',');
    list = list.filter((c) => set.includes(c.status));
  }
  if (category) list = list.filter((c) => c.category === category);
  if (priority) list = list.filter((c) => c.priority === priority);
  if (technicianId && u.role !== 'RESIDENT') list = list.filter((c) => c.technicianId === technicianId);
  if (assigned === 'false') list = list.filter((c) => !c.technicianId && ['SUBMITTED', 'UNDER_REVIEW'].includes(c.status));
  const populated = list.map(populate);
  const query = q?.trim().toLowerCase();
  const filtered = query
    ? populated.filter((c) =>
        [c.code, c.title, c.description, c.category, c.flat, c.resident?.name, c.technician?.name, c.society?.name]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(query)),
      )
    : populated;
  filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json(filtered);
});

router.get('/meta', (_req, res) => {
  res.json({ categories: CATEGORIES, categorySpecialization: CATEGORY_SPECIALIZATION, statuses: STATUSES, priorities: PRIORITIES });
});

router.get('/:id', (req, res) => {
  res.json(populate(load(req)));
});

// ---------- resident: create ----------

const createSchema = z.object({
  title: z.string().trim().min(5, 'Title must be at least 5 characters').max(120),
  category: z.string().refine((v) => v in CATEGORIES, 'Select a valid category'),
  subcategory: z.string().trim().min(1, 'Select a subcategory'),
  description: z.string().trim().min(10, 'Please describe the issue (min 10 characters)').max(2000),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'EMERGENCY']),
  flat: z.string().trim().optional(),
  preferredVisitTime: z.string().trim().max(80).optional().default(''),
  contactPhone: z.string().trim().regex(/^[0-9+\-\s]{8,16}$/, 'Enter a valid contact number'),
});

router.post(
  '/',
  requireRole('RESIDENT'),
  upload.array('images', 6),
  ah(async (req, res) => {
    const u = req.user!;
    const body = createSchema.parse(req.body);
    if (!CATEGORIES[body.category].includes(body.subcategory)) throw new HttpError(400, 'Select a valid subcategory');
    const db = getDb();
    const max = db.settings.maxImagesPerComplaint;
    const files = (req.files as Express.Multer.File[]) || [];
    if (files.length > max) throw new HttpError(400, `You can upload up to ${max} photos`);
    // Society / building / flat always come from the resident's own profile - never from the client.
    if (body.flat && body.flat !== u.flat) throw new HttpError(403, 'You can only raise complaints for your own flat');
    const at = nowIso();
    const c: Complaint = {
      id: uid(),
      code: nextCode(u.societyId!),
      societyId: u.societyId!,
      residentId: u.id,
      title: body.title,
      category: body.category,
      subcategory: body.subcategory,
      description: body.description,
      building: u.building || '',
      flat: u.flat || '',
      priority: body.priority as Priority,
      status: 'SUBMITTED',
      images: await toMedia(files, 'complaint', actorOf(u)),
      preferredVisitTime: body.preferredVisitTime,
      contactPhone: body.contactPhone,
      technicianId: null,
      assignmentStatus: null,
      assignmentInstructions: '',
      adminRemarks: [],
      technicianRemarks: [],
      evidence: [],
      timeline: [],
      feedback: null,
      reopenCount: 0,
      createdAt: at,
      updatedAt: at,
      resolvedAt: null,
      closedAt: null,
    };
    addEvent(c, u, 'SUBMITTED', 'Complaint submitted', undefined, c.images);
    db.complaints.push(c);
    notify(societyAdminIds(c.societyId), {
      type: 'NEW_COMPLAINT',
      title: `New ${c.priority === 'EMERGENCY' ? 'EMERGENCY ' : ''}complaint ${c.code}`,
      message: `${u.name} (${c.flat}) reported "${c.title}"`,
      complaintId: c.id,
    });
    logActivity(c.societyId, actorOf(u), 'raised complaint', c.code);
    save();
    broadcastComplaint(c);
    res.status(201).json(populate(c));
  }),
);

// ---------- society admin actions ----------

const admin = requireRole('SOCIETY_ADMIN');

router.get('/:id/technicians', requireRole('SOCIETY_ADMIN', 'SUPER_ADMIN'), (req, res) => {
  const c = load(req);
  const recommended = CATEGORY_SPECIALIZATION[c.category] || [];
  const techs = getDb()
    .users.filter((u) => u.role === 'TECHNICIAN' && u.societyId === c.societyId)
    .map((t) => ({
      ...publicUser(t),
      workload: workloadOf(t.id),
      recommended: recommended.length === 0 || recommended.includes(t.specialization!),
    }))
    .sort((a, b) => Number(b.recommended) - Number(a.recommended) || a.workload - b.workload);
  res.json({ recommendedSpecializations: recommended, technicians: techs });
});

router.post(
  '/:id/review',
  admin,
  ah((req, res) => {
    const c = load(req);
    expect(c, ['SUBMITTED'], 'start review');
    addEvent(c, req.user!, 'UNDER_REVIEW', 'Admin reviewing complaint', remarksSchema.parse(req.body).remarks);
    notify([c.residentId], { type: 'UNDER_REVIEW', title: `${c.code} is under review`, message: `${req.user!.name} is reviewing your complaint.`, complaintId: c.id });
    finish(res, c);
  }),
);

router.post(
  '/:id/assign',
  admin,
  ah((req, res) => {
    const c = load(req);
    expect(c, ['SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'ON_HOLD'], 'assign a technician');
    const body = z.object({ technicianId: z.string().min(1, 'Select a technician'), instructions: z.string().trim().max(1000).optional().default('') }).parse(req.body);
    const tech = getDb().users.find((u) => u.id === body.technicianId);
    if (!tech || tech.role !== 'TECHNICIAN' || tech.societyId !== c.societyId) throw new HttpError(400, 'Technician not found in this society');
    if (!tech.active) throw new HttpError(400, `${tech.name} is currently inactive`);
    if (tech.id === c.technicianId && c.assignmentStatus !== 'REJECTED') throw new HttpError(409, `${tech.name} is already assigned`);
    const previous = c.technicianId;
    const reassign = !!previous;
    c.technicianId = tech.id;
    c.assignmentStatus = 'PENDING';
    c.assignmentInstructions = body.instructions;
    addEvent(c, req.user!, 'ASSIGNED', `${reassign ? 'Reassigned' : 'Assigned'} to ${tech.name} (${tech.specialization})`, body.instructions);
    notify([tech.id], { type: 'ASSIGNED', title: `New job assigned: ${c.code}`, message: `${c.title} - Flat ${c.flat}. Priority ${c.priority}.`, complaintId: c.id });
    notify([c.residentId], { type: 'ASSIGNED', title: `Technician assigned to ${c.code}`, message: `${tech.name} (${tech.specialization}) will handle your complaint.`, complaintId: c.id });
    if (previous && previous !== tech.id) {
      notify([previous], { type: 'UNASSIGNED', title: `${c.code} reassigned`, message: `This job has been reassigned to another technician.`, complaintId: c.id });
    }
    logActivity(c.societyId, actorOf(req.user!), `assigned ${tech.name} to`, c.code);
    finish(res, c, previous ? [previous] : []);
  }),
);

router.patch(
  '/:id/priority',
  admin,
  ah((req, res) => {
    const c = load(req);
    if (['CLOSED', 'REJECTED'].includes(c.status)) throw new HttpError(409, 'Priority cannot be changed on a closed complaint');
    const body = z.object({ priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'EMERGENCY']), remarks: z.string().trim().max(500).optional().default('') }).parse(req.body);
    if (body.priority === c.priority) throw new HttpError(409, 'Priority is unchanged');
    const old = c.priority;
    c.priority = body.priority;
    addEvent(c, req.user!, c.status, `Priority changed from ${old} to ${body.priority}`, body.remarks);
    notify([c.residentId, c.technicianId], { type: 'PRIORITY', title: `${c.code} priority updated`, message: `Priority changed to ${body.priority}.`, complaintId: c.id });
    finish(res, c);
  }),
);

router.post(
  '/:id/remarks',
  requireRole('SOCIETY_ADMIN'),
  ah((req, res) => {
    const c = load(req);
    const { remarks } = requiredRemarks.parse(req.body);
    c.adminRemarks.push({ id: uid(), by: actorOf(req.user!), text: remarks, at: nowIso() });
    addEvent(c, req.user!, c.status, 'Admin remark added', remarks);
    notify([c.residentId, c.technicianId], { type: 'REMARK', title: `Admin remark on ${c.code}`, message: remarks.slice(0, 120), complaintId: c.id });
    finish(res, c);
  }),
);

router.post(
  '/:id/reject',
  admin,
  ah((req, res) => {
    const c = load(req);
    expect(c, ['SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED'], 'reject');
    const { remarks } = requiredRemarks.parse(req.body);
    const tech = c.technicianId;
    c.adminRemarks.push({ id: uid(), by: actorOf(req.user!), text: remarks, at: nowIso() });
    c.technicianId = null;
    c.assignmentStatus = null;
    c.closedAt = nowIso();
    addEvent(c, req.user!, 'REJECTED', 'Complaint rejected by admin', remarks);
    notify([c.residentId, tech], { type: 'REJECTED', title: `${c.code} was rejected`, message: remarks, complaintId: c.id });
    finish(res, c, tech ? [tech] : []);
  }),
);

router.post(
  '/:id/verify',
  admin,
  ah((req, res) => {
    const c = load(req);
    expect(c, ['RESOLVED'], 'verify');
    const { remarks } = remarksSchema.parse(req.body);
    if (remarks) c.adminRemarks.push({ id: uid(), by: actorOf(req.user!), text: remarks, at: nowIso() });
    addEvent(c, req.user!, 'VERIFIED', 'Work verified by admin', remarks);
    notify([c.residentId], { type: 'VERIFIED', title: `${c.code} verified`, message: 'The work has been verified. Please share your feedback.', complaintId: c.id });
    notify([c.technicianId], { type: 'VERIFIED', title: `Job ${c.code} verified`, message: `${req.user!.name} verified your work.`, complaintId: c.id });
    logActivity(c.societyId, actorOf(req.user!), 'verified', c.code);
    finish(res, c);
  }),
);

router.post(
  '/:id/rework',
  admin,
  ah((req, res) => {
    const c = load(req);
    expect(c, ['RESOLVED'], 'send back for rework');
    const { remarks } = requiredRemarks.parse(req.body);
    c.adminRemarks.push({ id: uid(), by: actorOf(req.user!), text: remarks, at: nowIso() });
    c.resolvedAt = null;
    addEvent(c, req.user!, 'IN_PROGRESS', 'Sent back for rework', remarks);
    notify([c.technicianId], { type: 'REWORK', title: `Rework requested on ${c.code}`, message: remarks, complaintId: c.id });
    notify([c.residentId], { type: 'REWORK', title: `${c.code} reopened for rework`, message: 'The admin requested additional work.', complaintId: c.id });
    finish(res, c);
  }),
);

router.post(
  '/:id/close',
  admin,
  ah((req, res) => {
    const c = load(req);
    expect(c, ['VERIFIED'], 'close');
    const { remarks } = remarksSchema.parse(req.body);
    c.closedAt = nowIso();
    addEvent(c, req.user!, 'CLOSED', 'Complaint closed', remarks);
    notify([c.residentId, c.technicianId], { type: 'CLOSED', title: `${c.code} closed`, message: 'This complaint has been closed.', complaintId: c.id });
    finish(res, c);
  }),
);

// ---------- technician actions ----------

const tech = requireRole('TECHNICIAN');

router.post(
  '/:id/accept',
  tech,
  ah((req, res) => {
    const c = load(req);
    if (c.status !== 'ASSIGNED' || c.assignmentStatus !== 'PENDING') throw new HttpError(409, 'This assignment is not awaiting your response');
    c.assignmentStatus = 'ACCEPTED';
    addEvent(c, req.user!, 'ACCEPTED', 'Technician accepted the assignment', remarksSchema.parse(req.body).remarks);
    notify([...societyAdminIds(c.societyId)], { type: 'ACCEPTED', title: `${req.user!.name} accepted ${c.code}`, message: c.title, complaintId: c.id });
    notify([c.residentId], { type: 'ACCEPTED', title: `${c.code} accepted`, message: `${req.user!.name} accepted your job and will visit soon.`, complaintId: c.id });
    finish(res, c);
  }),
);

router.post(
  '/:id/decline',
  tech,
  ah((req, res) => {
    const c = load(req);
    if (c.status !== 'ASSIGNED' || c.assignmentStatus !== 'PENDING') throw new HttpError(409, 'This assignment is not awaiting your response');
    const { remarks } = requiredRemarks.parse(req.body);
    const me = req.user!;
    c.technicianRemarks.push({ id: uid(), by: actorOf(me), text: `Declined: ${remarks}`, at: nowIso() });
    c.technicianId = null;
    c.assignmentStatus = 'REJECTED';
    addEvent(c, me, 'UNDER_REVIEW', `${me.name} declined the assignment`, remarks);
    notify(societyAdminIds(c.societyId), { type: 'DECLINED', title: `${me.name} declined ${c.code}`, message: `Reason: ${remarks}. Please reassign.`, complaintId: c.id });
    finish(res, c, [me.id]);
  }),
);

router.post(
  '/:id/start',
  tech,
  ah((req, res) => {
    const c = load(req);
    expect(c, ['ACCEPTED', 'ON_HOLD'], 'start work');
    const resumed = c.status === 'ON_HOLD';
    addEvent(c, req.user!, 'IN_PROGRESS', resumed ? 'Work resumed' : 'Work started', remarksSchema.parse(req.body).remarks);
    notify([c.residentId, ...societyAdminIds(c.societyId)], { type: 'IN_PROGRESS', title: `Work ${resumed ? 'resumed' : 'started'} on ${c.code}`, message: `${req.user!.name} is working on "${c.title}".`, complaintId: c.id });
    finish(res, c);
  }),
);

router.post(
  '/:id/hold',
  tech,
  ah((req, res) => {
    const c = load(req);
    expect(c, ['IN_PROGRESS'], 'put on hold');
    const { remarks } = requiredRemarks.parse(req.body);
    c.technicianRemarks.push({ id: uid(), by: actorOf(req.user!), text: remarks, at: nowIso() });
    addEvent(c, req.user!, 'ON_HOLD', 'Work put on hold', remarks);
    notify([c.residentId, ...societyAdminIds(c.societyId)], { type: 'ON_HOLD', title: `${c.code} on hold`, message: remarks, complaintId: c.id });
    finish(res, c);
  }),
);

router.post(
  '/:id/progress',
  tech,
  upload.array('images', 6),
  ah(async (req, res) => {
    const c = load(req);
    expect(c, ['ACCEPTED', 'IN_PROGRESS', 'ON_HOLD'], 'add progress');
    const body = z
      .object({ remarks: z.string().trim().max(1000).optional().default(''), kind: z.enum(['before', 'after', 'progress']).optional().default('progress') })
      .parse(req.body);
    const media = await toMedia(req.files as Express.Multer.File[], body.kind, actorOf(req.user!));
    if (!body.remarks && media.length === 0) throw new HttpError(400, 'Add a remark or at least one photo');
    if (body.remarks) c.technicianRemarks.push({ id: uid(), by: actorOf(req.user!), text: body.remarks, at: nowIso() });
    c.evidence.push(...media);
    const label = media.length ? `Progress update with ${media.length} ${body.kind} photo${media.length > 1 ? 's' : ''}` : 'Progress note added';
    addEvent(c, req.user!, c.status, label, body.remarks, media);
    notify(societyAdminIds(c.societyId), { type: 'PROGRESS', title: `Progress on ${c.code}`, message: body.remarks || label, complaintId: c.id });
    finish(res, c);
  }),
);

router.post(
  '/:id/resolve',
  tech,
  upload.array('images', 6),
  ah(async (req, res) => {
    const c = load(req);
    expect(c, ['IN_PROGRESS'], 'mark resolved');
    const { remarks } = requiredRemarks.parse(req.body);
    const media = await toMedia(req.files as Express.Multer.File[], 'after', actorOf(req.user!));
    const hasAfter = media.length > 0 || c.evidence.some((e) => e.kind === 'after');
    if (!hasAfter) throw new HttpError(400, 'Upload at least one "after" photo as completion evidence');
    c.evidence.push(...media);
    c.technicianRemarks.push({ id: uid(), by: actorOf(req.user!), text: remarks, at: nowIso() });
    c.resolvedAt = nowIso();
    addEvent(c, req.user!, 'RESOLVED', 'Work completed - marked resolved', remarks, media);
    notify(societyAdminIds(c.societyId), { type: 'RESOLVED', title: `${c.code} resolved - verification needed`, message: `${req.user!.name} completed "${c.title}".`, complaintId: c.id });
    notify([c.residentId], { type: 'RESOLVED', title: `Work completed on ${c.code}`, message: 'The technician has marked your complaint resolved. Awaiting admin verification.', complaintId: c.id });
    logActivity(c.societyId, actorOf(req.user!), 'resolved', c.code);
    finish(res, c);
  }),
);

// ---------- resident follow-ups ----------

router.post(
  '/:id/feedback',
  requireRole('RESIDENT'),
  ah((req, res) => {
    const c = load(req);
    expect(c, ['VERIFIED', 'CLOSED'], 'submit feedback');
    if (c.feedback) throw new HttpError(409, 'Feedback already submitted');
    const body = z.object({ rating: z.coerce.number().int().min(1).max(5), comment: z.string().trim().max(1000).optional().default('') }).parse(req.body);
    c.feedback = { rating: body.rating, comment: body.comment, at: nowIso() };
    const remarks = `Rated ${body.rating}/5${body.comment ? ` - "${body.comment}"` : ''}`;
    if (c.status === 'VERIFIED') {
      c.closedAt = nowIso();
      addEvent(c, req.user!, 'CLOSED', 'Resident feedback received - complaint closed', remarks);
    } else {
      addEvent(c, req.user!, c.status, 'Resident feedback received', remarks);
    }
    notify([...societyAdminIds(c.societyId), c.technicianId], { type: 'FEEDBACK', title: `Feedback on ${c.code}: ${body.rating}/5`, message: body.comment || 'Resident submitted a rating.', complaintId: c.id });
    finish(res, c);
  }),
);

router.post(
  '/:id/reopen',
  requireRole('RESIDENT'),
  ah((req, res) => {
    const c = load(req);
    expect(c, ['RESOLVED', 'VERIFIED', 'CLOSED'], 'reopen');
    const db = getDb();
    const windowMs = db.settings.reopenWindowDays * 86400000;
    if (c.reopenCount >= 2) throw new HttpError(409, 'This complaint has already been reopened twice. Please raise a new complaint.');
    if (c.resolvedAt && Date.now() - new Date(c.resolvedAt).getTime() > windowMs) {
      throw new HttpError(409, `Complaints can only be reopened within ${db.settings.reopenWindowDays} days of resolution`);
    }
    const { remarks } = requiredRemarks.parse(req.body);
    const prevTech = c.technicianId;
    c.reopenCount += 1;
    c.feedback = null;
    c.resolvedAt = null;
    c.closedAt = null;
    c.technicianId = null;
    c.assignmentStatus = null;
    addEvent(c, req.user!, 'SUBMITTED', 'Complaint reopened by resident', remarks);
    notify(societyAdminIds(c.societyId), { type: 'REOPENED', title: `${c.code} reopened`, message: `Resident says: ${remarks}`, complaintId: c.id });
    if (prevTech) notify([prevTech], { type: 'REOPENED', title: `${c.code} reopened by resident`, message: remarks, complaintId: c.id });
    logActivity(c.societyId, actorOf(req.user!), 'reopened', c.code);
    finish(res, c, prevTech ? [prevTech] : []);
  }),
);

export default router;
