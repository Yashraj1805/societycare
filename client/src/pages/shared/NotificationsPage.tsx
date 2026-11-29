import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Bell, CheckCheck, Send, UserPlus, ThumbsUp, Hammer, CheckCircle2, BadgeCheck, Lock, RotateCcw, Star, Ban, MessageSquare, PauseCircle, type LucideIcon } from 'lucide-react';
import { Button, Card, EmptyState, ErrorState, PageHeader, Skeleton, Tabs } from '@/components/ui';
import { useNotifications } from '@/lib/hooks';
import { useUser } from '@/lib/auth';
import { api, errMsg } from '@/lib/api';
import { ROLE_META } from '@/lib/constants';
import { ago, cn, fmtDateTime } from '@/lib/utils';

const ICONS: Record<string, [LucideIcon, string]> = {
  NEW_COMPLAINT: [Send, 'bg-slate-100 text-slate-600'],
  UNDER_REVIEW: [Send, 'bg-indigo-50 text-indigo-600'],
  ASSIGNED: [UserPlus, 'bg-blue-50 text-blue-600'],
  UNASSIGNED: [UserPlus, 'bg-slate-100 text-slate-600'],
  ACCEPTED: [ThumbsUp, 'bg-cyan-50 text-cyan-600'],
  DECLINED: [Ban, 'bg-rose-50 text-rose-600'],
  IN_PROGRESS: [Hammer, 'bg-amber-50 text-amber-600'],
  ON_HOLD: [PauseCircle, 'bg-orange-50 text-orange-600'],
  PROGRESS: [MessageSquare, 'bg-slate-100 text-slate-600'],
  RESOLVED: [CheckCircle2, 'bg-teal-50 text-teal-600'],
  VERIFIED: [BadgeCheck, 'bg-emerald-50 text-emerald-600'],
  CLOSED: [Lock, 'bg-green-50 text-green-700'],
  REOPENED: [RotateCcw, 'bg-orange-50 text-orange-600'],
  REWORK: [RotateCcw, 'bg-orange-50 text-orange-600'],
  FEEDBACK: [Star, 'bg-amber-50 text-amber-600'],
  REJECTED: [Ban, 'bg-rose-50 text-rose-600'],
};

export default function NotificationsPage() {
  const user = useUser();
  const nav = useNavigate();
  const qc = useQueryClient();
  const [tab, setTab] = useState<'all' | 'unread'>('all');
  const { data, isLoading, error, refetch } = useNotifications();
  const readAll = useMutation({
    mutationFn: () => api('/notifications/read-all', { method: 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications'] });
      toast.success('All notifications marked as read');
    },
    onError: (e) => toast.error(errMsg(e)),
  });
  const base = ROLE_META[user.role].base;
  const items = (data?.items ?? []).filter((n) => tab === 'all' || !n.read);

  const open = async (id: string, read: boolean, complaintId?: string) => {
    if (!read) {
      await api(`/notifications/${id}/read`, { method: 'POST' }).catch(() => undefined);
      qc.invalidateQueries({ queryKey: ['notifications'] });
    }
    if (complaintId) nav(`${base}/${user.role === 'TECHNICIAN' ? 'jobs' : 'complaints'}/${complaintId}`);
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Notifications"
        subtitle="Updates on complaints and jobs that involve you."
        actions={
          <Button variant="outline" icon={CheckCheck} disabled={!data?.unread} loading={readAll.isPending} onClick={() => readAll.mutate()}>
            Mark all as read
          </Button>
        }
      />
      <Card className="overflow-hidden">
        <div className="border-b border-line p-4">
          <Tabs
            tabs={[
              { value: 'all', label: 'All', count: data?.items.length ?? 0 },
              { value: 'unread', label: 'Unread', count: data?.unread ?? 0 },
            ]}
            value={tab}
            onChange={setTab}
          />
        </div>
        {isLoading ? (
          <div className="space-y-2 p-4">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-16" />)}</div>
        ) : error ? (
          <div className="p-4"><ErrorState message={(error as Error).message} onRetry={() => refetch()} /></div>
        ) : items.length === 0 ? (
          <EmptyState icon={Bell} title={tab === 'unread' ? 'No unread notifications' : 'No notifications yet'} description="You'll be notified about assignments, status changes and feedback." />
        ) : (
          <ul className="divide-y divide-line">
            {items.map((n) => {
              const [Icon, tint] = ICONS[n.type] ?? [Bell, 'bg-slate-100 text-slate-600'];
              return (
                <li key={n.id}>
                  <button onClick={() => open(n.id, n.read, n.complaintId)} className={cn('flex w-full gap-3.5 px-5 py-4 text-left transition hover:bg-slate-50', !n.read && 'bg-brand-50/35')}>
                    <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-xl', tint)}>
                      <Icon className="h-[18px] w-[18px]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-3">
                        <span className={cn('text-sm', n.read ? 'font-medium text-ink-soft' : 'font-semibold text-ink')}>{n.title}</span>
                        <span className="shrink-0 text-xs text-ink-faint" title={fmtDateTime(n.createdAt)}>{ago(n.createdAt)}</span>
                      </span>
                      <span className="mt-0.5 block text-[13px] text-ink-mute">{n.message}</span>
                    </span>
                    {!n.read && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-brand-600" aria-label="Unread" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
