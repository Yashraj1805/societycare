import type { Priority, Specialization, Status } from '../types';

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

export const CATEGORY_SPECIALIZATION: Record<string, Specialization[]> = {
  'Water Leakage': ['Plumber'],
  Plumbing: ['Plumber'],
  Electricity: ['Electrician'],
  'Lift Maintenance': ['Lift Technician'],
  Housekeeping: ['Housekeeping'],
  Security: ['General Maintenance'],
  'Civil Work': ['General Maintenance'],
  Parking: ['General Maintenance'],
  'Common Area Maintenance': ['General Maintenance', 'Housekeeping'],
  Other: [],
};

export const SPECIALIZATIONS: Specialization[] = [
  'Plumber',
  'Electrician',
  'Lift Technician',
  'General Maintenance',
  'Housekeeping',
];

export const STATUSES: Status[] = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'ASSIGNED',
  'ACCEPTED',
  'IN_PROGRESS',
  'ON_HOLD',
  'RESOLVED',
  'VERIFIED',
  'CLOSED',
  'REJECTED',
];

export const PRIORITIES: Priority[] = ['LOW', 'MEDIUM', 'HIGH', 'EMERGENCY'];

export const OPEN_STATUSES: Status[] = ['SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'ON_HOLD'];
export const ACTIVE_JOB_STATUSES: Status[] = ['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'ON_HOLD'];
export const DONE_STATUSES: Status[] = ['RESOLVED', 'VERIFIED', 'CLOSED'];
