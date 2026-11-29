import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import type { Actor, User } from '../types';

export const uid = () => crypto.randomUUID();
export const nowIso = () => new Date().toISOString();

export class HttpError extends Error {
  constructor(public status: number, message: string, public details?: unknown) {
    super(message);
  }
}

export const ah =
  (fn: (req: Request, res: Response, next: NextFunction) => unknown) =>
  (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

export function publicUser(u: User | undefined | null) {
  if (!u) return null;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { passwordHash, ...rest } = u;
  return rest;
}

export function actorOf(u: User): Actor {
  return { id: u.id, name: u.name, role: u.role };
}
