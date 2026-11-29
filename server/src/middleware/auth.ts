import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { getDb } from '../db/store';
import type { Role, User } from '../types';
import { HttpError } from '../lib/util';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}

export function signToken(user: User) {
  return jwt.sign({ sub: user.id, role: user.role, societyId: user.societyId }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

/** Verifies the bearer token and re-loads the user so deactivation takes effect immediately. */
export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new HttpError(401, 'Authentication required'));
  try {
    const payload = jwt.verify(token, config.jwtSecret) as { sub: string };
    const db = getDb();
    const user = db.users.find((u) => u.id === payload.sub);
    if (!user || !user.active) return next(new HttpError(401, 'Account is inactive or no longer exists'));
    if (user.societyId) {
      const society = db.societies.find((s) => s.id === user.societyId);
      if (!society || !society.active) return next(new HttpError(401, 'Your society has been deactivated'));
    }
    req.user = user;
    next();
  } catch {
    next(new HttpError(401, 'Session expired. Please sign in again.'));
  }
}

export const requireRole =
  (...roles: Role[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new HttpError(403, 'You do not have permission to perform this action'));
    }
    next();
  };
