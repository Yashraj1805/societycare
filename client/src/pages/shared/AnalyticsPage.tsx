import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Clock, Gauge, PieChart as PieIcon, Star, TrendingUp, Users, AlertTriangle, Building2, Timer, CheckCircle2, ClipboardList } from 'lucide-react';
import { Card, CardHeader, ErrorState, PageHeader, PageLoader, PriorityBadge, Select, StatCard, StatusBadge, Stars } from '@/components/ui';
import { CategoryChart, PriorityBars, ResolutionChart, SocietyCompareChart, StatusDonut, TrendChart, WorkloadChart } from '@/components/charts';
import { useAnalytics, useSocieties } from '@/lib/hooks';
import { useUser } from '@/lib/auth';
import { ago, fmtHours } from '@/lib/utils';

export default function AnalyticsPage() {
  const user = useUser();
  const isSuper = user.role === 'SUPER_ADMIN';
  const [societyId, setSocietyId] = useState('');
  const societies = useSocieties();
  const { data: a, isLoading, error, refetch } = useAnalytics(societyId || undefined);
  const base = isSuper ? '/admin/complaints' : '/society/complaints';

  if (isLoading) return <PageLoader />;
  if (error || !a) return <ErrorState message={(error as Error)?.message ?? 'Failed to load'} onRetry={() => refetch()} />;
  const t = a.totals;
  const resolutionRate = t.complaints ? Math.round((t.resolved / t.complaints) * 100) : 0;

  return (
    <div>
      <PageHeader
        title={isSuper ? 'Platform Analytics' : 'Reports & Analytics'}
        subtitle="Live figures computed from complaint data. Every number updates as work progresses."
        actions={
          isSuper && (
            <Select value={societyId} onChange={(e) => setSocietyId(e.target.value)} className="w-56">
              <option value="">All societies</option>
              {societies.data?.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          )
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Total complaints" value={t.complaints} icon={ClipboardList} hint={`${t.pending} open · ${t.rejected} rejected`} />
        <StatCard label="Resolution rate" value={`${resolutionRate}%`} icon={CheckCircle2} tone="green" hint={`${t.resolved} resolved, verified or closed`} />
        <StatCard label="Avg. resolution time" value={fmtHours(t.avgResolutionHours)} icon={Timer} tone="violet" hint={`${t.slaBreaches} SLA breach${t.slaBreaches === 1 ? '' : 'es'}`} />
        <StatCard label="Resident satisfaction" value={t.satisfaction ? `${t.satisfaction}/5` : '—'} icon={Star} tone="amber" hint={t.satisfaction ? <Stars rating={t.satisfaction} /> : 'No ratings yet'} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Monthly complaint trend" subtitle="Raised vs resolved, last 6 months" icon={TrendingUp} />
          <div className="p-4">
            <TrendChart data={a.monthly} height={280} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Complaints by status" icon={PieIcon} />
          <div className="p-5">
            <StatusDonut data={a.byStatus} />
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Complaints by category" icon={BarChart3} />
          <div className="p-4">
            <CategoryChart data={a.byCategory} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Average resolution time by category" subtitle="Hours from complaint to technician resolution" icon={Clock} />
          <div className="p-4">
            <ResolutionChart data={a.resolutionByCategory} height={300} />
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Technician workload" subtitle="Active vs completed jobs" icon={Users} />
          <div className="p-4">
            <WorkloadChart data={a.technicianWorkload} height={280} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Priority mix" icon={Gauge} />
          <div className="p-5">
            <PriorityBars data={a.byPriority} />
          </div>
        </Card>
      </div>

      {isSuper && a.societyComparison.length > 1 && (
        <Card className="mt-6">
          <CardHeader title="Society-wise comparison" icon={Building2} />
          <div className="grid gap-4 p-4 xl:grid-cols-5">
            <div className="xl:col-span-3">
              <SocietyCompareChart data={a.societyComparison} />
            </div>
            <div className="overflow-x-auto xl:col-span-2">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs text-ink-mute">
                    <th className="py-2 pr-2 font-medium">Society</th>
                    <th className="px-2 py-2 text-right font-medium">Total</th>
                    <th className="px-2 py-2 text-right font-medium">Open</th>
                    <th className="px-2 py-2 text-right font-medium">Avg. time</th>
                    <th className="py-2 pl-2 text-right font-medium">Rating</th>
                  </tr>
                </thead>
                <tbody>
                  {a.societyComparison.map((s) => (
                    <tr key={s.id} className="border-b border-line/70 last:border-0">
                      <td className="py-2.5 pr-2 font-medium text-ink">{s.name}</td>
                      <td className="px-2 text-right">{s.total}</td>
                      <td className="px-2 text-right">{s.open}</td>
                      <td className="px-2 text-right">{fmtHours(s.avgResolutionHours)}</td>
                      <td className="pl-2 text-right">{s.satisfaction ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Card>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Open high-priority complaints" subtitle="High & emergency, oldest first" icon={AlertTriangle} />
          {a.highPriorityOpen.length === 0 ? (
            <p className="p-5 text-sm text-ink-mute">No open high-priority complaints. 🎉</p>
          ) : (
            <ul className="divide-y divide-line">
              {a.highPriorityOpen.map((h) => (
                <li key={h.id}>
                  <Link to={`${base}/${h.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{h.title}</div>
                      <div className="text-xs text-ink-mute">
                        <span className="font-mono">{h.code}</span> · Flat {h.flat} · {ago(h.createdAt)} · {h.technician ?? 'Unassigned'}
                      </div>
                    </div>
                    <PriorityBadge priority={h.priority} />
                    <StatusBadge status={h.status} className="hidden sm:inline-flex" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <CardHeader title="Technician performance" icon={Users} />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line bg-slate-50/70 text-left text-xs text-ink-mute">
                  <th className="px-5 py-2.5 font-medium">Technician</th>
                  <th className="px-2 py-2.5 text-right font-medium">Active</th>
                  <th className="px-2 py-2.5 text-right font-medium">Completed</th>
                  <th className="px-5 py-2.5 text-right font-medium">Avg. time</th>
                </tr>
              </thead>
              <tbody>
                {a.technicianWorkload.map((w) => (
                  <tr key={w.id} className="border-b border-line/70 last:border-0">
                    <td className="px-5 py-2.5">
                      <div className="font-medium">{w.name}</div>
                      <div className="text-xs text-ink-mute">
                        {w.specialization}
                        {isSuper && ` · ${w.society}`}
                      </div>
                    </td>
                    <td className="px-2 text-right">{w.active}</td>
                    <td className="px-2 text-right">{w.completed}</td>
                    <td className="px-5 text-right">{fmtHours(w.avgResolutionHours)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
