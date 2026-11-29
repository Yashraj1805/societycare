import { Link } from 'react-router-dom';
import { Plus, ClipboardList, Hourglass, CheckCircle2, Star, Building2, Home, Bell, ArrowRight, Droplets, Zap, ArrowUpDown, Sparkles } from 'lucide-react';
import { Card, CardHeader, EmptyState, LinkButton, PageHeader, PageLoader, StatCard } from '@/components/ui';
import { ComplaintRowCard, ProgressSteps } from '@/components/complaint';
import { useComplaints, useNotifications } from '@/lib/hooks';
import { useAuth, useUser } from '@/lib/auth';
import { DONE, OPEN_STATUSES } from '@/lib/constants';
import { ago, cn } from '@/lib/utils';

const QUICK = [
  { cat: 'Water Leakage', icon: Droplets, tint: 'bg-sky-50 text-sky-600' },
  { cat: 'Electricity', icon: Zap, tint: 'bg-amber-50 text-amber-600' },
  { cat: 'Lift Maintenance', icon: ArrowUpDown, tint: 'bg-violet-50 text-violet-600' },
  { cat: 'Housekeeping', icon: Sparkles, tint: 'bg-emerald-50 text-emerald-600' },
];

export default function ResidentDashboard() {
  const user = useUser();
  const { session } = useAuth();
  const { data, isLoading } = useComplaints();
  const notes = useNotifications();
  if (isLoading) return <PageLoader />;
  const list = data ?? [];
  const open = list.filter((c) => OPEN_STATUSES.includes(c.status));
  const done = list.filter((c) => DONE.includes(c.status));
  const awaitingFeedback = list.filter((c) => ['VERIFIED', 'CLOSED'].includes(c.status) && !c.feedback);
  const latest = open[0];

  return (
    <div>
      <PageHeader
        eyebrow={`${session?.society?.name} · Flat ${user.flat}`}
        title={`Hello, ${user.name.split(' ')[0]} 👋`}
        subtitle="Report an issue in your flat or building and track it until it's fixed."
        actions={
          <LinkButton to="/resident/new" icon={Plus} size="lg">
            Raise complaint
          </LinkButton>
        }
      />

      {awaitingFeedback.length > 0 && (
        <Link to={`/resident/complaints/${awaitingFeedback[0].id}`} className="mb-6 flex items-center gap-3 rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 to-white px-5 py-4 hover:shadow-card">
          <Star className="h-5 w-5 shrink-0 fill-amber-400 text-amber-400" />
          <div className="flex-1 text-sm">
            <b>{awaitingFeedback[0].title}</b> was fixed and verified. <span className="text-ink-soft">Tell us how it went.</span>
          </div>
          <ArrowRight className="h-4 w-4 text-amber-600" />
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Total complaints" value={list.length} icon={ClipboardList} tone="slate" to="/resident/complaints" />
        <StatCard label="Open" value={open.length} icon={Hourglass} tone="amber" to="/resident/complaints?tab=open" />
        <StatCard label="Resolved" value={done.length} icon={CheckCircle2} tone="green" to="/resident/complaints?tab=done" />
        <StatCard label="Unread updates" value={notes.data?.unread ?? 0} icon={Bell} to="/resident/notifications" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          {latest && (
            <Card className="overflow-hidden">
              <div className="flex items-start justify-between gap-3 p-5">
                <div className="min-w-0">
                  <div className="text-xs font-semibold uppercase tracking-wider text-brand-600">Latest open complaint</div>
                  <Link to={`/resident/complaints/${latest.id}`} className="mt-1 block truncate text-lg font-semibold hover:text-brand-700">
                    {latest.title}
                  </Link>
                  <div className="text-xs text-ink-mute">
                    <span className="font-mono">{latest.code}</span> · raised {ago(latest.createdAt)}
                    {latest.technician && <> · {latest.technician.name} ({latest.technician.specialization})</>}
                  </div>
                </div>
                <LinkButton to={`/resident/complaints/${latest.id}/track`} size="sm" variant="secondary">
                  Track
                </LinkButton>
              </div>
              <div className="border-t border-line bg-slate-50/50 px-5 py-4">
                <ProgressSteps status={latest.status} />
              </div>
            </Card>
          )}
          <Card>
            <CardHeader title="Recent complaints" icon={ClipboardList} action={<Link to="/resident/complaints" className="text-xs font-medium text-brand-600 hover:underline">View all →</Link>} />
            {list.length ? (
              <div className="divide-y divide-line">
                {list.slice(0, 6).map((c) => (
                  <ComplaintRowCard key={c.id} c={c} to={`/resident/complaints/${c.id}`} />
                ))}
              </div>
            ) : (
              <EmptyState title="No complaints yet" description="Raise your first complaint and we'll keep you posted at every step." action={<LinkButton to="/resident/new" icon={Plus}>Raise complaint</LinkButton>} />
            )}
          </Card>
        </div>
        <div className="space-y-6">
          <Card>
            <CardHeader title="Quick report" subtitle="Common issues" />
            <div className="grid grid-cols-2 gap-3 p-5">
              {QUICK.map((q) => (
                <Link key={q.cat} to={`/resident/new?category=${encodeURIComponent(q.cat)}`} className="flex flex-col items-center gap-2 rounded-xl border border-line p-4 text-center transition hover:border-brand-300 hover:shadow-card">
                  <span className={cn('grid h-10 w-10 place-items-center rounded-xl', q.tint)}>
                    <q.icon className="h-5 w-5" />
                  </span>
                  <span className="text-xs font-medium">{q.cat}</span>
                </Link>
              ))}
            </div>
          </Card>
          <Card className="p-5">
            <div className="text-[13px] font-semibold">My residence</div>
            <div className="mt-3 space-y-2.5 text-sm">
              <div className="flex items-center gap-2.5"><Building2 className="h-4 w-4 text-ink-faint" /> {session?.society?.name}</div>
              <div className="flex items-center gap-2.5"><Home className="h-4 w-4 text-ink-faint" /> {user.building}, Flat {user.flat}</div>
              <div className="pl-[26px] text-xs text-ink-mute">{session?.society?.location}</div>
            </div>
            <LinkButton to="/resident/profile" variant="outline" size="sm" className="mt-4 w-full">
              View profile
            </LinkButton>
          </Card>
        </div>
      </div>
    </div>
  );
}
