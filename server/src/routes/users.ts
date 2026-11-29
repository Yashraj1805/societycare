import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { getDb, save } from '../db/store';
import { requireAuth, requireRole } from '../middleware/auth';
import { DONE_STATUSES, SPECIALIZATIONS } from '../lib/constants';
import { logActivity } from '../lib/notify';
import { actorOf, ah, HttpError, nowIso, publicUser, uid } from '../lib/util';
import { workloadOf } from './complaints';
import type { Role, User } from '../types';

const router = Router();
router.use(requireAuth, requireRole('SUPER_ADMIN', 'SOCIETY_ADMIN'));

function enrich(u: User) {
  const db = getDb();
  const base = { ...publicUser(u)!, societyName: db.societies.find((s) => s.id === u.societyId)?.name ?? null };
  if (u.role === 'TECHNICIAN') {
    const jobs = db.complaints.filter((c) => c.technicianId === u.id);
    const rated = jobs.filter((c) => c.feedback);
    return {
      ...base,
      workload: workloadOf(u.id),
      completed: jobs.filter((c) => DONE_STATUSES.includes(c.status)).length,
      rating: rated.length ? Math.round((rated.reduce((s, c) => s + c.feedback!.rating, 0) / rated.length) * 10) / 10 : null,
    };
  }
  if (u.role === 'RESIDENT') {
    return { ...base, complaints: db.complaints.filter((c) => c.residentId === u.id).length };
  }
  return base;
}

/** Society admins may only touch residents/technicians of their own society. */
function canManage(actor: User, target: { role: Role; societyId: string | null }) {
  if (actor.role === 'SUPER_ADMIN') return target.role !== 'SUPER_ADMIN';
  return target.societyId === actor.societyId && (target.role === 'RESIDENT' || target.role === 'TECHNICIAN');
}

router.get('/', (req, res) => {
  const actor = req.user!;
  const { role, societyId, q } = req.query as Record<string, string | undefined>;
  let list = getDb().users.filter((u) => u.role !== 'SUPER_ADMIN');
  if (actor.role === 'SOCIETY_ADMIN') list = list.filter((u) => u.societyId === actor.societyId);
  else if (societyId) list = list.filter((u) => u.societyId === societyId);
  if (role) list = list.filter((u) => u.role === role);
  if (q) {
    const s = q.toLowerCase();
    list = list.filter((u) => [u.name, u.email, u.flat, u.phone, u.specialization].some((v) => v?.toLowerCase().includes(s)));
  }
  res.json(list.map(enrich).sort((a, b) => a.name.localeCompare(b.name)));
});

const createSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(80),
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  phone: z.string().trim().regex(/^[0-9+\-\s]{8,16}$/, 'Enter a valid phone number'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.enum(['SOCIETY_ADMIN', 'RESIDENT', 'TECHNICIAN']),
  societyId: z.string().optional(),
  building: z.string().trim().optional(),
  flat: z.string().trim().optional(),
  specialization: z.enum(SPECIALIZATIONS as [string, ...string[]]).optional(),
});

router.post(
  '/',
  ah(async (req, res) => {
    const actor = req.user!;
    const body = createSchema.parse(req.body);
    const db = getDb();
    const societyId = actor.role === 'SOCIETY_ADMIN' ? actor.societyId : body.societyId ?? null;
    const society = db.societies.find((s) => s.id === societyId);
    if (!society) throw new HttpError(400, 'Select a valid society');
    if (!canManage(actor, { role: body.role, societyId })) throw new HttpError(403, 'You cannot create this type of account');
    if (db.users.some((u) => u.email === body.email)) throw new HttpError(409, 'Email is already registered');
    if (body.role === 'RESIDENT') {
      if (!body.flat || !body.building) throw new HttpError(400, 'Building and flat are required for residents');
      if (!society.buildings.includes(body.building)) throw new HttpError(400, 'Unknown building for this society');
      if (!society.flats.includes(body.flat)) society.flats.push(body.flat);
    }
    if (body.role === 'TECHNICIAN' && !body.specialization) throw new HttpError(400, 'Specialization is required for technicians');
    const user: User = {
      id: uid(),
      name: body.name,
      email: body.email,
      phone: body.phone,
      passwordHash: await bcrypt.hash(body.password, 10),
      role: body.role,
      societyId: society.id,
      building: body.role === 'RESIDENT' ? body.building : undefined,
      flat: body.role === 'RESIDENT' ? body.flat : undefined,
      specialization: body.role === 'TECHNICIAN' ? (body.specialization as User['specialization']) : undefined,
      active: true,
      createdAt: nowIso(),
    };
    db.users.push(user);
    logActivity(society.id, actorOf(actor), `added ${body.role.toLowerCase().replace('_', ' ')}`, user.name);
    save();
    res.status(201).json(enrich(user));
  }),
);

router.patch(
  '/:id',
  ah((req, res) => {
    const actor = req.user!;
    const db = getDb();
    const target = db.users.find((u) => u.id === req.params.id);
    if (!target || !canManage(actor, target)) throw new HttpError(404, 'User not found');
    const body = z
      .object({
        name: z.string().trim().min(2).max(80).optional(),
        phone: z.string().trim().regex(/^[0-9+\-\s]{8,16}$/).optional(),
        active: z.boolean().optional(),
        specialization: z.enum(SPECIALIZATIONS as [string, ...string[]]).optional(),
      })
      .parse(req.body);
    if (body.active === false && target.role === 'TECHNICIAN' && workloadOf(target.id) > 0) {
      throw new HttpError(409, `${target.name} has ${workloadOf(target.id)} active job(s). Reassign them before deactivating.`);
    }
    if (body.name) target.name = body.name;
    if (body.phone) target.phone = body.phone;
    if (body.specialization && target.role === 'TECHNICIAN') target.specialization = body.specialization as User['specialization'];
    if (body.active !== undefined && body.active !== target.active) {
      target.active = body.active;
      logActivity(target.societyId, actorOf(actor), body.active ? 'activated account of' : 'deactivated account of', target.name);
    }
    save();
    res.json(enrich(target));
  }),
);

export default router;
