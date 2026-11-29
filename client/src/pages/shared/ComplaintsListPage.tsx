import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Search, SlidersHorizontal, X, ClipboardList, Download } from 'lucide-react';
import { Card, EmptyState, ErrorState, Input, LinkButton, PageHeader, Select, Skeleton, Tabs, Button } from '@/components/ui';
import { ComplaintTable } from '@/components/complaint';
import { useComplaints, useSocieties } from '@/lib/hooks';
import { useUser } from '@/lib/auth';
import { ACTIVE_JOB, CATEGORIES, DONE, OPEN_STATUSES, PRIORITIES, PRIORITY_META, STATUSES, STATUS_META } from '@/lib/constants';
import type { Complaint, Status } from '@/lib/types';

type TabKey = 'all' | 'open' | 'active' | 'done' | 'rejected';
const TAB_STATUSES: Record<TabKey, Status[] | null> = {
  all: null,
  open: OPEN_STATUSES,
  active: ACTIVE_JOB,
  done: DONE,
  rejected: ['REJECTED'],
};

function exportCsv(items: Complaint[]) {
  const head = ['Complaint ID', 'Title', 'Society', 'Flat', 'Resident', 'Category', 'Priority', 'Status', 'Technician', 'Raised', 'Resolved', 'Rating'];
  const rows = items.map((c) => [c.code, c.title, c.society?.name, c.flat, c.resident?.name, c.category, c.priority, c.status, c.technician?.name ?? '', c.createdAt, c.resolvedAt ?? '', c.feedback?.rating ?? '']);
  const csv = [head, ...rows].map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `societycare-complaints-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ComplaintsListPage({ history }: { history?: boolean }) {
  const user = useUser();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [category, setCategory] = useState(params.get('category') ?? '');
  const [priority, setPriority] = useState(params.get('priority') ?? '');
  const [status, setStatus] = useState(params.get('status') ?? '');
  const [societyId, setSocietyId] = useState(params.get('societyId') ?? '');
  const [tab, setTab] = useState<TabKey>(history ? 'done' : ((params.get('tab') as TabKey) || 'all'));
  const [showFilters, setShowFilters] = useState(!!(category || priority || status || societyId));

  useEffect(() => setQ(params.get('q') ?? ''), [params]);

  const isTech = user.role === 'TECHNICIAN';
  const isSuper = user.role === 'SUPER_ADMIN';
  const base = isTech ? '/tech/jobs' : `/${user.role === 'SUPER_ADMIN' ? 'admin' : user.role === 'SOCIETY_ADMIN' ? 'society' : 'resident'}/complaints`;
  const societies = useSocieties();

  const { data, isLoading, error, refetch } = useComplaints({ q: q.trim() || undefined, category: category || undefined, priority: priority || undefined, status: status || undefined, societyId: societyId || undefined });

  const counts = useMemo(() => {
    const list = data ?? [];
    const c = (k: TabKey) => (TAB_STATUSES[k] ? list.filter((x) => TAB_STATUSES[k]!.includes(x.status)).length : list.length);
    return { all: c('all'), open: c('open'), active: c('active'), done: c('done'), rejected: c('rejected') };
  }, [data]);

  const items = useMemo(() => {
    const list = data ?? [];
    const set = TAB_STATUSES[tab];
    return set ? list.filter((x) => set.includes(x.status)) : list;
  }, [data, tab]);

  const clear = () => {
    setCategory('');
    setPriority('');
    setStatus('');
    setSocietyId('');
    setQ('');
    setParams({});
  };
  const activeFilters = [category, priority, status, societyId, q].filter(Boolean).length;

  const title = history ? 'Job History' : isTech ? 'Assigned Jobs' : user.role === 'RESIDENT' ? 'My Complaints' : isSuper ? 'All Complaints' : 'Complaint Management';
  const subtitle = history
    ? 'Jobs you have completed, with verification status and ratings.'
    : isTech
      ? 'Every job assigned to you. Open one to accept, update progress or upload evidence.'
      : user.role === 'RESIDENT'
        ? 'Track every complaint you have raised.'
        : isSuper
          ? 'Monitor complaints across every society on the platform.'
          : 'Review, prioritise and dispatch complaints for your society.';

  const tabs = history
    ? [{ value: 'done' as TabKey, label: 'Completed', count: counts.done }]
    : isTech
      ? [
          { value: 'active' as TabKey, label: 'Active', count: counts.active },
          { value: 'done' as TabKey, label: 'Completed', count: counts.done },
          { value: 'all' as TabKey, label: 'All', count: counts.all },
        ]
      : [
          { value: 'all' as TabKey, label: 'All', count: counts.all },
          { value: 'open' as TabKey, label: 'Open', count: counts.open },
          { value: 'done' as TabKey, label: 'Resolved', count: counts.done },
          { value: 'rejected' as TabKey, label: 'Rejected', count: counts.rejected },
        ];

  useEffect(() => {
    if (isTech && !history && tab === 'all' && !params.get('tab')) setTab('active');
  }, [isTech, history]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div>
      <PageHeader
        title={title}
        subtitle={subtitle}
        actions={
          <>
            {!isTech && user.role !== 'RESIDENT' && (
              <Button variant="outline" icon={Download} onClick={() => exportCsv(items)} disabled={!items.length}>
                Export CSV
              </Button>
            )}
            {user.role === 'RESIDENT' && (
              <LinkButton to="/resident/new" icon={Plus}>
                Raise complaint
              </LinkButton>
            )}
          </>
        }
      />

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-center">
          <Tabs tabs={tabs} value={tab} onChange={setTab} />
          <div className="flex flex-1 items-center gap-2 lg:justify-end">
            <div className="relative flex-1 lg:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by ID, title, flat, name…" className="pl-9" />
            </div>
            <Button variant={showFilters ? 'secondary' : 'outline'} icon={SlidersHorizontal} onClick={() => setShowFilters((s) => !s)}>
              <span className="hidden sm:inline">Filters</span>
              {activeFilters > 0 && <span className="rounded-full bg-brand-600 px-1.5 text-[11px] text-white">{activeFilters}</span>}
            </Button>
          </div>
        </div>
        {showFilters && (
          <div className="grid gap-3 border-b border-line bg-slate-50/50 p-4 sm:grid-cols-2 lg:grid-cols-5">
            {isSuper && (
              <Select value={societyId} onChange={(e) => setSocietyId(e.target.value)}>
                <option value="">All societies</option>
                {societies.data?.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            )}
            <Select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">All categories</option>
              {Object.keys(CATEGORIES).map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
            <Select value={priority} onChange={(e) => setPriority(e.target.value)}>
              <option value="">All priorities</option>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_META[p].label}
                </option>
              ))}
            </Select>
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_META[s].label}
                </option>
              ))}
            </Select>
            <Button variant="ghost" icon={X} onClick={clear} disabled={!activeFilters}>
              Clear filters
            </Button>
          </div>
        )}

        {isLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-14" />
            ))}
          </div>
        ) : error ? (
          <div className="p-4">
            <ErrorState message={(error as Error).message} onRetry={() => refetch()} />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title={activeFilters ? 'No complaints match your filters' : history ? 'No completed jobs yet' : 'Nothing here yet'}
            description={activeFilters ? 'Try a different search term or clear the filters.' : user.role === 'RESIDENT' ? 'When you raise a complaint it will appear here with live status.' : 'New items will show up here automatically.'}
            action={
              activeFilters ? (
                <Button variant="outline" onClick={clear}>
                  Clear filters
                </Button>
              ) : user.role === 'RESIDENT' ? (
                <LinkButton to="/resident/new" icon={Plus}>
                  Raise complaint
                </LinkButton>
              ) : undefined
            }
          />
        ) : (
          <>
            <ComplaintTable items={items} base={base} showSociety={isSuper} showResident={user.role !== 'RESIDENT'} showTech={!isTech} />
            <div className="border-t border-line px-5 py-3 text-xs text-ink-mute">
              Showing {items.length} of {data?.length ?? 0} {isTech ? 'jobs' : 'complaints'}
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
