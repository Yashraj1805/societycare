import { Link } from 'react-router-dom';
import { Building2, Users, HardHat, ClipboardList, Hourglass, CheckCircle2, TrendingUp, Activity, Plus, ArrowRight, MapPin } from 'lucide-react';
import { Avatar, Badge, Card, CardHeader, ErrorState, LinkButton, PageHeader, PageLoader, StatCard } from '@/components/ui';
import { SocietyCompareChart, TrendChart } from '@/components/charts';
import { useActivity, useAnalytics, useSocieties } from '@/lib/hooks';
import { useUser } from '@/lib/auth';
import { ago, fmtHours } from '@/lib/utils';

export function ActivityFeed({ limit = 10 }: { limit?: number }) {
  const { data } = useActivity(limit);
  return (
    <ul className="divide-y divide-line">
      {(data ?? []).map((a) => (
        <li key={a.id} className="flex gap-3 px-5 py-3">
          <Avatar name={a.actor.name} size="sm" />
          <div className="min-w-0 text-[13px]">
            <span className="font-semibold text-ink">{a.actor.name}</span> <span className="text-ink-soft">{a.action}</span> {a.target && <span className="font-medium text-ink">{a.target}</span>}
            <div className="text-xs text-ink-faint">
              {a.society ? `${a.society} · ` : ''}
              {ago(a.at)}
            </div>
          </div>
        </li>
      ))}
      {data && data.length === 0 && <li className="px-5 py-8 text-center text-sm text-ink-mute">No activity yet.</li>}
    </ul>
  );
}

export default function SuperDashboard() {
  const user = useUser();
  const { data: a, isLoading, error, refetch } = useAnalytics();
  const societies = useSocieties();
  if (isLoading) return <PageLoader />;
  if (error || !a) return <ErrorState message={(error as Error)?.message ?? ''} onRetry={() => refetch()} />;
  const t = a.totals;
  return (
    <div>
      <PageHeader
        eyebrow="Platform overview"
        title={`Good ${new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}, ${user.name.split(' ')[0]}`}
        subtitle="Here's what's happening across every society on SocietyCare."
        actions={
          <LinkButton to="/admin/societies/new" icon={Plus}>
            New society
          </LinkButton>
        }
      />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-6">
        <StatCard label="Total Societies" value={t.societies} icon={Building2} to="/admin/societies" hint={`${t.activeSocieties} active`} />
        <StatCard label="Total Residents" value={t.residents} icon={Users} tone="cyan" />
        <StatCard label="Total Technicians" value={t.technicians} icon={HardHat} tone="violet" />
        <StatCard label="Total Complaints" value={t.complaints} icon={ClipboardList} tone="slate" to="/admin/complaints" />
        <StatCard label="Pending Complaints" value={t.pending} icon={Hourglass} tone="amber" to="/admin/complaints?tab=open" hint={`${t.awaitingVerification} awaiting verification`} />
        <StatCard label="Resolved Complaints" value={t.resolved} icon={CheckCircle2} tone="green" hint={`Avg. ${fmtHours(t.avgResolutionHours)} to resolve`} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Complaint trend" subtitle="All societies · last 6 months" icon={TrendingUp} action={<Link to="/admin/analytics" className="text-xs font-medium text-brand-600 hover:underline">Full analytics →</Link>} />
          <div className="p-4">
            <TrendChart data={a.monthly} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Society comparison" icon={Building2} />
          <div className="p-4">
            <SocietyCompareChart data={a.societyComparison} height={260} />
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Registered societies" icon={Building2} action={<Link to="/admin/societies" className="text-xs font-medium text-brand-600 hover:underline">Manage →</Link>} />
          <div className="divide-y divide-line">
            {societies.data?.map((s) => (
              <Link key={s.id} to={`/admin/societies/${s.id}`} className="flex flex-col gap-3 px-5 py-4 hover:bg-slate-50 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-navy-900 font-display text-xs font-bold text-white">{s.code}</span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-semibold">{s.name}</span>
                      <Badge className={s.active ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-slate-100 text-slate-600 ring-slate-200'}>{s.active ? 'Active' : 'Inactive'}</Badge>
                    </div>
                    <div className="flex items-center gap-1 text-xs text-ink-mute">
                      <MapPin className="h-3 w-3" /> {s.location} · {s.stats.admins[0]?.name ?? 'No admin'}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-4 text-center text-xs sm:w-[340px]">
                  {[
                    ['Residents', s.stats.residents],
                    ['Techs', s.stats.technicians],
                    ['Open', s.stats.open],
                    ['Rating', s.stats.satisfaction ?? '—'],
                  ].map(([l, v]) => (
                    <div key={l as string}>
                      <div className="text-base font-semibold text-ink">{v}</div>
                      <div className="text-ink-mute">{l}</div>
                    </div>
                  ))}
                </div>
                <ArrowRight className="hidden h-4 w-4 text-ink-faint sm:block" />
              </Link>
            ))}
          </div>
        </Card>
        <Card>
          <CardHeader title="Platform activity" icon={Activity} />
          <ActivityFeed limit={9} />
        </Card>
      </div>
    </div>
  );
}
