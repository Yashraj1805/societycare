import { getDb } from '../db/store';
import type { Actor, Complaint, Notification } from '../types';
import { emitToUsers } from './realtime';
import { nowIso, uid } from './util';

export function notify(
  userIds: (string | null | undefined)[],
  n: { type: string; title: string; message: string; complaintId?: string },
  excludeUserId?: string,
) {
  const db = getDb();
  const targets = [...new Set(userIds.filter((x): x is string => !!x && x !== excludeUserId))];
  const created: Notification[] = targets.map((userId) => ({
    id: uid(),
    userId,
    read: false,
    createdAt: nowIso(),
    ...n,
  }));
  db.notifications.push(...created);
  for (const item of created) emitToUsers([item.userId], 'notification', item);
}

export function societyAdminIds(societyId: string) {
  return getDb()
    .users.filter((u) => u.role === 'SOCIETY_ADMIN' && u.societyId === societyId && u.active)
    .map((u) => u.id);
}

/** Everyone who should refresh their view of this complaint. */
export function complaintAudience(c: Complaint) {
  const db = getDb();
  const supers = db.users.filter((u) => u.role === 'SUPER_ADMIN').map((u) => u.id);
  return [c.residentId, c.technicianId ?? '', ...societyAdminIds(c.societyId), ...supers].filter(Boolean);
}

export function broadcastComplaint(c: Complaint, extraUserIds: string[] = []) {
  emitToUsers([...complaintAudience(c), ...extraUserIds], 'complaint:updated', { id: c.id, status: c.status });
}

export function logActivity(societyId: string | null, actor: Actor, action: string, target?: string) {
  getDb().activity.push({ id: uid(), societyId, actor, action, target, at: nowIso() });
}
