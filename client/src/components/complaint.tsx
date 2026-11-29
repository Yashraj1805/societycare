import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  ImagePlus,
  X,
  ChevronLeft,
  ChevronRight,
  Send,
  Eye,
  UserPlus,
  ThumbsUp,
  Hammer,
  PauseCircle,
  CheckCircle2,
  BadgeCheck,
  Lock,
  Ban,
  MessageSquare,
  Clock,
  type LucideIcon,
} from 'lucide-react';
import { Avatar, CategoryIcon, PriorityBadge, StatusBadge, Card } from '@/components/ui';
import { STATUS_META, ROLE_META, DONE } from '@/lib/constants';
import { ago, cn, fmtDateTime, fmtDate, hoursSince } from '@/lib/utils';
import type { Complaint, MediaFile, Status, TimelineEvent } from '@/lib/types';

// ---------------- Image uploader ----------------
const MAX_BYTES = 5 * 1024 * 1024;
const OK_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

/**
 * Downscale large photos to max 1600px JPEG before upload. Phone photos (3-8 MB)
 * shrink to ~200-500 KB, which keeps multi-photo uploads under serverless body limits.
 */
async function compressImage(file: File): Promise<File> {
  if (file.type === 'image/gif' || file.size < 400 * 1024) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.82));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return file; // unsupported decoder - upload the original
  }
}

