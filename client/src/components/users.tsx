import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { UserPlus } from 'lucide-react';
import { Avatar, Badge, Button, ConfirmDialog, Dialog, EmptyState, Field, Input, Select, Stars, Switch } from '@/components/ui';
import { api, errMsg } from '@/lib/api';
import { SPECIALIZATIONS } from '@/lib/constants';
import { cn, fmtDate } from '@/lib/utils';
import type { Role, Society, User } from '@/lib/types';

export function useToggleUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (u: User) => api<User>(`/users/${u.id}`, { method: 'PATCH', body: { active: !u.active } }),
    onSuccess: (u) => {
      qc.invalidateQueries({ queryKey: ['users'] });
      qc.invalidateQueries({ queryKey: ['societies'] });
      qc.invalidateQueries({ queryKey: ['society'] });
      toast.success(`${u.name} ${u.active ? 'activated' : 'deactivated'}`);
    },
    onError: (e) => toast.error(errMsg(e)),
  });
}

export function UserTable({ users, kind, showSociety }: { users: User[]; kind: Role; showSociety?: boolean }) {
  const toggle = useToggleUser();
  const [confirm, setConfirm] = useState<User | null>(null);
  if (!users.length) return <EmptyState title="No accounts yet" description="Use the Add button to create one." />;
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line bg-slate-50/70 text-left text-[11.5px] font-semibold uppercase tracking-wide text-ink-mute">
              <th className="px-5 py-3">Name</th>
              {showSociety && <th className="px-3 py-3">Society</th>}
              {kind === 'RESIDENT' && <th className="px-3 py-3">Flat</th>}
              {kind === 'TECHNICIAN' && <th className="px-3 py-3">Specialization</th>}
              <th className="hidden px-3 py-3 md:table-cell">Phone</th>
              {kind === 'TECHNICIAN' && <th className="px-3 py-3 text-right">Active jobs</th>}
              {kind === 'TECHNICIAN' && <th className="hidden px-3 py-3 text-right lg:table-cell">Completed</th>}
              {kind === 'TECHNICIAN' && <th className="hidden px-3 py-3 lg:table-cell">Rating</th>}
              {kind === 'RESIDENT' && <th className="px-3 py-3 text-right">Complaints</th>}
              {kind === 'SOCIETY_ADMIN' && <th className="hidden px-3 py-3 md:table-cell">Last sign-in</th>}
              <th className="px-5 py-3 text-right">Status</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className={cn('border-b border-line/70 last:border-0', !u.active && 'bg-slate-50/60 text-ink-mute')}>
                <td className="px-5 py-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={u.name} size="sm" />
                    <div className="min-w-0">
                      <div className="font-medium text-ink">{u.name}</div>
                      <div className="truncate text-xs text-ink-mute">{u.email}</div>
                    </div>
                  </div>
                </td>
                {showSociety && <td className="px-3 py-3 text-[13px]">{u.societyName}</td>}
                {kind === 'RESIDENT' && <td className="px-3 py-3 font-medium">{u.building} · {u.flat}</td>}
                {kind === 'TECHNICIAN' && <td className="px-3 py-3"><Badge className="bg-slate-100 text-slate-700 ring-slate-200">{u.specialization}</Badge></td>}
                <td className="hidden px-3 py-3 text-[13px] md:table-cell">{u.phone}</td>
                {kind === 'TECHNICIAN' && <td className={cn('px-3 py-3 text-right font-semibold', (u.workload ?? 0) >= 3 ? 'text-orange-600' : '')}>{u.workload}</td>}
                {kind === 'TECHNICIAN' && <td className="hidden px-3 py-3 text-right lg:table-cell">{u.completed}</td>}
                {kind === 'TECHNICIAN' && <td className="hidden px-3 py-3 lg:table-cell">{u.rating ? <span className="inline-flex items-center gap-1.5"><Stars rating={u.rating} /> <span className="text-xs">{u.rating}</span></span> : <span className="text-xs text-ink-faint">—</span>}</td>}
                {kind === 'RESIDENT' && <td className="px-3 py-3 text-right">{u.complaints}</td>}
                {kind === 'SOCIETY_ADMIN' && <td className="hidden px-3 py-3 text-[13px] md:table-cell">{u.lastLoginAt ? fmtDate(u.lastLoginAt) : 'Never'}</td>}
                <td className="px-5 py-3">
                  <div className="flex items-center justify-end gap-2">
                    <span className={cn('text-xs font-medium', u.active ? 'text-emerald-600' : 'text-ink-faint')}>{u.active ? 'Active' : 'Inactive'}</span>
                    <Switch checked={u.active} onChange={() => setConfirm(u)} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ConfirmDialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={confirm?.active ? `Deactivate ${confirm?.name}?` : `Activate ${confirm?.name}?`}
        description={confirm?.active ? 'They will be signed out and unable to sign in until re-activated.' : 'They will be able to sign in again.'}
        confirmLabel={confirm?.active ? 'Deactivate' : 'Activate'}
        variant={confirm?.active ? 'danger' : 'success'}
        loading={toggle.isPending}
        onConfirm={() => confirm && toggle.mutate(confirm, { onSuccess: () => setConfirm(null), onError: () => setConfirm(null) })}
      />
    </>
  );
}

