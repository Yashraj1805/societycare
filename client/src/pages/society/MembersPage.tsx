import { useState } from 'react';
import { Search, UserPlus } from 'lucide-react';
import { Button, Card, ErrorState, Input, PageHeader, PageLoader, Select } from '@/components/ui';
import { AddUserDialog, UserTable } from '@/components/users';
import { useSociety, useUsers } from '@/lib/hooks';
import { useUser } from '@/lib/auth';
import { SPECIALIZATIONS } from '@/lib/constants';

export default function MembersPage({ kind }: { kind: 'RESIDENT' | 'TECHNICIAN' }) {
  const user = useUser();
  const society = useSociety(user.societyId);
  const [q, setQ] = useState('');
  const [spec, setSpec] = useState('');
  const [add, setAdd] = useState(false);
  const { data, isLoading, error, refetch } = useUsers({ role: kind, q: q || undefined });
  const list = (data ?? []).filter((u) => !spec || u.specialization === spec);
  const isTech = kind === 'TECHNICIAN';

  return (
    <div>
      <PageHeader
        title={isTech ? 'Technician Management' : 'Resident Management'}
        subtitle={isTech ? 'Your maintenance team, their specialisation and current workload.' : 'Residents registered in your society.'}
        actions={
          <Button icon={UserPlus} onClick={() => setAdd(true)} disabled={!society.data}>
            Add {isTech ? 'technician' : 'resident'}
          </Button>
        }
      />
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={isTech ? 'Search name, phone…' : 'Search name, flat, phone…'} className="pl-9" />
          </div>
          {isTech && (
            <Select value={spec} onChange={(e) => setSpec(e.target.value)} className="sm:w-56">
              <option value="">All specialisations</option>
              {SPECIALIZATIONS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
          )}
          <div className="text-sm text-ink-mute sm:ml-auto sm:self-center">{list.length} {isTech ? 'technicians' : 'residents'}</div>
        </div>
        {isLoading ? <div className="p-6"><PageLoader /></div> : error ? <div className="p-4"><ErrorState message={(error as Error).message} onRetry={() => refetch()} /></div> : <UserTable users={list} kind={kind} />}
      </Card>
      {society.data && <AddUserDialog open={add} onClose={() => setAdd(false)} kind={kind} society={society.data} />}
    </div>
  );
}