export function ImageUploader({ files, onChange, max = 5, label = 'Upload photos', compact }: { files: File[]; onChange: (f: File[]) => void; max?: number; label?: string; compact?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [drag, setDrag] = useState(false);
  const [previews, setPreviews] = useState<string[]>([]);
  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f));
    setPreviews(urls);
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [files]);

  const add = async (list: FileList | null) => {
    if (!list) return;
    setError('');
    const next = [...files];
    for (const original of Array.from(list)) {
      if (!OK_TYPES.includes(original.type)) {
        setError(`${original.name}: only JPG, PNG, WEBP or GIF images are allowed`);
        continue;
      }
      if (next.length >= max) {
        setError(`You can attach up to ${max} photos`);
        break;
      }
      const f = await compressImage(original);
      if (f.size > MAX_BYTES) {
        setError(`${original.name} is larger than 5 MB`);
        continue;
      }
      next.push(f);
    }
    onChange(next);
  };

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          add(e.dataTransfer.files);
        }}
        onClick={() => input.current?.click()}
        className={cn(
          'flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed text-center transition',
          compact ? 'px-4 py-4' : 'px-6 py-7',
          drag ? 'border-brand-400 bg-brand-50' : 'border-line bg-slate-50/60 hover:border-brand-300 hover:bg-brand-50/40',
        )}
      >
        <span className="mb-2 grid h-10 w-10 place-items-center rounded-xl bg-white text-brand-600 shadow-sm">
          <ImagePlus className="h-5 w-5" />
        </span>
        <div className="text-sm font-medium text-ink">{label}</div>
        <div className="text-xs text-ink-mute">Drag & drop or click · JPG, PNG, WEBP · up to {max} × 5 MB</div>
        <input
          ref={input}
          type="file"
          accept={OK_TYPES.join(',')}
          multiple
          hidden
          onChange={(e) => {
            add(e.target.files);
            e.target.value = '';
          }}
        />
      </div>
      {error && <p className="mt-1.5 text-xs font-medium text-rose-600">{error}</p>}
      {files.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {files.map((f, i) => (
            <div key={i} className="group relative h-20 w-20 overflow-hidden rounded-lg border border-line bg-slate-100">
              {previews[i] && <img src={previews[i]} alt={f.name} className="h-full w-full object-cover" />}
              <button type="button" onClick={() => onChange(files.filter((_, j) => j !== i))} className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-navy-950/70 text-white opacity-90 hover:bg-rose-600" aria-label="Remove photo">
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------- Gallery + lightbox ----------------
export function Gallery({ images, size = 'md' }: { images: MediaFile[]; size?: 'sm' | 'md' }) {
  const [idx, setIdx] = useState<number | null>(null);
  useEffect(() => {
    if (idx === null) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIdx(null);
      if (e.key === 'ArrowRight') setIdx((i) => (i === null ? i : (i + 1) % images.length));
      if (e.key === 'ArrowLeft') setIdx((i) => (i === null ? i : (i - 1 + images.length) % images.length));
    };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [idx, images.length]);
  if (!images.length) return null;
  const dim = size === 'sm' ? 'h-16 w-16' : 'h-24 w-24 sm:h-28 sm:w-28';
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {images.map((img, i) => (
          <button key={img.id} onClick={() => setIdx(i)} className={cn('group relative overflow-hidden rounded-lg border border-line bg-slate-100', dim)}>
            <img src={img.url} alt={img.name} className="h-full w-full object-cover transition group-hover:scale-105" loading="lazy" />
            {img.kind && img.kind !== 'complaint' && (
              <span className={cn('absolute bottom-1 left-1 rounded px-1.5 py-px text-[10px] font-semibold uppercase', img.kind === 'after' ? 'bg-emerald-600 text-white' : img.kind === 'before' ? 'bg-amber-500 text-white' : 'bg-navy-900/75 text-white')}>{img.kind}</span>
            )}
          </button>
        ))}
      </div>
      {idx !== null &&
        createPortal(
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-navy-950/90 p-4 animate-fade-in" onClick={() => setIdx(null)}>
            <img src={images[idx].url} alt={images[idx].name} className="max-h-[85vh] max-w-full rounded-lg object-contain shadow-2xl" onClick={(e) => e.stopPropagation()} />
            <div className="absolute bottom-5 left-1/2 -translate-x-1/2 rounded-full bg-white/10 px-3 py-1 text-xs text-white">
              {idx + 1} / {images.length} · {images[idx].kind ?? 'photo'} · {fmtDateTime(images[idx].at)}
            </div>
            <button className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20" aria-label="Close">
              <X className="h-5 w-5" />
            </button>
            {images.length > 1 && (
              <>
                <button onClick={(e) => { e.stopPropagation(); setIdx((idx - 1 + images.length) % images.length); }} className="absolute left-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20" aria-label="Previous">
                  <ChevronLeft className="h-6 w-6" />
                </button>
                <button onClick={(e) => { e.stopPropagation(); setIdx((idx + 1) % images.length); }} className="absolute right-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20" aria-label="Next">
                  <ChevronRight className="h-6 w-6" />
                </button>
              </>
            )}
          </div>,
          document.body,
        )}
    </>
  );
}

// ---------------- Timeline ----------------
const EVENT_ICON: Record<Status, LucideIcon> = {
  SUBMITTED: Send,
  UNDER_REVIEW: Eye,
  ASSIGNED: UserPlus,
  ACCEPTED: ThumbsUp,
  IN_PROGRESS: Hammer,
  ON_HOLD: PauseCircle,
  RESOLVED: CheckCircle2,
  VERIFIED: BadgeCheck,
  CLOSED: Lock,
  REJECTED: Ban,
};

function eventIcon(e: TimelineEvent, prev?: TimelineEvent) {
  // Same-status events are notes/updates rather than transitions.
  if (prev && prev.status === e.status && !/resumed|rework|reassign|priority/i.test(e.action)) return MessageSquare;
  if (/priority/i.test(e.action)) return Clock;
  return EVENT_ICON[e.status];
}

export function Timeline({ events, compact }: { events: TimelineEvent[]; compact?: boolean }) {
  const list = [...events].reverse();
  return (
    <ol className="relative">
      {list.map((e, i) => {
        const prev = events[events.length - 2 - i];
        const Icon = eventIcon(e, prev);
        const latest = i === 0;
        const color = STATUS_META[e.status].color;
        return (
          <li key={e.id} className="relative flex gap-4 pb-6 last:pb-0">
            {i < list.length - 1 && <span className="absolute left-[17px] top-9 bottom-0 w-px bg-line" />}
            <span
              className={cn('relative z-10 grid h-9 w-9 shrink-0 place-items-center rounded-full ring-4 ring-white', latest && 'shadow-md')}
              style={{ background: latest ? color : `${color}1A`, color: latest ? '#fff' : color }}
            >
              <Icon className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1 pt-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-sm font-semibold text-ink">{e.action}</span>
                {!compact && <StatusBadge status={e.status} />}
              </div>
              <div className="mt-0.5 text-xs text-ink-mute">
                {e.by.name} · {ROLE_META[e.by.role].label} · {fmtDateTime(e.at)}
              </div>
              {e.remarks && <div className="mt-2 rounded-lg border border-line bg-slate-50 px-3 py-2 text-[13px] leading-relaxed text-ink-soft">{e.remarks}</div>}
              {e.images && e.images.length > 0 && (
                <div className="mt-2">
                  <Gallery images={e.images} size="sm" />
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

// ---------------- Progress stepper ----------------
const STEPS: { key: Status[]; label: string }[] = [
  { key: ['SUBMITTED', 'UNDER_REVIEW'], label: 'Submitted' },
  { key: ['ASSIGNED'], label: 'Assigned' },
  { key: ['ACCEPTED', 'IN_PROGRESS', 'ON_HOLD'], label: 'In progress' },
  { key: ['RESOLVED'], label: 'Resolved' },
  { key: ['VERIFIED', 'CLOSED'], label: 'Verified' },
];

export function ProgressSteps({ status }: { status: Status }) {
  if (status === 'REJECTED') return null;
  const current = STEPS.findIndex((s) => s.key.includes(status));
  return (
    <div className="flex items-center">
      {STEPS.map((s, i) => {
        const done = i < current || status === 'CLOSED';
        const active = i === current && status !== 'CLOSED';
        return (
          <div key={s.label} className="flex flex-1 items-center last:flex-none">
            <div className="flex flex-col items-center gap-1.5">
              <span className={cn('grid h-7 w-7 place-items-center rounded-full text-xs font-bold transition', done ? 'bg-emerald-500 text-white' : active ? 'bg-brand-600 text-white ring-4 ring-brand-100' : 'bg-slate-100 text-ink-faint')}>
                {done ? <CheckCircle2 className="h-4 w-4" /> : i + 1}
              </span>
              <span className={cn('whitespace-nowrap text-[11px] font-medium', done || active ? 'text-ink' : 'text-ink-faint')}>{s.label}</span>
            </div>
            {i < STEPS.length - 1 && <div className={cn('mx-1 mb-5 h-0.5 flex-1 rounded', i < current || status === 'CLOSED' ? 'bg-emerald-400' : 'bg-slate-200')} />}
          </div>
        );
      })}
    </div>
  );
}

// ---------------- SLA indicator ----------------
export function SlaTag({ c, slaHours }: { c: Complaint; slaHours?: Record<string, number> }) {
  if (!slaHours || c.status === 'REJECTED') return null;
  const limit = slaHours[c.priority];
  const spent = hoursSince(c.createdAt, c.resolvedAt);
  const done = DONE.includes(c.status);
  const breached = spent > limit;
  if (done) return <span className={cn('text-xs font-medium', breached ? 'text-orange-600' : 'text-emerald-600')}>{breached ? 'Resolved after SLA' : 'Resolved within SLA'}</span>;
  const left = limit - spent;
  return <span className={cn('text-xs font-medium', breached ? 'text-rose-600' : left < limit * 0.25 ? 'text-amber-600' : 'text-ink-mute')}>{breached ? `SLA breached by ${Math.round(-left)}h` : `${Math.round(left)}h left in SLA`}</span>;
}

// ---------------- Complaint list (table on desktop, cards on mobile) ----------------
export function ComplaintTable({ items, base, showSociety, showResident = true, showTech = true }: { items: Complaint[]; base: string; showSociety?: boolean; showResident?: boolean; showTech?: boolean }) {
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line bg-slate-50/70 text-left text-[11.5px] font-semibold uppercase tracking-wide text-ink-mute">
              <th className="px-5 py-3">Complaint</th>
              {showSociety && <th className="px-3 py-3">Society</th>}
              {showResident && <th className="px-3 py-3">Resident</th>}
              <th className="px-3 py-3">Priority</th>
              <th className="px-3 py-3">Status</th>
              {showTech && <th className="px-3 py-3">Technician</th>}
              <th className="px-5 py-3 text-right">Raised</th>
            </tr>
          </thead>
          <tbody>
            {items.map((c) => (
              <tr key={c.id} className="group border-b border-line/70 last:border-0 hover:bg-brand-50/30">
                <td className="px-5 py-3">
                  <Link to={`${base}/${c.id}`} className="flex items-center gap-3">
                    <CategoryIcon category={c.category} />
                    <span className="min-w-0">
                      <span className="block max-w-[320px] truncate font-medium text-ink group-hover:text-brand-700">{c.title}</span>
                      <span className="block text-xs text-ink-mute">
                        <span className="font-mono">{c.code}</span> · {c.category}
                      </span>
                    </span>
                  </Link>
                </td>
                {showSociety && <td className="px-3 py-3 text-[13px] text-ink-soft">{c.society?.name}</td>}
                {showResident && (
                  <td className="px-3 py-3">
                    <div className="text-[13px] font-medium text-ink">{c.resident?.name}</div>
                    <div className="text-xs text-ink-mute">Flat {c.flat}</div>
                  </td>
                )}
                <td className="px-3 py-3">
                  <PriorityBadge priority={c.priority} />
                </td>
                <td className="px-3 py-3">
                  <StatusBadge status={c.status} />
                </td>
                {showTech && (
                  <td className="px-3 py-3 text-[13px]">
                    {c.technician ? (
                      <div className="flex items-center gap-2">
                        <Avatar name={c.technician.name} size="sm" />
                        <span className="text-ink-soft">{c.technician.name}</span>
                      </div>
                    ) : (
                      <span className="text-ink-faint">Unassigned</span>
                    )}
                  </td>
                )}
                <td className="px-5 py-3 text-right text-xs text-ink-mute">
                  <div>{fmtDate(c.createdAt)}</div>
                  <div className="text-ink-faint">{ago(c.createdAt)}</div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="divide-y divide-line md:hidden">
        {items.map((c) => (
          <ComplaintRowCard key={c.id} c={c} to={`${base}/${c.id}`} />
        ))}
      </div>
    </>
  );
}

export function ComplaintRowCard({ c, to, showTech = true }: { c: Complaint; to: string; showTech?: boolean }) {
  return (
    <Link to={to} className="flex gap-3 px-4 py-3.5 hover:bg-slate-50 sm:px-5">
      <CategoryIcon category={c.category} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <span className="truncate text-sm font-medium text-ink">{c.title}</span>
          <StatusBadge status={c.status} className="shrink-0" />
        </div>
        <div className="mt-0.5 text-xs text-ink-mute">
          <span className="font-mono">{c.code}</span> · Flat {c.flat} · {ago(c.createdAt)}
        </div>
        <div className="mt-1.5 flex items-center gap-2">
          <PriorityBadge priority={c.priority} />
          {showTech && c.technician && <span className="truncate text-xs text-ink-soft">→ {c.technician.name}</span>}
        </div>
      </div>
    </Link>
  );
}

export function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2 text-sm">
      <span className="shrink-0 text-ink-mute">{label}</span>
      <span className="text-right font-medium text-ink">{children}</span>
    </div>
  );
}

export function MiniCard({ children, className }: { children: React.ReactNode; className?: string }) {
  return <Card className={cn('p-5', className)}>{children}</Card>;
}
