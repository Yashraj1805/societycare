export type Role = 'SUPER_ADMIN' | 'SOCIETY_ADMIN' | 'RESIDENT' | 'TECHNICIAN';
export type Status = 'SUBMITTED' | 'UNDER_REVIEW' | 'ASSIGNED' | 'ACCEPTED' | 'IN_PROGRESS' | 'ON_HOLD' | 'RESOLVED' | 'VERIFIED' | 'CLOSED' | 'REJECTED';
export type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'EMERGENCY';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  societyId: string | null;
  phone: string;
  building?: string;
  flat?: string;
  specialization?: string;
  active: boolean;
  createdAt: string;
  lastLoginAt?: string;
  societyName?: string | null;
  workload?: number;
  completed?: number;
  rating?: number | null;
  complaints?: number;
  recommended?: boolean;
}

export interface SocietyRef {
  id: string;
  name: string;
  code: string;
  location: string;
}

export interface Society extends SocietyRef {
  address: string;
  buildings: string[];
  flats: string[];
  active: boolean;
  createdAt: string;
  stats: {
    residents: number;
    technicians: number;
    admins: { id: string; name: string; email: string; active: boolean }[];
    complaints: number;
    open: number;
    resolved: number;
    avgResolutionHours: number;
    satisfaction: number | null;
  };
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
  feedback: { rating: number; comment: string; at: string } | null;
  reopenCount: number;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  closedAt: string | null;
  resident: { id: string; name: string; email: string; phone: string; flat?: string; building?: string } | null;
  technician: { id: string; name: string; phone: string; email: string; specialization?: string } | null;
  society: SocietyRef | null;
}

export interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  complaintId?: string;
  read: boolean;
  createdAt: string;
}

export interface Settings {
  platformName: string;
  supportEmail: string;
  reopenWindowDays: number;
  maxImagesPerComplaint: number;
  slaHours: Record<Priority, number>;
}

export interface Analytics {
  scope: 'platform' | 'society';
  totals: {
    societies: number;
    activeSocieties: number;
    residents: number;
    technicians: number;
    complaints: number;
    newRequests: number;
    pendingAssignment: number;
    inProgress: number;
    pending: number;
    awaitingVerification: number;
    resolved: number;
    rejected: number;
    avgResolutionHours: number;
    satisfaction: number | null;
    slaBreaches: number;
  };
  byStatus: { status: Status; count: number }[];
  byCategory: { category: string; count: number }[];
  byPriority: { priority: Priority; count: number; open: number }[];
  monthly: { month: string; created: number; resolved: number; avgResolutionHours: number }[];
  resolutionByCategory: { category: string; hours: number }[];
  technicianWorkload: { id: string; name: string; specialization?: string; society?: string; active: number; completed: number; avgResolutionHours: number }[];
  societyComparison: { id: string; name: string; code: string; total: number; open: number; resolved: number; avgResolutionHours: number; satisfaction: number | null }[];
  highPriorityOpen: { id: string; code: string; title: string; priority: Priority; status: Status; flat: string; createdAt: string; society?: string; technician: string | null }[];
}

export interface ActivityItem {
  id: string;
  societyId: string | null;
  society: string | null;
  actor: Actor;
  action: string;
  target?: string;
  at: string;
}
