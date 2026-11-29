import { useParams } from 'react-router-dom';
import { ArrowLeft, Phone, HardHat } from 'lucide-react';
import { Avatar, Card, CategoryIcon, ErrorState, LinkButton, PageLoader, PriorityBadge, StatusBadge } from '@/components/ui';
import { Gallery, ProgressSteps, Timeline } from '@/components/complaint';
import { useComplaint } from '@/lib/hooks';
import { fmtDateTime, fmtHours, hoursSince } from '@/lib/utils';
import { ResidentActions } from '@/pages/shared/complaintActions';

export default function TrackPage() {
  const { id } = useParams();
  const { data: c, isLoading, error, refetch } = useComplaint(id);
  if (isLoading) return <PageLoader />;
  if (error || !c) return <ErrorState message={(error as Error)?.message ?? 'Not found'} onRetry={() => refetch()} />;
  const after = c.evidence.filter((e) => e.kind === 'after');

  return (
    <div className="mx-auto max-w-4xl">
      <LinkButton to={`/resident/complaints/${c.id}`} variant="ghost" size="sm" icon={ArrowLeft} className="-ml-3 mb-3">
        Complaint details
      </LinkButton>
      <Card className="overflow-hidden">
        <div className="bg-gradient-to-br from-navy-900 to-brand-800 p-6 text-white">
          <div className="flex items-start gap-4">
            <CategoryIcon category={c.category} size="lg" />
            <div className="min-w-0 flex-1">
              <div className="font-mono text-xs text-navy-300">{c.code}</div>
              <h1 className="mt-0.5 font-display text-xl font-bold sm:text-2xl">{c.title}</h1>
              <div className="mt-2 flex flex-wrap gap-2">
                <StatusBadge status={c.status} />
                <PriorityBadge priority={c.priority} />
              </div>
            </div>
          </div>
          <div className="mt-6 grid grid-cols-3 gap-4 border-t border-white/10 pt-4 text-sm">
            <div>
              <div className="text-xs text-navy-300">Raised</div>
              <div className="font-medium">{fmtDateTime(c.createdAt)}</div>
            </div>
            <div>
              <div className="text-xs text-navy-300">{c.resolvedAt ? 'Resolved in' : 'Open for'}</div>
              <div className="font-medium">{fmtHours(hoursSince(c.createdAt, c.resolvedAt))}</div>
            </div>
            <div>
              <div className="text-xs text-navy-300">Updates</div>
              <div className="font-medium">{c.timeline.length} events</div>
            </div>
          </div>
        </div>
        <div className="border-b border-line px-5 py-5 sm:px-8">
          <ProgressSteps status={c.status} />
        </div>
        {c.technician && (
          <div className="flex flex-wrap items-center gap-3 border-b border-line px-6 py-4">
            <Avatar name={c.technician.name} />
            <div className="flex-1">
              <div className="text-sm font-semibold">{c.technician.name}</div>
              <div className="flex items-center gap-1 text-xs text-ink-mute">
                <HardHat className="h-3 w-3" /> {c.technician.specialization}
              </div>
            </div>
            <a href={`tel:${c.technician.phone}`} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm font-medium hover:bg-slate-50">
              <Phone className="h-3.5 w-3.5" /> {c.technician.phone}
            </a>
          </div>
        )}
        <div className="grid gap-8 p-6 md:grid-cols-[1fr_280px]">
          <div>
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-ink-mute">Complete timeline</h2>
            <Timeline events={c.timeline} />
          </div>
          <div className="space-y-4">
            {after.length > 0 && (
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-emerald-600">Completion evidence</h3>
                <Gallery images={after} size="sm" />
              </div>
            )}
            <ResidentActions c={c} trackLink={`/resident/complaints/${c.id}`} />
          </div>
        </div>
      </Card>
    </div>
  );
}
