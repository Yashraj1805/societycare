import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Building2, MapPin, Plus, Search, Users, HardHat, ClipboardList, Star } from 'lucide-react';
import { Badge, Card, ConfirmDialog, EmptyState, ErrorState, Input, LinkButton, PageHeader, PageLoader, Switch } from '@/components/ui';
import { useSocieties } from '@/lib/hooks';
import { api, errMsg } from '@/lib/api';
import { fmtDate, fmtHours } from '@/lib/utils';
import type { Society } from '@/lib/types';

export function useToggleSociety() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (s: Society) => api<Society>(`/societies/${s.id}`, { method: 'PATCH', body: { active: !s.active } }),
    onSuccess: (s) => {
      qc.invalidateQueries({ queryKey: ['societies'] });
      qc.invalidateQueries({ queryKey: ['society', s.id] });
      qc.invalidateQueries({ queryKey: ['analytics'] });
      qc.invalidateQueries({ queryKey: ['activity'] });
      toast.success(`${s.name} ${s.active ? 'activated' : 'deactivated'}`);
    },
    onError: (e) => toast.error(errMsg(e)),
  });
}

export default function SocietiesPage() {
  const { data, isLoading, error, refetch } = useSocieties();
  const toggle = useToggleSociety();
  const [q, setQ] = useState('');
  const [confirm, setConfirm] = useState<Society | null>(null);
  if (isLoading) return <PageLoader />;
  if (error) return <ErrorState message={(error as Error).message} onRetry={() => refetch()} />;
  const list = (data ?? []).filter((s) => [s.name, s.location, s.code].some((v) => v.toLowerCase().includes(q.toLowerCase())));

  return (
    <div>
      <PageHeader
        title="Society Management"
        subtitle="Every residential society registered on SocietyCare."
        actions={
          <LinkButton to="/admin/societies/new" icon={Plus}>
            Create society
          </LinkButton>
        }
      />
      <div className="relative mb-5 max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search societies…" className="pl-9" />
      </div>
      {list.length === 0 ? (
        <Card>
          <EmptyState icon={Building2} title="No societies found" action={<LinkButton to="/admin/societies/new" icon={Plus}>Create society</LinkButton>} />
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
          {list.map((s) => (
            <Card key={s.id} className="flex flex-col overflow-hidden">
              <div className="flex items-start justify-between gap-3 p-5">
                <Link to={`/admin/societies/${s.id}`} className="flex min-w-0 items-center gap-3">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-navy-800 to-brand-700 font-display text-sm font-bold text-white">{s.code}</span>
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-ink hover:text-brand-700">{s.name}</div>
                    <div className="flex items-center gap-1 text-xs text-ink-mute">
                      <MapPin className="h-3 w-3" /> {s.location}
                    </div>
                  </div>
                </Link>
                <Badge className={s.active ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-slate-100 text-slate-600 ring-slate-200'}>{s.active ? 'Active' : 'Inactive'}</Badge>
              </div>
              <div className="grid grid-cols-4 border-y border-line bg-slate-50/50 text-center">
                {[
                  [Users, s.stats.residents, 'Residents'],
                  [HardHat, s.stats.technicians, 'Technicians'],
                  [ClipboardList, s.stats.open, 'Open'],
                  [Star, s.stats.satisfaction ?? '—', 'Rating'],
                ].map(([Icon, v, l], i) => {
                  const I = Icon as typeof Users;
                  return (
                    <div key={i} className="px-2 py-3">
                      <I className="mx-auto mb-1 h-3.5 w-3.5 text-ink-faint" />
                      <div className="text-sm font-semibold">{v as React.ReactNode}</div>
                      <div className="text-[11px] text-ink-mute">{l as string}</div>
                    </div>
                  );
                })}
              </div>
              <div className="flex flex-1 flex-col justify-between gap-3 p-5 text-[13px]">
                <div className="space-y-1 text-ink-soft">
                  <div>Admin: <b className="font-medium text-ink">{s.stats.admins.map((a) => a.name).join(', ') || '—'}</b></div>
                  <div>{s.buildings.length} buildings · {s.flats.length} flats · avg. resolution {fmtHours(s.stats.avgResolutionHours)}</div>
                  <div className="text-xs text-ink-faint">Onboarded {fmtDate(s.createdAt)}</div>
                </div>
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-xs font-medium text-ink-soft">
                    <Switch checked={s.active} onChange={() => setConfirm(s)} /> {s.active ? 'Active' : 'Inactive'}
                  </label>
                  <LinkButton to={`/admin/societies/${s.id}`} variant="outline" size="sm">
                    View details
                  </LinkButton>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
      <ConfirmDialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={confirm?.active ? `Deactivate ${confirm?.name}?` : `Activate ${confirm?.name}?`}
        description={confirm?.active ? 'All admins, residents and technicians of this society will be signed out and blocked until it is re-activated.' : 'Members of this society will be able to sign in again.'}
        confirmLabel={confirm?.active ? 'Deactivate' : 'Activate'}
        variant={confirm?.active ? 'danger' : 'success'}
        loading={toggle.isPending}
        onConfirm={() => confirm && toggle.mutate(confirm, { onSuccess: () => setConfirm(null) })}
      />
    </div>
  );
}