export function AddUserDialog({ open, onClose, kind, society, societies }: { open: boolean; onClose: () => void; kind: Role; society?: Society; societies?: Society[] }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '', building: '', flat: '', specialization: '', societyId: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (open) {
      setF({ name: '', email: '', phone: '', password: '', building: society?.buildings[0] ?? '', flat: '', specialization: kind === 'TECHNICIAN' ? SPECIALIZATIONS[0] : '', societyId: society?.id ?? '' });
      setErrors({});
    }
  }, [open, society, kind]);
  const target = society ?? societies?.find((s) => s.id === f.societyId);
  const label = kind === 'RESIDENT' ? 'resident' : kind === 'TECHNICIAN' ? 'technician' : 'society admin';

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (f.name.trim().length < 2) er.name = 'Required';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) er.email = 'Valid email required';
    if (!/^[0-9+\-\s]{8,16}$/.test(f.phone.trim())) er.phone = 'Valid phone required';
    if (f.password.length < 8) er.password = 'Min 8 characters';
    if (!target) er.societyId = 'Select a society';
    if (kind === 'RESIDENT' && !f.flat.trim()) er.flat = 'Flat number required';
    setErrors(er);
    if (Object.keys(er).length) return;
    setSaving(true);
    try {
      await api('/users', {
        body: {
          name: f.name.trim(),
          email: f.email.trim(),
          phone: f.phone.trim(),
          password: f.password,
          role: kind,
          societyId: target?.id,
          building: kind === 'RESIDENT' ? f.building : undefined,
          flat: kind === 'RESIDENT' ? f.flat.trim().toUpperCase() : undefined,
          specialization: kind === 'TECHNICIAN' ? f.specialization : undefined,
        },
      });
      qc.invalidateQueries({ queryKey: ['users'] });
      qc.invalidateQueries({ queryKey: ['societies'] });
      qc.invalidateQueries({ queryKey: ['society'] });
      qc.invalidateQueries({ queryKey: ['analytics'] });
      toast.success(`${f.name} added as ${label}`);
      onClose();
    } catch (err) {
      setErrors({ form: errMsg(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Add ${label}`}
      description={target ? target.name : undefined}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button icon={UserPlus} loading={saving} onClick={submit}>
            Create account
          </Button>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        {errors.form && <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 sm:col-span-2">{errors.form}</div>}
        {!society && societies && (
          <Field label="Society" required error={errors.societyId} className="sm:col-span-2">
            <Select value={f.societyId} onChange={(e) => setF({ ...f, societyId: e.target.value })}>
              <option value="">Select society</option>
              {societies.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Field label="Full name" required error={errors.name}>
          <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
        <Field label="Email" required error={errors.email}>
          <Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        </Field>
        <Field label="Phone" required error={errors.phone}>
          <Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="+91 98xxx xxxxx" />
        </Field>
        <Field label="Temporary password" required error={errors.password}>
          <Input value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        </Field>
        {kind === 'RESIDENT' && target && (
          <>
            <Field label="Building" required>
              <Select value={f.building} onChange={(e) => setF({ ...f, building: e.target.value })}>
                {target.buildings.map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </Select>
            </Field>
            <Field label="Flat number" required error={errors.flat}>
              <Input value={f.flat} onChange={(e) => setF({ ...f, flat: e.target.value })} placeholder="A-305" list="flats" />
              <datalist id="flats">
                {target.flats.map((x) => (
                  <option key={x} value={x} />
                ))}
              </datalist>
            </Field>
          </>
        )}
        {kind === 'TECHNICIAN' && (
          <Field label="Specialization" required className="sm:col-span-2">
            <Select value={f.specialization} onChange={(e) => setF({ ...f, specialization: e.target.value })}>
              {SPECIALIZATIONS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
          </Field>
        )}
      </form>
    </Dialog>
  );
}
