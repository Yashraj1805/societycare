import type { Priority, Role, Status } from './types';
import {
  Droplets,
  Wrench,
  Zap,
  ArrowUpDown,
  Sparkles,
  ShieldCheck,
  Hammer,
  Car,
  Trees,
  CircleHelp,
  type LucideIcon,
} from 'lucide-react';

export const CATEGORIES: Record<string, string[]> = {
  'Water Leakage': ['Ceiling leakage', 'Wall seepage', 'Pipe burst', 'Bathroom leakage', 'Tank overflow'],
  Plumbing: ['Blocked drain', 'Tap / faucet repair', 'Flush not working', 'Low water pressure', 'Geyser connection'],
  Electricity: ['Power failure', 'Short circuit', 'MCB tripping', 'Switch / socket repair', 'Light fixture', 'Voltage fluctuation'],
  'Lift Maintenance': ['Lift not working', 'Lift stuck', 'Door malfunction', 'Abnormal noise', 'Button / display fault'],
  Housekeeping: ['Garbage not collected', 'Staircase cleaning', 'Common area cleaning', 'Pest control'],
  Security: ['Guard not present', 'CCTV not working', 'Visitor entry issue', 'Gate malfunction'],
  'Civil Work': ['Wall crack', 'Tile damage', 'Painting', 'Door / window repair', 'Seepage repair'],
  Parking: ['Unauthorised parking', 'Parking lights', 'Slot allocation', 'Boom barrier'],
  'Common Area Maintenance': ['Garden', 'Gym equipment', 'Clubhouse', 'Play area', 'Corridor lights'],
  Other: ['General'],
};

export const CATEGORY_META: Record<string, { icon: LucideIcon; tint: string; color: string }> = {
  'Water Leakage': { icon: Droplets, tint: 'bg-sky-50 text-sky-600', color: '#0EA5E9' },
  Plumbing: { icon: Wrench, tint: 'bg-blue-50 text-blue-600', color: '#3366F0' },
  Electricity: { icon: Zap, tint: 'bg-amber-50 text-amber-600', color: '#F59E0B' },
  'Lift Maintenance': { icon: ArrowUpDown, tint: 'bg-violet-50 text-violet-600', color: '#8B5CF6' },
  Housekeeping: { icon: Sparkles, tint: 'bg-emerald-50 text-emerald-600', color: '#10B981' },
  Security: { icon: ShieldCheck, tint: 'bg-rose-50 text-rose-600', color: '#F43F5E' },
  'Civil Work': { icon: Hammer, tint: 'bg-stone-100 text-stone-600', color: '#78716C' },
  Parking: { icon: Car, tint: 'bg-slate-100 text-slate-600', color: '#64748B' },
  'Common Area Maintenance': { icon: Trees, tint: 'bg-teal-50 text-teal-600', color: '#14B8A6' },
  Other: { icon: CircleHelp, tint: 'bg-gray-100 text-gray-600', color: '#94A3B8' },
};

export const STATUS_META: Record<Status, { label: string; cls: string; dot: string; color: string }> = {
  SUBMITTED: { label: 'Submitted', cls: 'bg-slate-100 text-slate-700 ring-slate-200', dot: 'bg-slate-400', color: '#94A3B8' },
  UNDER_REVIEW: { label: 'Under Review', cls: 'bg-indigo-50 text-indigo-700 ring-indigo-200', dot: 'bg-indigo-500', color: '#6366F1' },
  ASSIGNED: { label: 'Assigned', cls: 'bg-blue-50 text-blue-700 ring-blue-200', dot: 'bg-blue-500', color: '#3366F0' },
  ACCEPTED: { label: 'Accepted', cls: 'bg-cyan-50 text-cyan-700 ring-cyan-200', dot: 'bg-cyan-500', color: '#06B6D4' },
  IN_PROGRESS: { label: 'In Progress', cls: 'bg-amber-50 text-amber-700 ring-amber-200', dot: 'bg-amber-500', color: '#F59E0B' },
  ON_HOLD: { label: 'On Hold', cls: 'bg-orange-50 text-orange-700 ring-orange-200', dot: 'bg-orange-500', color: '#F97316' },
  RESOLVED: { label: 'Resolved', cls: 'bg-teal-50 text-teal-700 ring-teal-200', dot: 'bg-teal-500', color: '#14B8A6' },
  VERIFIED: { label: 'Verified', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200', dot: 'bg-emerald-500', color: '#10B981' },
  CLOSED: { label: 'Closed', cls: 'bg-green-50 text-green-800 ring-green-200', dot: 'bg-green-600', color: '#16A34A' },
  REJECTED: { label: 'Rejected', cls: 'bg-rose-50 text-rose-700 ring-rose-200', dot: 'bg-rose-500', color: '#F43F5E' },
};

export const PRIORITY_META: Record<Priority, { label: string; cls: string; color: string }> = {
  LOW: { label: 'Low', cls: 'bg-slate-50 text-slate-600 ring-slate-200', color: '#94A3B8' },
  MEDIUM: { label: 'Medium', cls: 'bg-blue-50 text-blue-700 ring-blue-200', color: '#3366F0' },
  HIGH: { label: 'High', cls: 'bg-orange-50 text-orange-700 ring-orange-200', color: '#F97316' },
  EMERGENCY: { label: 'Emergency', cls: 'bg-red-600 text-white ring-red-600', color: '#DC2626' },
};

export const STATUSES = Object.keys(STATUS_META) as Status[];
export const PRIORITIES = Object.keys(PRIORITY_META) as Priority[];
export const SPECIALIZATIONS = ['Plumber', 'Electrician', 'Lift Technician', 'General Maintenance', 'Housekeeping'];

export const ROLE_META: Record<Role, { label: string; base: string }> = {
  SUPER_ADMIN: { label: 'Super Admin', base: '/admin' },
  SOCIETY_ADMIN: { label: 'Society Admin', base: '/society' },
  RESIDENT: { label: 'Resident', base: '/resident' },
  TECHNICIAN: { label: 'Technician', base: '/tech' },
};

export const OPEN_STATUSES: Status[] = ['SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'ON_HOLD'];
export const ACTIVE_JOB: Status[] = ['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'ON_HOLD'];
export const DONE: Status[] = ['RESOLVED', 'VERIFIED', 'CLOSED'];

export const VISIT_TIMES = ['Morning (9 AM - 12 PM)', 'Afternoon (12 PM - 4 PM)', 'Evening (4 PM - 8 PM)', 'Anytime'];
