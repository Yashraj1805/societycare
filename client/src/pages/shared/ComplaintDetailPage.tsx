import { useEffect, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Building2, CalendarClock, ClipboardCheck, FileText, History, Images, MessageSquare, Phone, User as UserIcon, HardHat, Mail, MapPin, Star, SearchX } from 'lucide-react';
import { Avatar, Card, CardHeader, CategoryIcon, EmptyState, PageLoader, PriorityBadge, StatusBadge, Stars, LinkButton, ErrorState } from '@/components/ui';
import { Gallery, InfoRow, ProgressSteps, SlaTag, Timeline } from '@/components/complaint';
import { useComplaint, useSettings } from '@/lib/hooks';
import { useUser } from '@/lib/auth';
import { ROLE_META } from '@/lib/constants';
import { ApiError } from '@/lib/api';
import { ago, fmtDateTime } from '@/lib/utils';
import { AdminActions, ResidentActions, TechActions } from './complaintActions';

export default function ComplaintDetailPage({ focus }: { focus?: 'update' | 'evidence' }) {
  const { id } = useParams();
  const user = useUser();
  const { data: c, isLoading, error, refetch } = useComplaint(id);
  const settings = useSettings();
  const workRef = useRef<HTMLDivElement>(null);
  const evidenceRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!c) return;
    if (focus === 'update') workRef.current?.scrollIntoView({ behavior: 'smooth' });
    if (focus === 'evidence') evidenceRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [c, focus]);

  const base = ROLE_META[user.role].base;
  const listPath = user.role === 'TECHNICIAN' ? `${base}/jobs` : `${base}/complaints`;

  if (isLoading) return <PageLoader />;
  if (error || !c) {
    if (error instanceof ApiError && error.status === 404)
      return (
        <Card>
          <EmptyState icon={SearchX} title="Complaint not found" description="It may not exist, or it belongs to a society you don't have access to." action={<LinkButton to={listPath} variant="outline">Back to list</LinkButton>} />
        </Card>
      );
    return <ErrorState message={(error as Error)?.message ?? 'Unknown error'} onRetry={() => refetch()} />;
  }

  const before = c.evidence.filter((e) => e.kind === 'before');
  const after = c.evidence.filter((e) => e.kind === 'after');
  const during = c.evidence.filter((e) => e.kind === 'progress');
  const isAdmin = user.role === 'SOCIETY_ADMIN';

  return (
    <div>
      <Link to={listPath} className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-mute hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Back to {user.role === 'TECHNICIAN' ? 'jobs' : 'complaints'}
      </Link>

      {/* Header */}
      <Card className="mb-6 overflow-hidden">
        <div className="flex flex-col gap-4 p-5 sm:p-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 gap-4">
            <CategoryIcon category={c.category} size="lg" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-ink-soft">{c.code}</span>
                <StatusBadge status={c.status} />
                <PriorityBadge priority={c.priority} />
                {c.reopenCount > 0 && <span className="rounded-full bg-orange-50 px-2 py-0.5 text-xs font-medium text-orange-700 ring-1 ring-orange-200">Reopened ×{c.reopenCount}</span>}
              </div>
              <h1 className="mt-2 font-display text-xl font-bold tracking-tight text-ink sm:text-2xl">{c.title}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-mute">
                <span>
                  {c.category} · {c.subcategory}
                </span>
                <span className="hidden sm:inline">•</span>
                <span>
                  {c.society?.name} · {c.building} · Flat {c.flat}
                </span>
                <span className="hidden sm:inline">•</span>
                <span title={fmtDateTime(c.createdAt)}>Raised {ago(c.createdAt)}</span>
              </div>
              <div className="mt-1.5">
                <SlaTag c={c} slaHours={settings.data?.slaHours} />
              </div>
            </div>
          </div>
        </div>
        {c.status !== 'REJECTED' && (
          <div className="border-t border-line bg-slate-50/50 px-5 py-4 sm:px-8">
            <ProgressSteps status={c.status} />
          </div>
        )}
        {c.status === 'REJECTED' && (
          <div className="border-t border-rose-100 bg-rose-50 px-6 py-3 text-sm text-rose-800">
            <b>Rejected:</b> {c.adminRemarks[c.adminRemarks.length - 1]?.text}
          </div>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main column */}
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader title="Complaint details" icon={FileText} />
            <div className="p-5">
              <p className="whitespace-pre-line text-[14.5px] leading-relaxed text-ink-soft">{c.description}</p>
              <div className="mt-4 grid gap-x-8 sm:grid-cols-2">
                <InfoRow label="Preferred visit">{c.preferredVisitTime || 'Anytime'}</InfoRow>
                <InfoRow label="Contact">{c.contactPhone}</InfoRow>
                <InfoRow label="Category">{c.category}</InfoRow>
                <InfoRow label="Subcategory">{c.subcategory}</InfoRow>
              </div>
              {c.images.length > 0 && (
                <div className="mt-5">
                  <div className="mb-2 flex items-center gap-1.5 text-[13px] font-medium text-ink">
                    <Images className="h-4 w-4 text-ink-mute" /> Photos from resident ({c.images.length})
                  </div>
                  <Gallery images={c.images} />
                </div>
              )}
            </div>
          </Card>

          <div ref={evidenceRef} className="scroll-mt-24">
            <Card>
              <CardHeader title="Resolution evidence" subtitle="Before / after photos and technician notes" icon={ClipboardCheck} />
              <div className="p-5">
                {c.evidence.length === 0 && c.technicianRemarks.length === 0 ? (
                  <p className="text-sm text-ink-mute">No work evidence uploaded yet.</p>
                ) : (
                  <div className="space-y-5">
                    {before.length > 0 && (
                      <div>
                        <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-amber-600">Before</div>
                        <Gallery images={before} />
                      </div>
                    )}
                    {during.length > 0 && (
                      <div>
                        <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-mute">During work</div>
                        <Gallery images={during} />
                      </div>
                    )}
                    {after.length > 0 && (
                      <div>
                        <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-emerald-600">After</div>
                        <Gallery images={after} />
                      </div>
                    )}
                  </div>
                )}
              </div>
            </Card>
          </div>

          {(c.adminRemarks.length > 0 || c.technicianRemarks.length > 0) && (
            <div className="grid gap-6 md:grid-cols-2">
              {[
                { title: 'Admin remarks', list: c.adminRemarks },
                { title: 'Technician remarks', list: c.technicianRemarks },
              ].map((g) => (
                <Card key={g.title}>
                  <CardHeader title={g.title} icon={MessageSquare} />
                  <div className="space-y-3 p-5">
                    {g.list.length === 0 ? (
                      <p className="text-sm text-ink-mute">None yet.</p>
                    ) : (
                      [...g.list].reverse().map((r) => (
                        <div key={r.id} className="flex gap-2.5">
                          <Avatar name={r.by.name} size="sm" />
                          <div className="min-w-0">
                            <div className="text-xs text-ink-mute">
                              <b className="font-semibold text-ink">{r.by.name}</b> · {ago(r.at)}
                            </div>
                            <p className="text-[13px] leading-relaxed text-ink-soft">{r.text}</p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}

          <Card>
            <CardHeader title="Status timeline & activity" subtitle={`${c.timeline.length} events`} icon={History} />
            <div className="p-5">
              <Timeline events={c.timeline} />
            </div>
          </Card>
        </div>

        {/* Side column */}
        <div className="space-y-6">
          {isAdmin && <AdminActions c={c} />}
          {user.role === 'TECHNICIAN' && <TechActions c={c} anchorRef={workRef} />}
          {user.role === 'RESIDENT' && <ResidentActions c={c} trackLink={`/resident/complaints/${c.id}/track`} />}
          {user.role === 'SUPER_ADMIN' && (
            <Card className="p-5 text-sm text-ink-soft">
              <b className="text-ink">Monitoring view.</b> Workflow actions are performed by the {c.society?.name} admin.
            </Card>
          )}

          <Card>
            <CardHeader title="Assigned technician" icon={HardHat} />
            <div className="p-5">
              {c.technician ? (
                <div>
                  <div className="flex items-center gap-3">
                    <Avatar name={c.technician.name} size="lg" />
                    <div>
                      <div className="font-semibold text-ink">{c.technician.name}</div>
                      <div className="text-xs text-ink-mute">{c.technician.specialization}</div>
                      <div className="mt-1 text-xs font-medium text-ink-soft">
                        {c.assignmentStatus === 'PENDING' ? '⏳ Awaiting acceptance' : c.assignmentStatus === 'ACCEPTED' ? '✓ Accepted' : ''}
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 space-y-1.5 text-[13px]">
                    <a href={`tel:${c.technician.phone}`} className="flex items-center gap-2 text-ink-soft hover:text-brand-700">
                      <Phone className="h-3.5 w-3.5" /> {c.technician.phone}
                    </a>
                  </div>
                  {c.assignmentInstructions && user.role !== 'TECHNICIAN' && <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-ink-soft"><b>Instructions:</b> {c.assignmentInstructions}</div>}
                </div>
              ) : (
                <p className="text-sm text-ink-mute">{c.status === 'REJECTED' ? 'Not applicable.' : 'Not assigned yet.'}</p>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Resident & location" icon={UserIcon} />
            <div className="p-5">
              {c.resident && (
                <div className="flex items-center gap-3">
                  <Avatar name={c.resident.name} />
                  <div className="min-w-0">
                    <div className="font-semibold text-ink">{c.resident.name}</div>
                    <div className="truncate text-xs text-ink-mute">{c.resident.email}</div>
                  </div>
                </div>
              )}
              <div className="mt-4 space-y-2 text-[13px] text-ink-soft">
                <div className="flex items-center gap-2"><Building2 className="h-3.5 w-3.5 text-ink-faint" /> {c.society?.name}</div>
                <div className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5 text-ink-faint" /> {c.building} · Flat {c.flat} · {c.society?.location}</div>
                <div className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-ink-faint" /> {c.contactPhone}</div>
                {c.resident && <div className="flex items-center gap-2"><Mail className="h-3.5 w-3.5 text-ink-faint" /> {c.resident.email}</div>}
                <div className="flex items-center gap-2"><CalendarClock className="h-3.5 w-3.5 text-ink-faint" /> {c.preferredVisitTime || 'Anytime'}</div>
              </div>
            </div>
          </Card>

          {c.feedback && user.role !== 'RESIDENT' && (
            <Card className="p-5">
              <div className="flex items-center gap-2 text-[13px] font-semibold"><Star className="h-4 w-4 text-amber-500" /> Resident feedback</div>
              <div className="mt-2"><Stars rating={c.feedback.rating} size="lg" /></div>
              {c.feedback.comment && <p className="mt-2 text-sm text-ink-soft">"{c.feedback.comment}"</p>}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
