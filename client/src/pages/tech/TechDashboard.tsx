import { Link } from 'react-router-dom';
import { BellRing, Wrench, CheckCircle2, Star, Hammer, PauseCircle, ArrowRight, MapPin, Clock } from 'lucide-react';
import { Card, CardHeader, CategoryIcon, EmptyState, PageHeader, PageLoader, PriorityBadge, StatCard, StatusBadge, LinkButton } from '@/components/ui';
import { useComplaints } from '@/lib/hooks';
import { useAuth, useUser } from '@/lib/auth';
import { DONE } from '@/lib/constants';
import { ago } from '@/lib/utils';
import type { Complaint } from '@/lib/types';

function JobCard({ c, cta }: { c: Complaint; cta: string }) {
  return (
    <Link to={`/tech/jobs/${c.id}`} className="group flex min-w-0 flex-col gap-3 rounded-xl border border-line bg-white p-4 transition hover:border-brand-300 hover:shadow-card">
      <div className="flex items-start gap-3">
        <CategoryIcon category={c.category} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold text-ink group-hover:text-brand-700">{c.title}</div>
          <div className="text-xs text-ink-mute">
            <span className="font-mono">{c.code}</span> · {c.subcategory}
          </div>
        </div>
        <PriorityBadge priority={c.priority} />
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-soft">
        <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" /> {c.building}, Flat {c.flat}</span>
        <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> {c.preferredVisitTime}</span>
      </div>
      <div className="flex items-center justify-between border-t border-line pt-3">
        <StatusBadge status={c.status} />
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600">
          {cta} <ArrowRight className="h-3 w-3" />
        </span>
      </div>
    </Link>
  );
}

export default function TechDashboard() {
  const user = useUser();
  const { session } = useAuth();
  const { data, isLoading } = useComplaints();
  if (isLoading) return <PageLoader />;
  const list = data ?? [];
  const pending = list.filter((c) => c.status === 'ASSIGNED' && c.assignmentStatus === 'PENDING');
  const accepted = list.filter((c) => c.status === 'ACCEPTED');
  const inProgress = list.filter((c) => c.status === 'IN_PROGRESS');
  const onHold = list.filter((c) => c.status === 'ON_HOLD');
  const done = list.filter((c) => DONE.includes(c.status));
  const rated = list.filter((c) => c.feedback);
  const rating = rated.length ? Math.round((rated.reduce((s, c) => s + c.feedback!.rating, 0) / rated.length) * 10) / 10 : null;

  return (
    <div>
      <PageHeader
        eyebrow={`${user.specialization} · ${session?.society?.name}`}
        title={`Hi ${user.name.split(' ')[0]}, here's your day`}
        subtitle={pending.length ? `You have ${pending.length} new assignment${pending.length > 1 ? 's' : ''} waiting for your response.` : 'No new assignments right now.'}
        actions={<LinkButton to="/tech/jobs" icon={Wrench} variant="outline">All jobs</LinkButton>}
      />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="New assignments" value={pending.length} icon={BellRing} tone="rose" />
        <StatCard label="Pending tasks" value={accepted.length + inProgress.length + onHold.length} icon={Hammer} tone="amber" hint={`${inProgress.length} in progress · ${onHold.length} on hold`} />
        <StatCard label="Completed jobs" value={done.length} icon={CheckCircle2} tone="green" to="/tech/history" />
        <StatCard label="Average rating" value={rating ? `${rating}/5` : '—'} icon={Star} tone="violet" hint={`${rated.length} rated jobs`} />
      </div>

      {pending.length > 0 && (
        <Card className="mt-6 border-rose-200">
          <CardHeader title="Awaiting your response" subtitle="Accept or decline these assignments" icon={BellRing} />
          <div className="grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-3">
            {pending.map((c) => (
              <JobCard key={c.id} c={c} cta="Respond" />
            ))}
          </div>
        </Card>
      )}

      <Card className="mt-6">
        <CardHeader title="Active jobs" subtitle="Accepted, in progress and on hold" icon={Hammer} />
        {accepted.length + inProgress.length + onHold.length ? (
          <div className="grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-3">
            {[...inProgress, ...accepted, ...onHold].map((c) => (
              <JobCard key={c.id} c={c} cta={c.status === 'ACCEPTED' ? 'Start work' : c.status === 'ON_HOLD' ? 'Resume' : 'Update'} />
            ))}
          </div>
        ) : (
          <EmptyState icon={PauseCircle} title="No active jobs" description="Accepted jobs will show here." />
        )}
      </Card>

      <Card className="mt-6">
        <CardHeader title="Recently completed" icon={CheckCircle2} action={<Link to="/tech/history" className="text-xs font-medium text-brand-600 hover:underline">Job history →</Link>} />
        {done.length ? (
          <ul className="divide-y divide-line">
            {done.slice(0, 5).map((c) => (
              <li key={c.id}>
                <Link to={`/tech/jobs/${c.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                  <CategoryIcon category={c.category} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{c.title}</div>
                    <div className="text-xs text-ink-mute">Flat {c.flat} · resolved {c.resolvedAt ? ago(c.resolvedAt) : ''}</div>
                  </div>
                  {c.feedback && <span className="text-xs font-semibold text-amber-600">★ {c.feedback.rating}</span>}
                  <StatusBadge status={c.status} />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No completed jobs yet" />
        )}
      </Card>
    </div>
  );
}
