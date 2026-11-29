import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { ArrowLeft, Building2, MapPin, Users, HardHat, ClipboardList, Star, Timer, UserPlus, Power } from 'lucide-react';
import { Badge, Button, Card, CardHeader, ConfirmDialog, EmptyState, ErrorState, LinkButton, PageHeader, PageLoader, StatCard, Tabs } from '@/components/ui';
import { ComplaintTable } from '@/components/complaint';
import { StatusDonut, TrendChart } from '@/components/charts';
import { AddUserDialog, UserTable } from '@/components/users';
import { useAnalytics, useComplaints, useSociety, useUsers } from '@/lib/hooks';
import { fmtDate, fmtHours } from '@/lib/utils';
import { useToggleSociety } from './SocietiesPage';
import type { Role } from '@/lib/types';

export default function SocietyDetailPage() {
  const { id } = useParams();
  const { data: s, isLoading, error, refetch } = useSociety(id);
  const analytics = useAnalytics(id);
  const users = useUsers({ societyId: id });
  const complaints = useComplaints({ societyId: id });
  const toggle = useToggleSociety();
  const [tab, setTab] = useState<'overview' | 'complaints' | 'SOCIETY_ADMIN' | 'RESIDENT' | 'TECHNICIAN'>('overview');
  const [add, setAdd] = useState<Role | null>(null);
  const [confirm, setConfirm] = useState(false);

  if (isLoading) return <PageLoader />;
  if (error || !s) return <ErrorState message={(error as Error)?.message ?? 'Not found'} onRetry={() => refetch()} />;
  const members = users.data ?? [];
  const byRole = (r: Role) => members.filter((u) => u.role === r);

  return (
    <div>
      <LinkButton to="/admin/societies" variant="ghost" size="sm" icon={ArrowLeft} className="-ml-3 mb-3">
        Societies
      </LinkButton>
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            {s.name}
            <Badge className={s.active ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-slate-100 text-slate-600 ring-slate-200'}>{s.active ? 'Active' : 'Inactive'}</Badge>
          </span>
        }
        subtitle={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {s.address || s.location}</span>
            <span className="font-mono text-xs">Code {s.code}</span>
            <span>Onboarded {fmtDate(s.createdAt)}</span>
          </span>
        }
        actions={
          <Button variant={s.active ? 'outline' : 'success'} icon={Power} onClick={() => setConfirm(true)}>
            {s.active ? 'Deactivate' : 'Activate'}
          </Button>
        }
      />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
        <StatCard label="Residents" value={s.stats.residents} icon={Users} tone="cyan" />
        <StatCard label="Technicians" value={s.stats.technicians} icon={HardHat} tone="violet" />
        <StatCard label="Open complaints" value={s.stats.open} icon={ClipboardList} tone="amber" hint={`${s.stats.complaints} total`} />
        <StatCard label="Avg. resolution" value={fmtHours(s.stats.avgResolutionHours)} icon={Timer} />
        <StatCard label="Satisfaction" value={s.stats.satisfaction ? `${s.stats.satisfaction}/5` : '—'} icon={Star} tone="green" />
      </div>

      <Tabs
        className="mt-6 w-fit max-w-full"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'overview', label: 'Overview' },
          { value: 'complaints', label: 'Complaints', count: complaints.data?.length },
          { value: 'SOCIETY_ADMIN', label: 'Admins', count: byRole('SOCIETY_ADMIN').length },
          { value: 'RESIDENT', label: 'Residents', count: byRole('RESIDENT').length },
          { value: 'TECHNICIAN', label: 'Technicians', count: byRole('TECHNICIAN').length },
        ]}
      />

      <div className="mt-4">
        {tab === 'overview' && (
          <div className="grid gap-6 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <CardHeader title="Complaint trend" icon={ClipboardList} />
              <div className="p-4">{analytics.data && <TrendChart data={analytics.data.monthly} />}</div>
            </Card>
            <Card>
              <CardHeader title="Status breakdown" />
              <div className="p-5">{analytics.data && <StatusDonut data={analytics.data.byStatus} height={200} />}</div>
            </Card>
            <Card className="xl:col-span-3">
              <CardHeader title="Buildings & flats" icon={Building2} />
              <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
                {s.buildings.map((b) => {
                  const prefix = b.replace('Tower ', '');
                  const flats = s.flats.filter((f) => f.startsWith(`${prefix}-`));
                  return (
                    <div key={b} className="rounded-xl border border-line p-4">
                      <div className="font-semibold">{b}</div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {flats.length ? flats.map((f) => <span key={f} className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs">{f}</span>) : <span className="text-xs text-ink-mute">No flats listed</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>
        )}
        {tab === 'complaints' && (
          <Card className="overflow-hidden">
            {complaints.data?.length ? <ComplaintTable items={complaints.data} base="/admin/complaints" /> : <EmptyState title="No complaints yet" />}
          </Card>
        )}
        {(tab === 'SOCIETY_ADMIN' || tab === 'RESIDENT' || tab === 'TECHNICIAN') && (
          <Card className="overflow-hidden">
            <CardHeader
              title={tab === 'SOCIETY_ADMIN' ? 'Society admins' : tab === 'RESIDENT' ? 'Residents' : 'Technicians'}
              action={tab === 'SOCIETY_ADMIN' && <Button size="sm" icon={UserPlus} onClick={() => setAdd('SOCIETY_ADMIN')}>Add admin</Button>}
            />
            <UserTable users={byRole(tab)} kind={tab} />
          </Card>
        )}
      </div>

      <AddUserDialog open={!!add} onClose={() => setAdd(null)} kind={add ?? 'SOCIETY_ADMIN'} society={s} />
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title={s.active ? `Deactivate ${s.name}?` : `Activate ${s.name}?`}
        description={s.active ? 'All members of this society will be signed out and blocked until it is re-activated.' : 'Members will be able to sign in again.'}
        confirmLabel={s.active ? 'Deactivate' : 'Activate'}
        variant={s.active ? 'danger' : 'success'}
        loading={toggle.isPending}
        onConfirm={() => toggle.mutate(s, { onSuccess: () => setConfirm(false) })}
      />
    </div>
  );
}
