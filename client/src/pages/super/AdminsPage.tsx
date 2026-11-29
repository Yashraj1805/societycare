import { useState } from 'react';
import { Search, UserPlus } from 'lucide-react';
import { Button, Card, ErrorState, Input, PageHeader, PageLoader, Select } from '@/components/ui';
import { AddUserDialog, UserTable } from '@/components/users';
import { useSocieties, useUsers } from '@/lib/hooks';

export default function AdminsPage() {
  const [societyId, setSocietyId] = useState('');
  const [q, setQ] = useState('');
  const [add, setAdd] = useState(false);
  const societies = useSocieties();
  const { data, isLoading, error, refetch } = useUsers({ role: 'SOCIETY_ADMIN', societyId: societyId || undefined, q: q || undefined });
  return (
    <div>
      <PageHeader
        title="Society Admin Management"
        subtitle="Accounts that manage complaints, residents and technicians for each society."
        actions={
          <Button icon={UserPlus} onClick={() => setAdd(true)}>
            Add society admin
          </Button>
        }
      />
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search admins…" className="pl-9" />
          </div>
          <Select value={societyId} onChange={(e) => setSocietyId(e.target.value)} className="sm:w-60">
            <option value="">All societies</option>
            {societies.data?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </div>
        {isLoading ? <div className="p-6"><PageLoader /></div> : error ? <div className="p-4"><ErrorState message={(error as Error).message} onRetry={() => refetch()} /></div> : <UserTable users={data ?? []} kind="SOCIETY_ADMIN" showSociety />}
      </Card>
      <AddUserDialog open={add} onClose={() => setAdd(false)} kind="SOCIETY_ADMIN" societies={societies.data} />
    </div>
  );
}
