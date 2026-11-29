import { useEffect, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Settings2, Timer } from 'lucide-react';
import { Button, Card, CardHeader, ErrorState, Field, Input, PageHeader, PageLoader } from '@/components/ui';
import { AccountForms } from '@/pages/shared/ProfilePage';
import { useSettings } from '@/lib/hooks';
import { api, errMsg } from '@/lib/api';
import { PRIORITIES, PRIORITY_META } from '@/lib/constants';
import type { Settings } from '@/lib/types';

export default function SettingsPage() {
  const qc = useQueryClient();
  const { data, isLoading, error, refetch } = useSettings();
  const [f, setF] = useState<Settings | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (data) setF(data);
  }, [data]);

  if (isLoading || (!f && !error)) return <PageLoader />;
  if (error || !f) return <ErrorState message={(error as Error)?.message ?? ''} onRetry={() => refetch()} />;

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const next = await api<Settings>('/settings', { method: 'PUT', body: f });
      qc.setQueryData(['settings'], next);
      toast.success('Platform settings saved');
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Settings" subtitle="Platform-wide configuration and your account." />
      <form onSubmit={save} className="space-y-6">
        <Card>
          <CardHeader title="Platform" icon={Settings2} />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label="Platform name">
              <Input value={f.platformName} onChange={(e) => setF({ ...f, platformName: e.target.value })} />
            </Field>
            <Field label="Support email">
              <Input type="email" value={f.supportEmail} onChange={(e) => setF({ ...f, supportEmail: e.target.value })} />
            </Field>
            <Field label="Reopen window (days)" hint="How long residents can reopen a resolved complaint.">
              <Input type="number" min={1} max={60} value={f.reopenWindowDays} onChange={(e) => setF({ ...f, reopenWindowDays: Number(e.target.value) })} />
            </Field>
            <Field label="Max photos per complaint" hint="1–6">
              <Input type="number" min={1} max={6} value={f.maxImagesPerComplaint} onChange={(e) => setF({ ...f, maxImagesPerComplaint: Number(e.target.value) })} />
            </Field>
          </div>
        </Card>
        <Card>
          <CardHeader title="Resolution SLA targets" subtitle="Hours to resolve, by priority. Used for SLA indicators and breach analytics." icon={Timer} />
          <div className="grid gap-4 p-5 sm:grid-cols-4">
            {PRIORITIES.map((p) => (
              <Field key={p} label={PRIORITY_META[p].label}>
                <Input type="number" min={1} value={f.slaHours[p]} onChange={(e) => setF({ ...f, slaHours: { ...f.slaHours, [p]: Number(e.target.value) } })} />
              </Field>
            ))}
          </div>
        </Card>
        <div className="flex justify-end">
          <Button type="submit" loading={saving}>
            Save settings
          </Button>
        </div>
      </form>
      <h2 className="mb-4 mt-10 font-display text-lg font-bold">Your account</h2>
      <AccountForms />
    </div>
  );
}
