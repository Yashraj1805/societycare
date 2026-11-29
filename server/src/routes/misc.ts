import { Router } from 'express';
import { z } from 'zod';
import { getDb, save } from '../db/store';
import { requireAuth, requireRole } from '../middleware/auth';
import { ACTIVE_JOB_STATUSES, CATEGORIES, DONE_STATUSES, OPEN_STATUSES, PRIORITIES, STATUSES } from '../lib/constants';
import { ah, HttpError } from '../lib/util';
import { scopedComplaints } from './complaints';
import type { Complaint } from '../types';

// ---------------- notifications ----------------
export const notificationsRouter = Router();
notificationsRouter.use(requireAuth);

notificationsRouter.get('/', (req, res) => {
  const mine = getDb()
    .notifications.filter((n) => n.userId === req.user!.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({ unread: mine.filter((n) => !n.read).length, items: mine.slice(0, 100) });
});

notificationsRouter.post('/read-all', (req, res) => {
  getDb().notifications.forEach((n) => {
    if (n.userId === req.user!.id) n.read = true;
  });
  save();
  res.json({ ok: true });
});

notificationsRouter.post('/:id/read', (req, res) => {
  const n = getDb().notifications.find((x) => x.id === req.params.id && x.userId === req.user!.id);
  if (!n) throw new HttpError(404, 'Notification not found');
  n.read = true;
  save();
  res.json(n);
});

// ---------------- analytics ----------------
export const analyticsRouter = Router();
analyticsRouter.use(requireAuth);

const hoursBetween = (a: string, b: string) => (new Date(b).getTime() - new Date(a).getTime()) / 3600000;
const round1 = (n: number) => Math.round(n * 10) / 10;

function avgResolution(list: Complaint[]) {
  const done = list.filter((c) => c.resolvedAt);
  return done.length ? round1(done.reduce((s, c) => s + hoursBetween(c.createdAt, c.resolvedAt!), 0) / done.length) : 0;
}

analyticsRouter.get('/', (req, res) => {
  const u = req.user!;
  const db = getDb();
  let complaints = scopedComplaints(u);
  const societyFilter = u.role === 'SUPER_ADMIN' ? (req.query.societyId as string | undefined) : u.societyId ?? undefined;
  if (societyFilter) complaints = complaints.filter((c) => c.societyId === societyFilter);
  const societies = u.role === 'SUPER_ADMIN' ? db.societies.filter((s) => !societyFilter || s.id === societyFilter) : db.societies.filter((s) => s.id === u.societyId);
  const societyIds = new Set(societies.map((s) => s.id));
  const members = db.users.filter((x) => x.societyId && societyIds.has(x.societyId));

  const months: { key: string; label: string }[] = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: d.toLocaleString('en-US', { month: 'short' }) });
  }

  const resolvedAll = complaints.filter((c) => DONE_STATUSES.includes(c.status));
  const rated = complaints.filter((c) => c.feedback);
  const slaBreaches = complaints.filter((c) => {
    const limit = db.settings.slaHours[c.priority];
    const end = c.resolvedAt ?? (OPEN_STATUSES.includes(c.status) ? new Date().toISOString() : null);
    return end ? hoursBetween(c.createdAt, end) > limit : false;
  }).length;

  res.json({
    scope: societyFilter ? 'society' : 'platform',
    totals: {
      societies: societies.length,
      activeSocieties: societies.filter((s) => s.active).length,
      residents: members.filter((m) => m.role === 'RESIDENT').length,
      technicians: members.filter((m) => m.role === 'TECHNICIAN').length,
      complaints: complaints.length,
      newRequests: complaints.filter((c) => c.status === 'SUBMITTED').length,
      pendingAssignment: complaints.filter((c) => !c.technicianId && ['SUBMITTED', 'UNDER_REVIEW'].includes(c.status)).length,
      inProgress: complaints.filter((c) => ACTIVE_JOB_STATUSES.includes(c.status)).length,
      pending: complaints.filter((c) => OPEN_STATUSES.includes(c.status)).length,
      awaitingVerification: complaints.filter((c) => c.status === 'RESOLVED').length,
      resolved: resolvedAll.length,
      rejected: complaints.filter((c) => c.status === 'REJECTED').length,
      avgResolutionHours: avgResolution(complaints),
      satisfaction: rated.length ? round1(rated.reduce((s, c) => s + c.feedback!.rating, 0) / rated.length) : null,
      slaBreaches,
    },
    byStatus: STATUSES.map((status) => ({ status, count: complaints.filter((c) => c.status === status).length })),
    byCategory: Object.keys(CATEGORIES)
      .map((category) => ({ category, count: complaints.filter((c) => c.category === category).length }))
      .sort((a, b) => b.count - a.count),
    byPriority: PRIORITIES.map((priority) => ({
      priority,
      count: complaints.filter((c) => c.priority === priority).length,
      open: complaints.filter((c) => c.priority === priority && OPEN_STATUSES.includes(c.status)).length,
    })),
    monthly: months.map((m) => {
      const created = complaints.filter((c) => c.createdAt.startsWith(m.key));
      const resolved = complaints.filter((c) => c.resolvedAt?.startsWith(m.key));
      return { month: m.label, created: created.length, resolved: resolved.length, avgResolutionHours: avgResolution(resolved) };
    }),
    resolutionByCategory: Object.keys(CATEGORIES)
      .map((category) => ({ category, hours: avgResolution(complaints.filter((c) => c.category === category)) }))
      .filter((x) => x.hours > 0),
    technicianWorkload: members
      .filter((m) => m.role === 'TECHNICIAN')
      .map((t) => {
        const jobs = complaints.filter((c) => c.technicianId === t.id);
        return {
          id: t.id,
          name: t.name,
          specialization: t.specialization,
          society: db.societies.find((s) => s.id === t.societyId)?.code,
          active: jobs.filter((c) => ACTIVE_JOB_STATUSES.includes(c.status)).length,
          completed: jobs.filter((c) => DONE_STATUSES.includes(c.status)).length,
          avgResolutionHours: avgResolution(jobs),
        };
      })
      .sort((a, b) => b.active + b.completed - (a.active + a.completed)),
    societyComparison: societies.map((s) => {
      const list = complaints.filter((c) => c.societyId === s.id);
      const r = list.filter((c) => c.feedback);
      return {
        id: s.id,
        name: s.name,
        code: s.code,
        total: list.length,
        open: list.filter((c) => OPEN_STATUSES.includes(c.status)).length,
        resolved: list.filter((c) => DONE_STATUSES.includes(c.status)).length,
        avgResolutionHours: avgResolution(list),
        satisfaction: r.length ? round1(r.reduce((x, c) => x + c.feedback!.rating, 0) / r.length) : null,
      };
    }),
    highPriorityOpen: complaints
      .filter((c) => ['HIGH', 'EMERGENCY'].includes(c.priority) && OPEN_STATUSES.includes(c.status))
      .sort((a, b) => (a.priority === b.priority ? a.createdAt.localeCompare(b.createdAt) : a.priority === 'EMERGENCY' ? -1 : 1))
      .slice(0, 8)
      .map((c) => ({
        id: c.id,
        code: c.code,
        title: c.title,
        priority: c.priority,
        status: c.status,
        flat: c.flat,
        createdAt: c.createdAt,
        society: db.societies.find((s) => s.id === c.societyId)?.name,
        technician: db.users.find((x) => x.id === c.technicianId)?.name ?? null,
      })),
  });
});

