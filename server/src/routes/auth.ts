import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { config } from '../config';
import { getDb, save } from '../db/store';
import { requireAuth, signToken } from '../middleware/auth';
import { ah, HttpError, nowIso, publicUser } from '../lib/util';

export const DEMO_PASSWORD = 'Demo@123';

const router = Router();

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 100, standardHeaders: true, legacyHeaders: false });

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

function sessionPayload(userId: string) {
  const db = getDb();
  const user = db.users.find((u) => u.id === userId)!;
  const society = user.societyId ? db.societies.find((s) => s.id === user.societyId) : null;
  return {
    user: publicUser(user),
    society: society ? { id: society.id, name: society.name, code: society.code, location: society.location } : null,
  };
}

router.post(
  '/login',
  loginLimiter,
  ah(async (req, res) => {
    const { email, password } = loginSchema.parse(req.body);
    const db = getDb();
    const user = db.users.find((u) => u.email === email);
    const ok = user ? await bcrypt.compare(password, user.passwordHash) : false;
    if (!user || !ok) throw new HttpError(401, 'Invalid email or password');
    if (!user.active) throw new HttpError(403, 'Your account has been deactivated. Contact your society admin.');
    if (user.societyId) {
      const society = db.societies.find((s) => s.id === user.societyId);
      if (!society?.active) throw new HttpError(403, 'Your society is currently deactivated on SocietyCare.');
    }
    user.lastLoginAt = nowIso();
    save();
    res.json({ token: signToken(user), ...sessionPayload(user.id) });
  }),
);

router.get('/me', requireAuth, (req, res) => {
  res.json(sessionPayload(req.user!.id));
});

// Stateless JWT: the client discards the token. Endpoint exists so clients have a single logout call.
router.post('/logout', requireAuth, (_req, res) => res.json({ ok: true }));

router.put(
  '/profile',
  requireAuth,
  ah(async (req, res) => {
    const body = z
      .object({
        name: z.string().trim().min(2).max(80).optional(),
        phone: z.string().trim().regex(/^[0-9+\-\s]{8,16}$/, 'Enter a valid phone number').optional(),
      })
      .parse(req.body);
    const user = req.user!;
    if (body.name) user.name = body.name;
    if (body.phone) user.phone = body.phone;
    save();
    res.json(sessionPayload(user.id));
  }),
);

router.put(
  '/password',
  requireAuth,
  ah(async (req, res) => {
    const body = z
      .object({ currentPassword: z.string().min(1), newPassword: z.string().min(8, 'New password must be at least 8 characters') })
      .parse(req.body);
    const user = req.user!;
    if (!(await bcrypt.compare(body.currentPassword, user.passwordHash))) throw new HttpError(400, 'Current password is incorrect');
    user.passwordHash = await bcrypt.hash(body.newPassword, 10);
    save();
    res.json({ ok: true });
  }),
);

/**
 * Demo account directory - only served when DEMO_MODE is enabled (never in production),
 * so no credentials live in the frontend bundle.
 */
router.get('/demo-accounts', (_req, res) => {
  if (!config.demoMode) return res.json({ enabled: false, accounts: [] });
  const db = getDb();
  const pick = (email: string, label: string, group: string) => {
    const u = db.users.find((x) => x.email === email);
    if (!u) return null;
    const s = u.societyId ? db.societies.find((x) => x.id === u.societyId) : null;
    return {
      label,
      group,
      name: u.name,
      email: u.email,
      password: DEMO_PASSWORD,
      role: u.role,
      society: s?.name ?? 'All societies',
      detail: u.flat ? `Flat ${u.flat}` : u.specialization ?? (u.role === 'SUPER_ADMIN' ? 'Platform owner' : 'Society admin'),
    };
  };
  const accounts = [
    pick('superadmin@societycare.in', 'Super Admin', 'Platform'),
    pick('amit.sharma@greenvalley.in', 'Green Valley Admin', 'Society Admins'),
    pick('priya.sharma@royalresidency.in', 'Royal Residency Admin', 'Society Admins'),
    pick('neha.gupta@greenvalley.in', 'Green Valley Resident', 'Residents'),
    pick('kavita.joshi@royalresidency.in', 'Royal Residency Resident', 'Residents'),
    pick('rahul.kumar@greenvalley.in', 'Plumber', 'Technicians'),
    pick('rohit.verma@greenvalley.in', 'Electrician', 'Technicians'),
  ].filter(Boolean);
  res.json({ enabled: true, accounts });
});

export default router;
