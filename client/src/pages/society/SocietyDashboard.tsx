import { Link } from 'react-router-dom';
import { ClipboardList, Inbox, UserPlus, Wrench, CheckCircle2, Timer, AlertTriangle, BadgeCheck, TrendingUp, PieChart, Activity, ArrowRight } from 'lucide-react';
import { Card, CardHeader, EmptyState, ErrorState, LinkButton, PageHeader, PageLoader, StatCard } from '@/components/ui';
import { ComplaintRowCard } from '@/components/complaint';
import { StatusDonut, TrendChart, WorkloadChart } from '@/components/charts';
import { useAnalytics, useComplaints } from '@/lib/hooks';
import { useAuth, useUser } from '@/lib/auth';
import { fmtHours } from '@/lib/utils';
import { ActivityFeed } from '@/pages/super/SuperDashboard';

export default function SocietyDashboard() {
  const user = useUser();
  const { session } = useAuth();
  const { data: a, isLoading, error, refetch } = useAnalytics();
  const unassigned = useComplaints({ assigned: 'false' });
  const toVerify = useComplaints({ status: 'RESOLVED' });
  if (isLoading) return <PageLoader />;
  if (error || !a) return <ErrorState message={(error as Error)?.message ?? ''} onRetry={() => refetch()} />;
  const t = a.totals;

  return (
    <div>
      <PageHeader
        eyebrow={session?.society?.name}
        title={`Welcome back, ${user.name.split(' ')[0]}`}
        subtitle={t.pendingAssignment ? `${t.pendingAssignment} complaint${t.pendingAssignment > 1 ? 's' : ''} need a technician and ${t.awaitingVerification} await verification.` : 'Everything is assigned. Nice work!'}
        actions={
          <LinkButton to="/society/assignments" icon={Wrench}>
            Assignment queue
          </LinkButton>
        }
      />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-6">
        <StatCard label="Total Complaints" value={t.complaints} icon={ClipboardList} tone="slate" to="/society/complaints" />
        <StatCard label="New Requests" value={t.newRequests} icon={Inbox} to="/society/complaints?status=SUBMITTED" hint="Not yet reviewed" />
        <StatCard label="Pending Assignments" value={t.pendingAssignment} icon={UserPlus} tone="rose" to="/society/assignments" />
        <StatCard label="In Progress" value={t.inProgress} icon={Wrench} tone="amber" to="/society/complaints?tab=open" />
        <StatCard label="Resolved" value={t.resolved} icon={CheckCircle2} tone="green" to="/society/complaints?tab=done" />
        <StatCard label="Avg. Resolution Time" value={fmtHours(t.avgResolutionHours)} icon={Timer} tone="violet" hint={`${t.slaBreaches} SLA breaches`} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Needs assignment" subtitle="New or declined complaints without a technician" icon={AlertTriangle} action={<Link to="/society/assignments" className="text-xs font-medium text-brand-600 hover:underline">View all →</Link>} />
          {unassigned.data?.length ? (
            <div className="divide-y divide-line">
              {unassigned.data.slice(0, 5).map((c) => (
                <ComplaintRowCard key={c.id} c={c} to={`/society/complaints/${c.id}`} />
              ))}
            </div>
          ) : (
            <EmptyState icon={CheckCircle2} title="All caught up" description="Every complaint has a technician." />
          )}
        </Card>
        <Card>
          <CardHeader title="Awaiting verification" subtitle="Technician marked resolved — confirm the work" icon={BadgeCheck} action={<Link to="/society/complaints?status=RESOLVED" className="text-xs font-medium text-brand-600 hover:underline">View all →</Link>} />
          {toVerify.data?.length ? (
            <div className="divide-y divide-line">
              {toVerify.data.slice(0, 5).map((c) => (
                <ComplaintRowCard key={c.id} c={c} to={`/society/complaints/${c.id}`} />
              ))}
            </div>
          ) : (
            <EmptyState icon={BadgeCheck} title="Nothing to verify" />
          )}
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Complaint trend" icon={TrendingUp} action={<Link to="/society/reports" className="flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline">Reports <ArrowRight className="h-3 w-3" /></Link>} />
          <div className="p-4">
            <TrendChart data={a.monthly} />
          </div>
        </Card>
        <Card>
          <CardHeader title="By status" icon={PieChart} />
          <div className="p-5">
            <StatusDonut data={a.byStatus} height={200} />
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Technician workload" icon={Wrench} action={<Link to="/society/technicians" className="text-xs font-medium text-brand-600 hover:underline">Manage →</Link>} />
          <div className="p-4">
            <WorkloadChart data={a.technicianWorkload} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Recent activity" icon={Activity} />
          <ActivityFeed limit={7} />
        </Card>
      </div>
    </div>
  );
}
