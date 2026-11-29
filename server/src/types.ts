export type Role = 'SUPER_ADMIN' | 'SOCIETY_ADMIN' | 'RESIDENT' | 'TECHNICIAN';

export type Status =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'ASSIGNED'
  | 'ACCEPTED'
  | 'IN_PROGRESS'
  | 'ON_HOLD'
  | 'RESOLVED'
  | 'VERIFIED'
  | 'CLOSED'
  | 'REJECTED';

export type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'EMERGENCY';

export type Specialization =
  | 'Plumber'
  | 'Electrician'
  | 'Lift Technician'
  | 'General Maintenance'
  | 'Housekeeping';

export interface Society {
  id: string;
  code: string; // short code used in complaint IDs, e.g. GVR
  name: string;
  location: string; // City, State
  address: string;
  buildings: string[];
  flats: string[]; // e.g. "A-101"
  active: boolean;
  createdAt: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  societyId: string | null;
  phone: string;
  building?: string;
  flat?: string;
  specialization?: Specialization;
  active: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

export interface Actor {
  id: string;
  name: string;
  role: Role;
}

export interface MediaFile {
  id: string;
  url: string;
  name: string;
  kind?: 'complaint' | 'before' | 'after' | 'progress';
  uploadedBy?: Actor;
  at: string;
}

export interface TimelineEvent {
  id: string;
  status: Status;
  action: string;
  by: Actor;
  at: string;
  remarks?: string;
  images?: MediaFile[];
}

export interface Remark {
  id: string;
  by: Actor;
  text: string;
  at: string;
}

export interface Feedback {
  rating: number;
  comment: string;
  at: string;
}

export interface Complaint {
  id: string;
  code: string;
  societyId: string;
  residentId: string;
  title: string;
  category: string;
  subcategory: string;
  description: string;
  building: string;
  flat: string;
  priority: Priority;
  status: Status;
  images: MediaFile[];
  preferredVisitTime: string;
  contactPhone: string;
  technicianId: string | null;
  assignmentStatus: 'PENDING' | 'ACCEPTED' | 'REJECTED' | null;
  assignmentInstructions: string;
  adminRemarks: Remark[];
  technicianRemarks: Remark[];
  evidence: MediaFile[];
  timeline: TimelineEvent[];
  feedback: Feedback | null;
  reopenCount: number;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  closedAt: string | null;
}

export interface Notification {
  id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  complaintId?: string;
  read: boolean;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  societyId: string | null;
  actor: Actor;
  action: string;
  target?: string;
  at: string;
}

export interface Settings {
  platformName: string;
  supportEmail: string;
  reopenWindowDays: number;
  maxImagesPerComplaint: number;
  slaHours: Record<Priority, number>;
}

export interface DB {
  version: number;
  societies: Society[];
  users: User[];
  complaints: Complaint[];
  notifications: Notification[];
  activity: ActivityLog[];
  counters: Record<string, number>;
  settings: Settings;
}
