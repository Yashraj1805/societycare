import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, formatDistanceToNowStrict } from 'date-fns';

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export const fmtDate = (d: string | number | Date) => format(new Date(d), 'dd MMM yyyy');
export const fmtDateTime = (d: string | number | Date) => format(new Date(d), 'dd MMM yyyy, h:mm a');
export const fmtTime = (d: string | number | Date) => format(new Date(d), 'h:mm a');
export const ago = (d: string | number | Date) => `${formatDistanceToNowStrict(new Date(d))} ago`;

export function fmtHours(h: number) {
  if (!h) return '—';
  if (h < 1) return `${Math.round(h * 60)}m`;
  if (h < 48) return `${Math.round(h * 10) / 10}h`;
  return `${Math.round((h / 24) * 10) / 10}d`;
}

export const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');

const AVATAR_COLORS = ['bg-blue-100 text-blue-700', 'bg-emerald-100 text-emerald-700', 'bg-amber-100 text-amber-800', 'bg-violet-100 text-violet-700', 'bg-rose-100 text-rose-700', 'bg-cyan-100 text-cyan-700', 'bg-indigo-100 text-indigo-700'];
export function avatarColor(seed: string) {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

export function hoursSince(iso: string, until?: string | null) {
  return ((until ? new Date(until).getTime() : Date.now()) - new Date(iso).getTime()) / 3600000;
}
