import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { getDb, save } from '../db/store';
import { requireAuth, requireRole } from '../middleware/auth';
import { DONE_STATUSES, OPEN_STATUSES } from '../lib/constants';
import { logActivity } from '../lib/notify';
import { actorOf, ah, HttpError, nowIso, publicUser, uid } from '../lib/util';
import type { Society, User } from '../types';

const router = Router();
router.use(requireAuth);

function stats(s: Society) {
  const db = getDb();
  const complaints = db.complaints.filter((c) => c.societyId === s.id);
  const users = db.users.filter((u) => u.societyId === s.id);
  const resolved = complaints.filter((c) => c.resolvedAt);
  const avg = resolved.length
    ? resolved.reduce((sum, c) => sum + (new Date(c.resolvedAt!).getTime() - new Date(c.createdAt).getTime()), 0) / resolved.length / 3600000
    : 0;
  const rated = complaints.filter((c) => c.feedback);
  return {
    residents: users.filter((u) => u.role === 'RESIDENT').length,
    technicians: users.filter((u) => u.role === 'TECHNICIAN').length,
    admins: users.filter((u) => u.role === 'SOCIETY_ADMIN').map((u) => ({ id: u.id, name: u.name, email: u.email, active: u.active })),
    complaints: complaints.length,
    open: complaints.filter((c) => OPEN_STATUSES.includes(c.status)).length,
    resolved: complaints.filter((c) => DONE_STATUSES.includes(c.status)).length,
    avgResolutionHours: Math.round(avg * 10) / 10,
    satisfaction: rated.length ? Math.round((rated.reduce((s2, c) => s2 + c.feedback!.rating, 0) / rated.length) * 10) / 10 : null,
  };
}

function scoped(user: User) {
  const db = getDb();
  return user.role === 'SUPER_ADMIN' ? db.societies : db.societies.filter((s) => s.id === user.societyId);
}

router.get('/', requireRole('SUPER_ADMIN', 'SOCIETY_ADMIN'), (req, res) => {
  res.json(scoped(req.user!).map((s) => ({ ...s, stats: stats(s) })));
});

router.get('/:id', requireRole('SUPER_ADMIN', 'SOCIETY_ADMIN'), (req, res) => {
  const s = scoped(req.user!).find((x) => x.id === req.params.id);
  if (!s) throw new HttpError(404, 'Society not found');
  res.json({ ...s, stats: stats(s) });
});

const flatsSchema = z.array(z.string().trim().min(1).max(20)).max(2000);
const createSchema = z.object({
  name: z.string().trim().min(3, 'Society name is required').max(100),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2,5}$/, 'Code must be 2-5 letters (used in complaint IDs)'),
  location: z.string().trim().min(3, 'Location is required').max(100),
  address: z.string().trim().max(200).optional().default(''),
  buildings: z.array(z.string().trim().min(1).max(40)).min(1, 'Add at least one building'),
  flats: flatsSchema.default([]),
  admin: z
    .object({
      name: z.string().trim().min(2),
      email: z.string().trim().toLowerCase().email(),
      phone: z.string().trim().regex(/^[0-9+\-\s]{8,16}$/, 'Enter a valid phone number'),
      password: z.string().min(8, 'Admin password must be at least 8 characters'),
    })
    .optional(),
});

router.post(
  '/',
  requireRole('SUPER_ADMIN'),
  ah(async (req, res) => {
    const body = createSchema.parse(req.body);
    const db = getDb();
    if (db.societies.some((s) => s.code === body.code)) throw new HttpError(409, `Society code ${body.code} is already in use`);
    if (db.societies.some((s) => s.name.toLowerCase() === body.name.toLowerCase())) throw new HttpError(409, 'A society with this name already exists');
    if (body.admin && db.users.some((u) => u.email === body.admin!.email)) throw new HttpError(409, 'Admin email is already registered');
    const society: Society = {
      id: uid(),
      code: body.code,
      name: body.name,
      location: body.location,
      address: body.address,
      buildings: [...new Set(body.buildings)],
      flats: [...new Set(body.flats)],
      active: true,
      createdAt: nowIso(),
    };
    db.societies.push(society);
    if (body.admin) {
      db.users.push({
        id: uid(),
        name: body.admin.name,
        email: body.admin.email,
        phone: body.admin.phone,
        passwordHash: await bcrypt.hash(body.admin.password, 10),
        role: 'SOCIETY_ADMIN',
        societyId: society.id,
        active: true,
        createdAt: nowIso(),
      });
    }
    logActivity(society.id, actorOf(req.user!), 'created society', society.name);
    save();
    res.status(201).json({ ...society, stats: stats(society) });
  }),
);

router.patch(
  '/:id',
  requireRole('SUPER_ADMIN'),
  ah((req, res) => {
    const db = getDb();
    const s = db.societies.find((x) => x.id === req.params.id);
    if (!s) throw new HttpError(404, 'Society not found');
    const body = z
      .object({
        name: z.string().trim().min(3).max(100).optional(),
        location: z.string().trim().min(3).max(100).optional(),
        address: z.string().trim().max(200).optional(),
        buildings: z.array(z.string().trim().min(1)).min(1).optional(),
        flats: flatsSchema.optional(),
        active: z.boolean().optional(),
      })
      .parse(req.body);
    const toggled = body.active !== undefined && body.active !== s.active;
    Object.assign(s, body);
    if (toggled) logActivity(s.id, actorOf(req.user!), body.active ? 'activated society' : 'deactivated society', s.name);
    save();
    res.json({ ...s, stats: stats(s) });
  }),
);

router.get('/:id/members', requireRole('SUPER_ADMIN', 'SOCIETY_ADMIN'), (req, res) => {
  const s = scoped(req.user!).find((x) => x.id === req.params.id);
  if (!s) throw new HttpError(404, 'Society not found');
  res.json(getDb().users.filter((u) => u.societyId === s.id).map(publicUser));
});

export default router;
