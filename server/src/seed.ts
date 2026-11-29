/**
 * Deterministic demo seed: 2 societies, 19 users, ~70 complaints spread over the
 * last six months with full, consistent timelines, evidence, feedback,
 * notifications and an activity feed. Everything the dashboards show is derived
 * from this data at request time.
 */
import bcrypt from 'bcryptjs';
import { DEMO_PASSWORD } from './routes/auth';
import type { ActivityLog, Actor, Complaint, DB, MediaFile, Notification, Priority, Society, Specialization, Status, User } from './types';
import { uid } from './lib/util';

// ---------- deterministic randomness ----------
let seedState = 20260115;
function rand() {
  seedState |= 0;
  seedState = (seedState + 0x6d2b79f5) | 0;
  let t = Math.imul(seedState ^ (seedState >>> 15), 1 | seedState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];
const between = (a: number, b: number) => a + rand() * (b - a);
function weighted<T>(items: [T, number][]): T {
  const total = items.reduce((s, [, w]) => s + w, 0);
  let r = rand() * total;
  for (const [v, w] of items) {
    if ((r -= w) <= 0) return v;
  }
  return items[items.length - 1][0];
}

// ---------- sample content ----------
interface Template {
  category: string;
  subcategory: string;
  title: string;
  description: string;
  resolution: string;
}
const TEMPLATES: Template[] = [
  { category: 'Water Leakage', subcategory: 'Ceiling leakage', title: 'Water dripping from kitchen ceiling', description: 'Water has been dripping from the kitchen ceiling near the chimney since last night. Seems to be coming from the flat above.', resolution: 'Replaced the cracked elbow joint in the upper flat drain line and sealed the ceiling slab.' },
  { category: 'Water Leakage', subcategory: 'Wall seepage', title: 'Seepage on bedroom wall', description: 'Damp patches and paint peeling on the bedroom wall adjoining the bathroom. Getting worse after rains.', resolution: 'Re-grouted bathroom tiles and applied waterproof coating on the shared wall.' },
  { category: 'Water Leakage', subcategory: 'Pipe burst', title: 'Burst pipe under wash basin', description: 'The flexible pipe under the wash basin burst, water spreading across the floor. Main valve closed for now.', resolution: 'Replaced the burst flexible connector and the angle valve.' },
  { category: 'Water Leakage', subcategory: 'Tank overflow', title: 'Overhead tank overflowing', description: 'The overhead tank of our tower overflows every morning, water falling on parked cars.', resolution: 'Installed a new float valve and checked the pump auto-cut.' },
  { category: 'Plumbing', subcategory: 'Blocked drain', title: 'Kitchen sink drain blocked', description: 'Kitchen sink is draining extremely slowly and smells bad. Tried a plunger, did not help.', resolution: 'Cleared the clogged trap and flushed the drain line with a drain snake.' },
  { category: 'Plumbing', subcategory: 'Tap / faucet repair', title: 'Bathroom tap continuously dripping', description: 'Hot water tap in the master bathroom keeps dripping even when fully closed.', resolution: 'Replaced cartridge and washer of the mixer tap.' },
  { category: 'Plumbing', subcategory: 'Flush not working', title: 'Flush tank not refilling', description: 'The flush tank in the guest toilet does not refill after one use.', resolution: 'Replaced the inlet valve assembly of the cistern.' },
  { category: 'Plumbing', subcategory: 'Low water pressure', title: 'Very low water pressure in shower', description: 'Shower has very low pressure since last week. Other taps are fine.', resolution: 'Descaled the shower head and cleaned the diverter.' },
  { category: 'Electricity', subcategory: 'MCB tripping', title: 'MCB trips when geyser is switched on', description: 'Main MCB trips every time the bathroom geyser is turned on.', resolution: 'Found earth leakage in geyser element, replaced element and the 20A MCB.' },
  { category: 'Electricity', subcategory: 'Power failure', title: 'No power in two bedrooms', description: 'Lights and sockets in both bedrooms stopped working. Rest of the flat has power.', resolution: 'Loose neutral connection in the distribution board fixed and circuit tested.' },
  { category: 'Electricity', subcategory: 'Switch / socket repair', title: 'Burnt socket in living room', description: 'The 16A socket near the TV unit has burn marks and sparks when plugging in.', resolution: 'Replaced the socket and switch plate, re-terminated the wiring.' },
  { category: 'Electricity', subcategory: 'Light fixture', title: 'Staircase lights not working', description: 'Staircase lights between 2nd and 4th floor are off for three days. It is very dark at night.', resolution: 'Replaced 6 LED fittings and the faulty timer switch.' },
  { category: 'Electricity', subcategory: 'Voltage fluctuation', title: 'Frequent voltage fluctuation', description: 'Lights flicker and the inverter beeps repeatedly every evening.', resolution: 'Tightened incoming phase connection at the meter panel; voltage stable now.' },
  { category: 'Lift Maintenance', subcategory: 'Lift not working', title: 'Lift not working in tower', description: 'The passenger lift is not responding on any floor. Elderly residents are stuck upstairs.', resolution: 'Reset the controller after replacing the blown door-lock fuse; ran safety tests.' },
  { category: 'Lift Maintenance', subcategory: 'Door malfunction', title: 'Lift door closing on people', description: 'The lift door closes too fast and does not reopen when someone is in the way.', resolution: 'Recalibrated the door sensor curtain and adjusted the closing speed.' },
  { category: 'Lift Maintenance', subcategory: 'Abnormal noise', title: 'Grinding noise from lift', description: 'Loud grinding noise from the lift shaft while moving between floors.', resolution: 'Lubricated guide rails and replaced worn roller guides.' },
  { category: 'Housekeeping', subcategory: 'Garbage not collected', title: 'Garbage not collected for 2 days', description: 'Door-to-door garbage collection has not happened on our floor for two days.', resolution: 'Collection resumed; added a backup staff member for the floor.' },
  { category: 'Housekeeping', subcategory: 'Staircase cleaning', title: 'Staircase not cleaned', description: 'Staircase and landing are dusty with paan stains; not cleaned this week.', resolution: 'Deep cleaned the staircase and landings; added to the daily checklist.' },
  { category: 'Housekeeping', subcategory: 'Pest control', title: 'Cockroach problem in kitchen', description: 'Seeing a lot of cockroaches in the kitchen and near the drain.', resolution: 'Gel-based pest control treatment done; follow-up scheduled after 15 days.' },
  { category: 'Security', subcategory: 'CCTV not working', title: 'CCTV camera at gate 2 not working', description: 'The CCTV camera covering gate 2 shows a blank screen on the guard monitor.', resolution: 'Replaced the power adapter and re-crimped the camera cable.' },
  { category: 'Security', subcategory: 'Gate malfunction', title: 'Main gate motor not working', description: 'The automatic main gate is stuck and the guards are opening it manually.', resolution: 'Replaced the gate motor capacitor and greased the track.' },
  { category: 'Civil Work', subcategory: 'Wall crack', title: 'Crack in balcony wall', description: 'A visible crack has appeared on the balcony parapet wall.', resolution: 'Crack filled with polymer mortar and repainted.' },
  { category: 'Civil Work', subcategory: 'Tile damage', title: 'Loose tiles in corridor', description: 'Several floor tiles outside the lift are loose and hollow, a tripping hazard.', resolution: 'Relaid 9 tiles with fresh adhesive.' },
  { category: 'Parking', subcategory: 'Parking lights', title: 'Basement parking lights off', description: 'Half of the basement parking lights are not working near pillars B4-B9.', resolution: 'Replaced tube fittings and repaired the junction box.' },
  { category: 'Parking', subcategory: 'Boom barrier', title: 'Boom barrier stuck open', description: 'The boom barrier at the parking entry stays open, any vehicle can enter.', resolution: 'Adjusted the limit switch and replaced the remote receiver.' },
  { category: 'Common Area Maintenance', subcategory: 'Gym equipment', title: 'Treadmill belt slipping in gym', description: 'The treadmill in the clubhouse gym slips and jerks while running.', resolution: 'Tensioned and aligned the belt, lubricated the deck.' },
  { category: 'Common Area Maintenance', subcategory: 'Garden', title: 'Garden sprinklers broken', description: 'Two sprinklers in the central lawn are broken and water is being wasted.', resolution: 'Replaced the two sprinkler heads and fixed the lateral pipe leak.' },
  { category: 'Common Area Maintenance', subcategory: 'Play area', title: 'Broken swing in kids play area', description: 'One of the swings has a broken chain. Kids are still using it, unsafe.', resolution: 'Replaced chain and shackles; checked all play equipment.' },
];

const REMARKS = {
  accept: ['Will visit within the hour.', 'On my way, reaching shortly.', 'Will check after current job.', 'Accepted, will carry spare parts.'],
  start: ['Reached the flat, inspecting the issue.', 'Started work.', 'Diagnosis in progress.'],
  hold: ['Waiting for spare part from vendor, expected tomorrow.', 'Resident not available, rescheduled.', 'Need access to the flat above.'],
  verify: ['Checked on site, work is satisfactory.', 'Verified with resident over call.', 'Verified. Good job.', ''],
  reject: ['Duplicate of an existing complaint.', 'Falls under the flat owner\'s personal responsibility as per society bye-laws.', 'Issue could not be reproduced; please raise again if it recurs.'],
  feedback: ['Quick and professional service.', 'Problem solved, thank you!', 'Took a little long but the work is good.', 'Very polite technician.', 'Satisfied with the repair.', ''],
};

// ---------- placeholder evidence images (SVG) ----------
const PALETTE: Record<string, [string, string]> = {
  'Water Leakage': ['#dbeafe', '#3b82f6'],
  Plumbing: ['#e0f2fe', '#0284c7'],
  Electricity: ['#fef9c3', '#ca8a04'],
  'Lift Maintenance': ['#ede9fe', '#7c3aed'],
  Housekeeping: ['#dcfce7', '#16a34a'],
  Security: ['#fee2e2', '#dc2626'],
  'Civil Work': ['#f5f5f4', '#78716c'],
  Parking: ['#e2e8f0', '#475569'],
  'Common Area Maintenance': ['#ccfbf1', '#0d9488'],
  Other: ['#f1f5f9', '#64748b'],
};

/** Placeholder "photo" for seed data. Served by GET /api/media/placeholder.svg (no file storage needed). */
export function svgPhoto(rawCategory: string, rawCaption: string, rawVariant: string) {
  const category = rawCategory in PALETTE ? rawCategory : 'Other';
  const variant = rawVariant === 'after' || rawVariant === 'before' ? rawVariant : 'complaint';
  const caption = rawCaption.slice(0, 60);
  const [bg, fg] = variant === 'after' ? ['#dcfce7', '#16a34a'] : PALETTE[category];
  const tag = variant === 'after' ? 'AFTER' : variant === 'before' ? 'BEFORE' : 'SITE PHOTO';
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg}"/><stop offset="1" stop-color="#ffffff"/></linearGradient>
<pattern id="p" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="${fg}" stroke-opacity=".08"/></pattern></defs>
<rect width="800" height="600" fill="url(#g)"/><rect width="800" height="600" fill="url(#p)"/>
<circle cx="400" cy="270" r="92" fill="${fg}" fill-opacity=".12"/><circle cx="400" cy="270" r="56" fill="${fg}" fill-opacity=".85"/>
<path d="M378 270l16 16 30-34" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="${variant === 'after' ? 1 : 0}"/>
<path d="M400 238c-14 20-22 32-22 42a22 22 0 0044 0c0-10-8-22-22-42z" fill="#fff" opacity="${variant === 'after' ? 0 : 1}"/>
<rect x="32" y="32" rx="14" width="${tag.length * 13 + 40}" height="40" fill="${fg}"/><text x="52" y="58" font-family="Arial,Helvetica,sans-serif" font-size="18" font-weight="700" fill="#fff">${tag}</text>
<text x="400" y="420" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="28" font-weight="700" fill="#0f172a">${esc(caption)}</text>
<text x="400" y="458" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="18" fill="#64748b">${esc(category)} - SocietyCare demo image</text>
</svg>`;
}

function writeSeedImage(category: string, caption: string, variant: 'complaint' | 'before' | 'after', by: Actor, at: string): MediaFile {
  const qs = new URLSearchParams({ c: category, t: caption, v: variant }).toString();
  return { id: uid(), url: `/api/media/placeholder.svg?${qs}`, name: `${variant}-${caption.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}.svg`, kind: variant, uploadedBy: by, at };
}

// ---------- builders ----------
export function buildSeed(): DB {
  seedState = 20260115;
  const now = Date.now();
  const iso = (t: number) => new Date(t).toISOString();
  const passwordHash = bcrypt.hashSync(DEMO_PASSWORD, 10);

  const societies: Society[] = [
    {
      id: uid(),
      code: 'GVR',
      name: 'Green Valley Residency',
      location: 'Gurugram, Haryana',
      address: 'Sector 57, Golf Course Extension Road, Gurugram 122011',
      buildings: ['Tower A', 'Tower B', 'Tower C'],
      flats: ['A-101', 'A-102', 'A-204', 'B-301', 'C-402'],
      active: true,
      createdAt: iso(now - 240 * 86400000),
    },
    {
      id: uid(),
      code: 'RR',
      name: 'Royal Residency',
      location: 'Noida, Uttar Pradesh',
      address: 'Sector 137, Noida Expressway, Noida 201305',
      buildings: ['Tower A', 'Tower B'],
      flats: ['A-101', 'A-202', 'B-301', 'B-402'],
      active: true,
      createdAt: iso(now - 210 * 86400000),
    },
  ];
  const [gv, rr] = societies;

  const mk = (name: string, email: string, role: User['role'], societyId: string | null, phone: string, extra: Partial<User> = {}): User => ({
    id: uid(),
    name,
    email,
    passwordHash,
    role,
    societyId,
    phone,
    active: true,
    createdAt: iso(now - 200 * 86400000),
    ...extra,
  });
  const res = (name: string, email: string, s: Society, flat: string, phone: string) =>
    mk(name, email, 'RESIDENT', s.id, phone, { flat, building: `Tower ${flat[0]}` });
  const tech = (name: string, email: string, s: Society, specialization: Specialization, phone: string) =>
    mk(name, email, 'TECHNICIAN', s.id, phone, { specialization });

  const users: User[] = [
    mk('Vikram Malhotra', 'superadmin@societycare.in', 'SUPER_ADMIN', null, '+91 98100 00001'),
    mk('Amit Sharma', 'amit.sharma@greenvalley.in', 'SOCIETY_ADMIN', gv.id, '+91 98111 20001'),
    mk('Priya Sharma', 'priya.sharma@royalresidency.in', 'SOCIETY_ADMIN', rr.id, '+91 98112 30001'),
    // Green Valley residents
    res('Neha Gupta', 'neha.gupta@greenvalley.in', gv, 'A-204', '+91 98731 45210'),
    res('Karan Malhotra', 'karan.malhotra@greenvalley.in', gv, 'A-101', '+91 98995 11234'),
    res('Sneha Reddy', 'sneha.reddy@greenvalley.in', gv, 'A-102', '+91 99107 66541'),
    res('Vikas Jain', 'vikas.jain@greenvalley.in', gv, 'B-301', '+91 98184 22019'),
    res('Pooja Bansal', 'pooja.bansal@greenvalley.in', gv, 'C-402', '+91 97170 88342'),
    // Royal Residency residents
    res('Kavita Joshi', 'kavita.joshi@royalresidency.in', rr, 'A-202', '+91 98105 33120'),
    res('Arjun Nair', 'arjun.nair@royalresidency.in', rr, 'A-101', '+91 99580 71245'),
    res('Manish Tiwari', 'manish.tiwari@royalresidency.in', rr, 'B-301', '+91 98734 90021'),
    res('Ritu Agarwal', 'ritu.agarwal@royalresidency.in', rr, 'B-402', '+91 98990 45678'),
    // Technicians
    tech('Rahul Kumar', 'rahul.kumar@greenvalley.in', gv, 'Plumber', '+91 98701 10001'),
    tech('Rohit Verma', 'rohit.verma@greenvalley.in', gv, 'Electrician', '+91 98701 10002'),
    tech('Suresh Yadav', 'suresh.yadav@greenvalley.in', gv, 'Lift Technician', '+91 98701 10003'),
    tech('Deepak Singh', 'deepak.singh@greenvalley.in', gv, 'General Maintenance', '+91 98701 10004'),
    tech('Mohit Kumar', 'mohit.kumar@royalresidency.in', rr, 'Plumber', '+91 98702 20001'),
    tech('Ankit Verma', 'ankit.verma@royalresidency.in', rr, 'Electrician', '+91 98702 20002'),
    tech('Rajesh Singh', 'rajesh.singh@royalresidency.in', rr, 'Housekeeping', '+91 98702 20003'),
  ];
  const byEmail = (e: string) => users.find((u) => u.email === e)!;
  const actor = (u: User): Actor => ({ id: u.id, name: u.name, role: u.role });

  const SPEC: Record<string, Specialization[]> = {
    'Water Leakage': ['Plumber'],
    Plumbing: ['Plumber'],
    Electricity: ['Electrician'],
    'Lift Maintenance': ['Lift Technician'],
    Housekeeping: ['Housekeeping', 'General Maintenance'],
    Security: ['General Maintenance'],
    'Civil Work': ['General Maintenance'],
    Parking: ['General Maintenance', 'Electrician'],
    'Common Area Maintenance': ['General Maintenance', 'Housekeeping'],
  };

  const complaints: Complaint[] = [];

  interface Plan {
    society: Society;
    resident: User;
    template: Template;
    priority: Priority;
    createdAt: number;
    target: Status;
    withPhoto?: boolean;
    forceTech?: User;
    rating?: number;
  }

  function build(p: Plan): Complaint {
    const admin = users.find((u) => u.role === 'SOCIETY_ADMIN' && u.societyId === p.society.id)!;
    const specs = SPEC[p.template.category] ?? [];
    const candidates = users.filter((u) => u.role === 'TECHNICIAN' && u.societyId === p.society.id && specs.includes(u.specialization!));
    const technician = p.forceTech ?? (candidates.length ? pick(candidates) : null);
    const speed = p.priority === 'EMERGENCY' ? 0.25 : p.priority === 'HIGH' ? 0.55 : p.priority === 'MEDIUM' ? 1 : 1.6;

    const c: Complaint = {
      id: uid(),
      code: '',
      societyId: p.society.id,
      residentId: p.resident.id,
      title: p.template.title,
      category: p.template.category,
      subcategory: p.template.subcategory,
      description: p.template.description,
      building: p.resident.building!,
      flat: p.resident.flat!,
      priority: p.priority,
      status: 'SUBMITTED',
      images: [],
      preferredVisitTime: pick(['Morning (9 AM - 12 PM)', 'Afternoon (12 PM - 4 PM)', 'Evening (4 PM - 8 PM)', 'Anytime']),
      contactPhone: p.resident.phone,
      technicianId: null,
      assignmentStatus: null,
      assignmentInstructions: '',
      adminRemarks: [],
      technicianRemarks: [],
      evidence: [],
      timeline: [],
      feedback: null,
      reopenCount: 0,
      createdAt: iso(p.createdAt),
      updatedAt: iso(p.createdAt),
      resolvedAt: null,
      closedAt: null,
    };

    // Ordered steps up to the target status, with raw hour offsets.
    type Step = { status: Status; hrs: number };
    const flow: Status[] = ['SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'RESOLVED', 'VERIFIED', 'CLOSED'];
    let path: Status[];
    if (p.target === 'REJECTED') path = ['SUBMITTED', 'UNDER_REVIEW', 'REJECTED'];
    else if (p.target === 'ON_HOLD') path = ['SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'ON_HOLD'];
    else path = flow.slice(0, flow.indexOf(p.target) + 1);
    if (!technician) path = path.filter((s) => ['SUBMITTED', 'UNDER_REVIEW', 'REJECTED'].includes(s));

    const gap: Record<Status, [number, number]> = {
      SUBMITTED: [0, 0],
      UNDER_REVIEW: [0.3, 3],
      ASSIGNED: [0.2, 4],
      ACCEPTED: [0.1, 2],
      IN_PROGRESS: [0.5, 10],
      ON_HOLD: [1, 6],
      RESOLVED: [1.5, 26],
      VERIFIED: [2, 18],
      CLOSED: [1, 30],
      REJECTED: [1, 8],
    };
    const steps: Step[] = path.map((s) => ({ status: s, hrs: between(...gap[s]) * (s === 'SUBMITTED' ? 0 : speed) }));
    const totalMs = steps.reduce((s, x) => s + x.hrs, 0) * 3600000;
    const room = now - p.createdAt - 10 * 60000;
    const scale = totalMs > room ? room / totalMs : 1;

    let t = p.createdAt;
    const tAdmin = actor(admin);
    const tRes = actor(p.resident);
    const tTech = technician ? actor(technician) : null;
    const push = (status: Status, action: string, by: Actor, remarks?: string, images?: MediaFile[]) => {
      c.timeline.push({ id: uid(), status, action, by, at: iso(t), remarks, images });
      c.status = status;
      c.updatedAt = iso(t);
    };

    for (const step of steps) {
      t += step.hrs * 3600000 * scale;
      switch (step.status) {
        case 'SUBMITTED':
          if (p.withPhoto) c.images.push(writeSeedImage(c.category, c.subcategory, 'complaint', tRes, iso(t)));
          push('SUBMITTED', 'Complaint submitted', tRes, undefined, c.images.length ? c.images : undefined);
          break;
        case 'UNDER_REVIEW':
          push('UNDER_REVIEW', 'Admin reviewing complaint', tAdmin);
          break;
        case 'ASSIGNED': {
          c.technicianId = technician!.id;
          c.assignmentStatus = 'PENDING';
          c.assignmentInstructions = pick(['Please carry necessary spares.', 'Resident prefers a call before visiting.', 'Priority job, please attend today.', '']);
          push('ASSIGNED', `Assigned to ${technician!.name} (${technician!.specialization})`, tAdmin, c.assignmentInstructions || undefined);
          break;
        }
        case 'ACCEPTED':
          c.assignmentStatus = 'ACCEPTED';
          push('ACCEPTED', 'Technician accepted the assignment', tTech!, pick(REMARKS.accept));
          break;
        case 'IN_PROGRESS': {
          const r = pick(REMARKS.start);
          const before = rand() < 0.5 ? [writeSeedImage(c.category, 'Before repair', 'before', tTech!, iso(t))] : [];
          c.evidence.push(...before);
          c.technicianRemarks.push({ id: uid(), by: tTech!, text: r, at: iso(t) });
          push('IN_PROGRESS', 'Work started', tTech!, r, before.length ? before : undefined);
          break;
        }
        case 'ON_HOLD': {
          const r = pick(REMARKS.hold);
          c.technicianRemarks.push({ id: uid(), by: tTech!, text: r, at: iso(t) });
          push('ON_HOLD', 'Work put on hold', tTech!, r);
          break;
        }
        case 'RESOLVED': {
          const after = [writeSeedImage(c.category, 'Work completed', 'after', tTech!, iso(t))];
          c.evidence.push(...after);
          c.technicianRemarks.push({ id: uid(), by: tTech!, text: p.template.resolution, at: iso(t) });
          c.resolvedAt = iso(t);
          push('RESOLVED', 'Work completed - marked resolved', tTech!, p.template.resolution, after);
          break;
        }
        case 'VERIFIED': {
          const r = pick(REMARKS.verify);
          if (r) c.adminRemarks.push({ id: uid(), by: tAdmin, text: r, at: iso(t) });
          push('VERIFIED', 'Work verified by admin', tAdmin, r || undefined);
          break;
        }
        case 'CLOSED': {
          c.closedAt = iso(t);
          const rating = p.rating ?? (rand() < 0.88 ? weighted<number>([[5, 46], [4, 34], [3, 14], [2, 6]]) : 0);
          if (rating) {
            const comment = pick(REMARKS.feedback);
            c.feedback = { rating, comment, at: iso(t) };
            push('CLOSED', 'Resident feedback received - complaint closed', tRes, `Rated ${rating}/5${comment ? ` - "${comment}"` : ''}`);
          } else {
            push('CLOSED', 'Complaint closed', tAdmin);
          }
          break;
        }
        case 'REJECTED': {
          const r = pick(REMARKS.reject);
          c.adminRemarks.push({ id: uid(), by: tAdmin, text: r, at: iso(t) });
          c.closedAt = iso(t);
          push('REJECTED', 'Complaint rejected by admin', tAdmin, r);
          break;
        }
      }
    }
    return c;
  }

  // ---------- random history ----------
  const DAY = 86400000;
  function randomTarget(daysAgo: number): Status {
    if (daysAgo > 20) return weighted<Status>([['CLOSED', 84], ['VERIFIED', 4], ['REJECTED', 8], ['RESOLVED', 2], ['ON_HOLD', 2]]);
    if (daysAgo > 7) return weighted<Status>([['CLOSED', 50], ['VERIFIED', 14], ['RESOLVED', 10], ['IN_PROGRESS', 10], ['ON_HOLD', 8], ['REJECTED', 8]]);
    return weighted<Status>([['SUBMITTED', 14], ['UNDER_REVIEW', 10], ['ASSIGNED', 14], ['ACCEPTED', 10], ['IN_PROGRESS', 22], ['ON_HOLD', 5], ['RESOLVED', 15], ['VERIFIED', 10]]);
  }
  const priorityPick = () => weighted<Priority>([['LOW', 22], ['MEDIUM', 42], ['HIGH', 26], ['EMERGENCY', 10]]);

  const rrCats = new Set(['Water Leakage', 'Plumbing', 'Electricity', 'Housekeeping', 'Common Area Maintenance']);
  const config2 = [
    { society: gv, count: 38, templates: TEMPLATES },
    { society: rr, count: 26, templates: TEMPLATES.filter((t) => rrCats.has(t.category)) },
  ];
  for (const { society, count, templates } of config2) {
    const residents = users.filter((u) => u.role === 'RESIDENT' && u.societyId === society.id);
    for (let i = 0; i < count; i++) {
      // Skew towards recent months so the trend chart shows growth in adoption.
      const daysAgo = Math.max(1.2, 175 * Math.pow(rand(), 1.35));
      const createdAt = now - daysAgo * DAY + between(-4, 4) * 3600000;
      complaints.push(
        build({
          society,
          resident: pick(residents),
          template: pick(templates),
          priority: priorityPick(),
          createdAt,
          target: randomTarget(daysAgo),
          withPhoto: rand() < 0.45,
        }),
      );
    }
  }

  // ---------- curated showcase records ----------
  const neha = byEmail('neha.gupta@greenvalley.in');
  const karan = byEmail('karan.malhotra@greenvalley.in');
  const vikas = byEmail('vikas.jain@greenvalley.in');
  const kavita = byEmail('kavita.joshi@royalresidency.in');
  const rahul = byEmail('rahul.kumar@greenvalley.in');
  const rohit = byEmail('rohit.verma@greenvalley.in');
  const T = (title: string) => TEMPLATES.find((x) => x.title === title)!;

  complaints.push(
    // Neha's history: one closed with 5 stars, one lift job in progress
    build({ society: gv, resident: neha, template: T('Kitchen sink drain blocked'), priority: 'MEDIUM', createdAt: now - 41 * DAY, target: 'CLOSED', forceTech: rahul, withPhoto: true, rating: 5 }),
    build({ society: gv, resident: neha, template: T('Lift door closing on people'), priority: 'HIGH', createdAt: now - 1.6 * DAY, target: 'IN_PROGRESS', withPhoto: false }),
    // Rahul's queue: one pending acceptance, one in progress
    build({ society: gv, resident: vikas, template: T('Bathroom tap continuously dripping'), priority: 'LOW', createdAt: now - 0.9 * DAY, target: 'ASSIGNED', forceTech: rahul }),
    build({ society: gv, resident: karan, template: T('Burst pipe under wash basin'), priority: 'EMERGENCY', createdAt: now - 0.4 * DAY, target: 'IN_PROGRESS', forceTech: rahul, withPhoto: true }),
    // Electricity scenario (#2): example already in progress with Rohit + a fresh one ready to assign
    build({ society: gv, resident: vikas, template: T('MCB trips when geyser is switched on'), priority: 'HIGH', createdAt: now - 1.1 * DAY, target: 'ACCEPTED', forceTech: rohit }),
    build({
      society: gv,
      resident: karan,
      template: {
        category: 'Electricity',
        subcategory: 'Voltage fluctuation',
        title: 'Power fluctuation in kitchen sockets',
        description: 'Kitchen sockets keep switching off and on; the refrigerator stabiliser clicks constantly. Started this morning.',
        resolution: '',
      },
      priority: 'HIGH',
      createdAt: now - 2.5 * 3600000,
      target: 'SUBMITTED',
      withPhoto: true,
    }),
    // Royal Residency resident
    build({ society: rr, resident: kavita, template: T('Seepage on bedroom wall'), priority: 'MEDIUM', createdAt: now - 3.2 * DAY, target: 'RESOLVED' }),
    build({ society: rr, resident: kavita, template: T('Garbage not collected for 2 days'), priority: 'LOW', createdAt: now - 26 * DAY, target: 'CLOSED', rating: 4 }),
  );

  // ---------- complaint codes in chronological order ----------
  const counters: Record<string, number> = {};
  complaints.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const c of complaints) {
    const s = societies.find((x) => x.id === c.societyId)!;
    const year = new Date(c.createdAt).getFullYear();
    const key = `${s.code}-${year}`;
    counters[key] = (counters[key] || 0) + 1;
    c.code = `SC-${s.code}-${year}-${String(counters[key]).padStart(4, '0')}`;
  }

  // ---------- notifications + activity derived from recent timeline events ----------
  const notifications: Notification[] = [];
  const activity: ActivityLog[] = [];
  const admins = (sid: string) => users.filter((u) => u.role === 'SOCIETY_ADMIN' && u.societyId === sid).map((u) => u.id);
  const add = (userIds: (string | null)[], type: string, title: string, message: string, c: Complaint, at: string) => {
    for (const userId of userIds) {
      if (!userId) continue;
      notifications.push({ id: uid(), userId, type, title, message, complaintId: c.id, createdAt: at, read: now - new Date(at).getTime() > 1.5 * DAY });
    }
  };
  for (const c of complaints) {
    for (const e of c.timeline) {
      const age = now - new Date(e.at).getTime();
      if (age < 30 * DAY) {
        activity.push({ id: uid(), societyId: c.societyId, actor: e.by, action: e.action.charAt(0).toLowerCase() + e.action.slice(1), target: c.code, at: e.at });
      }
      if (age > 14 * DAY) continue;
      switch (e.status) {
        case 'SUBMITTED':
          add(admins(c.societyId), 'NEW_COMPLAINT', `New complaint ${c.code}`, `"${c.title}" from flat ${c.flat}`, c, e.at);
          break;
        case 'ASSIGNED':
          add([c.technicianId], 'ASSIGNED', `New job assigned: ${c.code}`, `${c.title} - Flat ${c.flat}. Priority ${c.priority}.`, c, e.at);
          add([c.residentId], 'ASSIGNED', `Technician assigned to ${c.code}`, e.action, c, e.at);
          break;
        case 'ACCEPTED':
          add([...admins(c.societyId), c.residentId], 'ACCEPTED', `${e.by.name} accepted ${c.code}`, c.title, c, e.at);
          break;
        case 'IN_PROGRESS':
          add([c.residentId], 'IN_PROGRESS', `Work started on ${c.code}`, `${e.by.name} is working on "${c.title}".`, c, e.at);
          break;
        case 'RESOLVED':
          add(admins(c.societyId), 'RESOLVED', `${c.code} resolved - verification needed`, `${e.by.name} completed "${c.title}".`, c, e.at);
          add([c.residentId], 'RESOLVED', `Work completed on ${c.code}`, 'Awaiting admin verification.', c, e.at);
          break;
        case 'VERIFIED':
          add([c.residentId], 'VERIFIED', `${c.code} verified`, 'The work has been verified. Please share your feedback.', c, e.at);
          add([c.technicianId], 'VERIFIED', `Job ${c.code} verified`, `${e.by.name} verified your work.`, c, e.at);
          break;
        case 'CLOSED':
          add([c.technicianId], 'CLOSED', `${c.code} closed`, e.remarks || 'Complaint closed.', c, e.at);
          break;
      }
    }
  }
  const superAdmin = actor(users[0]);
  activity.push(
    { id: uid(), societyId: gv.id, actor: superAdmin, action: 'created society', target: gv.name, at: gv.createdAt },
    { id: uid(), societyId: rr.id, actor: superAdmin, action: 'created society', target: rr.name, at: rr.createdAt },
  );

  return {
    version: 1,
    societies,
    users,
    complaints,
    notifications,
    activity,
    counters,
    settings: {
      platformName: 'SocietyCare',
      supportEmail: 'support@societycare.in',
      reopenWindowDays: 7,
      maxImagesPerComplaint: 5,
      slaHours: { LOW: 96, MEDIUM: 48, HIGH: 24, EMERGENCY: 6 },
    },
  };
}