// ---------------- activity feed ----------------
export const activityRouter = Router();
activityRouter.use(requireAuth, requireRole('SUPER_ADMIN', 'SOCIETY_ADMIN'));

activityRouter.get('/', (req, res) => {
  const u = req.user!;
  const db = getDb();
  const limit = Math.min(Number(req.query.limit) || 30, 200);
  const items = db.activity
    .filter((a) => u.role === 'SUPER_ADMIN' || a.societyId === u.societyId)
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, limit)
    .map((a) => ({ ...a, society: db.societies.find((s) => s.id === a.societyId)?.name ?? null }));
  res.json(items);
});

// ---------------- settings ----------------
export const settingsRouter = Router();
settingsRouter.use(requireAuth);

settingsRouter.get('/', (_req, res) => res.json(getDb().settings));

settingsRouter.put(
  '/',
  requireRole('SUPER_ADMIN'),
  ah((req, res) => {
    const body = z
      .object({
        platformName: z.string().trim().min(2).max(60),
        supportEmail: z.string().trim().email(),
        reopenWindowDays: z.coerce.number().int().min(1).max(60),
        maxImagesPerComplaint: z.coerce.number().int().min(1).max(6),
        slaHours: z.object({
          LOW: z.coerce.number().min(1).max(720),
          MEDIUM: z.coerce.number().min(1).max(720),
          HIGH: z.coerce.number().min(1).max(720),
          EMERGENCY: z.coerce.number().min(1).max(720),
        }),
      })
      .parse(req.body);
    const db = getDb();
    db.settings = body;
    save();
    res.json(db.settings);
  }),
);
