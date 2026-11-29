import { useState } from 'react';
import { Link } from 'react-router-dom';
import { UserPlus, CheckCircle2, Hourglass, Wrench, Repeat } from 'lucide-react';
import { Avatar, Button, Card, CardHeader, CategoryIcon, EmptyState, ErrorState, PageHeader, PageLoader, PriorityBadge, StatusBadge, Tabs } from '@/components/ui';
import { AssignDialog } from '@/pages/shared/complaintActions';
import { useComplaints, useUsers } from '@/lib/hooks';
import { ago, cn } from '@/lib/utils';
import type { Complaint } from '@/lib/types';

const PRIORITY_RANK = { EMERGENCY: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };

export default function AssignmentsPage() {
  const [tab, setTab] = useState<'queue' | 'pending' | 'active'>('queue');
  const [target, setTarget] = useState<Complaint | null>(null);
  const queue = useComplaints({ assigned: 'false' });
  const pending = useComplaints({ status: 'ASSIGNED' });
  const active = useComplaints({ status: 'ACCEPTED,IN_PROGRESS,ON_HOLD' });
  const techs = useUsers({ role: 'TECHNICIAN' });

  const current = tab === 'queue' ? queue : tab === 'pending' ? pending : active;
  if (current.isLoading) return <PageLoader />;
  if (current.error) return <ErrorState message={(current.error as Error).message} onRetry={() => current.refetch()} />;
  const items = [...(current.data ?? [])].sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || a.createdAt.localeCompare(b.createdAt));

  return (
    <div>
      <PageHeader title="Assignment Interface" subtitle="Dispatch complaints to the right technician, prioritised by urgency." />
      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <Card className="overflow-hidden">
          <div className="border-b border-line p-4">
            <Tabs
              value={tab}
              onChange={setTab}
              tabs={[
                { value: 'queue', label: 'Needs technician', count: queue.data?.length },
                { value: 'pending', label: 'Awaiting acceptance', count: pending.data?.length },
                { value: 'active', label: 'In progress', count: active.data?.length },
              ]}
            />
          </div>
          {items.length === 0 ? (
            <EmptyState icon={CheckCircle2} title={tab === 'queue' ? 'No complaints waiting for assignment' : 'Nothing here'} description="New complaints will appear here in real time." />
          ) : (
            <ul className="divide-y divide-line">
              {items.map((c) => (
                <li key={c.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
                  <Link to={`/society/complaints/${c.id}`} className="flex min-w-0 flex-1 gap-3">
                    <CategoryIcon category={c.category} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-medium text-ink hover:text-brand-700">{c.title}</span>
                        <PriorityBadge priority={c.priority} />
                        {c.assignmentStatus === 'REJECTED' && <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700 ring-1 ring-rose-200">Declined by technician</span>}
                      </div>
                      <div className="mt-0.5 text-xs text-ink-mute">
                        <span className="font-mono">{c.code}</span> · {c.category} · Flat {c.flat} · {c.resident?.name} · {ago(c.createdAt)}
                      </div>
                      {c.technician && (
                        <div className="mt-1 flex items-center gap-1.5 text-xs text-ink-soft">
                          <Avatar name={c.technician.name} size="sm" className="h-5 w-5 text-[9px]" /> {c.technician.name} · <StatusBadge status={c.status} />
                        </div>
                      )}
                    </div>
                  </Link>
                  <Button size="sm" variant={c.technician ? 'outline' : 'primary'} icon={c.technician ? Repeat : UserPlus} onClick={() => setTarget(c)}>
                    {c.technician ? 'Reassign' : 'Assign'}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="h-fit">
          <CardHeader title="Technician availability" subtitle="Active jobs right now" icon={Wrench} />
          <ul className="divide-y divide-line">
            {(techs.data ?? []).map((t) => {
              const load = t.workload ?? 0;
              return (
                <li key={t.id} className={cn('flex items-center gap-3 px-5 py-3', !t.active && 'opacity-50')}>
                  <Avatar name={t.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{t.name}</div>
                    <div className="text-xs text-ink-mute">{t.specialization}</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {load === 0 ? <span className="h-2 w-2 rounded-full bg-emerald-500" /> : load >= 3 ? <span className="h-2 w-2 rounded-full bg-orange-500" /> : <Hourglass className="h-3 w-3 text-amber-500" />}
                    <span className="text-sm font-semibold">{load}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>
      {target && <AssignDialog c={target} open={!!target} onClose={() => setTarget(null)} />}
    </div>
  );
}
