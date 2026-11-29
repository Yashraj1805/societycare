import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { KeyRound, Save, Building2, Home, Mail, Phone, ShieldCheck, HardHat, CalendarDays } from 'lucide-react';
import { Avatar, Button, Card, CardHeader, Field, Input, PageHeader } from '@/components/ui';
import { InfoRow } from '@/components/complaint';
import { useAuth, useUser } from '@/lib/auth';
import { api, errMsg } from '@/lib/api';
import { ROLE_META } from '@/lib/constants';
import { fmtDate } from '@/lib/utils';

export function AccountForms() {
  const user = useUser();
  const { refresh } = useAuth();
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone);
  const [saving, setSaving] = useState(false);
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [pwErr, setPwErr] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return toast.error('Name must be at least 2 characters');
    if (!/^[0-9+\-\s]{8,16}$/.test(phone.trim())) return toast.error('Enter a valid phone number');
    setSaving(true);
    try {
      await api('/auth/profile', { method: 'PUT', body: { name: name.trim(), phone: phone.trim() } });
      await refresh();
      toast.success('Profile updated');
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const changePw = async (e: FormEvent) => {
    e.preventDefault();
    setPwErr('');
    if (pw.next.length < 8) return setPwErr('New password must be at least 8 characters');
    if (pw.next !== pw.confirm) return setPwErr('Passwords do not match');
    setPwSaving(true);
    try {
      await api('/auth/password', { method: 'PUT', body: { currentPassword: pw.current, newPassword: pw.next } });
      setPw({ current: '', next: '', confirm: '' });
      toast.success('Password changed');
    } catch (err) {
      setPwErr(errMsg(err));
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Personal details" icon={Save} />
        <form onSubmit={saveProfile} className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Full name">
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Phone">
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
          </Field>
          <Field label="Email" hint="Contact your admin to change your login email." className="sm:col-span-2">
            <Input value={user.email} disabled />
          </Field>
          <div className="sm:col-span-2">
            <Button type="submit" loading={saving} disabled={name === user.name && phone === user.phone}>
              Save changes
            </Button>
          </div>
        </form>
      </Card>
      <Card>
        <CardHeader title="Change password" icon={KeyRound} />
        <form onSubmit={changePw} className="grid gap-4 p-5 sm:grid-cols-3">
          {pwErr && <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 sm:col-span-3">{pwErr}</div>}
          <Field label="Current password">
            <Input type="password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} autoComplete="current-password" />
          </Field>
          <Field label="New password">
            <Input type="password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} autoComplete="new-password" />
          </Field>
          <Field label="Confirm new password">
            <Input type="password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} autoComplete="new-password" />
          </Field>
          <div className="sm:col-span-3">
            <Button type="submit" variant="outline" loading={pwSaving} disabled={!pw.current || !pw.next}>
              Update password
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

export default function ProfilePage() {
  const user = useUser();
  const { session } = useAuth();
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="My profile" subtitle="Your account, society and flat details." />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="h-fit overflow-hidden">
          <div className="h-20 bg-gradient-to-r from-navy-900 to-brand-700" />
          <div className="-mt-8 px-5 pb-5">
            <Avatar name={user.name} size="lg" className="h-16 w-16 text-lg ring-4 ring-white" />
            <div className="mt-3 text-lg font-semibold">{user.name}</div>
            <div className="text-sm text-ink-mute">{ROLE_META[user.role].label}</div>
            <div className="mt-4 divide-y divide-line">
              {session?.society && <InfoRow label="Society"><span className="inline-flex items-center gap-1.5"><Building2 className="h-3.5 w-3.5 text-ink-faint" />{session.society.name}</span></InfoRow>}
              {session?.society && <InfoRow label="Location">{session.society.location}</InfoRow>}
              {user.flat && <InfoRow label="Flat"><span className="inline-flex items-center gap-1.5"><Home className="h-3.5 w-3.5 text-ink-faint" />{user.building} · {user.flat}</span></InfoRow>}
              {user.specialization && <InfoRow label="Specialization"><span className="inline-flex items-center gap-1.5"><HardHat className="h-3.5 w-3.5 text-ink-faint" />{user.specialization}</span></InfoRow>}
              <InfoRow label="Email"><span className="inline-flex items-center gap-1.5 break-all"><Mail className="h-3.5 w-3.5 shrink-0 text-ink-faint" />{user.email}</span></InfoRow>
              <InfoRow label="Phone"><span className="inline-flex items-center gap-1.5"><Phone className="h-3.5 w-3.5 text-ink-faint" />{user.phone}</span></InfoRow>
              <InfoRow label="Member since"><span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5 text-ink-faint" />{fmtDate(user.createdAt)}</span></InfoRow>
              <InfoRow label="Account"><span className="inline-flex items-center gap-1.5 text-emerald-600"><ShieldCheck className="h-3.5 w-3.5" />Active</span></InfoRow>
            </div>
          </div>
        </Card>
        <div className="lg:col-span-2">
          <AccountForms />
        </div>
      </div>
    </div>
  );
}
