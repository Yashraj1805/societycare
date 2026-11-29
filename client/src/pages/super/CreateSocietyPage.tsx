import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowLeft, Building2, Plus, UserCog, X } from 'lucide-react';
import { Button, Card, CardHeader, Field, Input, LinkButton, PageHeader, Switch } from '@/components/ui';
import { api, ApiError, errMsg } from '@/lib/api';
import type { Society } from '@/lib/types';

export default function CreateSocietyPage() {
  const nav = useNavigate();
  const qc = useQueryClient();
  const [f, setF] = useState({ name: '', code: '', location: '', address: '' });
  const [buildings, setBuildings] = useState<string[]>(['Tower A']);
  const [bInput, setBInput] = useState('');
  const [flatsText, setFlatsText] = useState('');
  const [withAdmin, setWithAdmin] = useState(true);
  const [admin, setAdmin] = useState({ name: '', email: '', phone: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const addBuilding = () => {
    const v = bInput.trim();
    if (v && !buildings.includes(v)) setBuildings([...buildings, v]);
    setBInput('');
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (f.name.trim().length < 3) e.name = 'Society name is required';
    if (!/^[A-Za-z]{2,5}$/.test(f.code.trim())) e.code = '2–5 letters, used in complaint IDs (e.g. GVR)';
    if (f.location.trim().length < 3) e.location = 'Location is required';
    if (!buildings.length) e.buildings = 'Add at least one building';
    if (withAdmin) {
      if (admin.name.trim().length < 2) e.adminName = 'Admin name is required';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(admin.email.trim())) e.adminEmail = 'Valid email required';
      if (!/^[0-9+\-\s]{8,16}$/.test(admin.phone.trim())) e.adminPhone = 'Valid phone required';
      if (admin.password.length < 8) e.adminPassword = 'Min 8 characters';
    }
    setErrors(e);
    return !Object.keys(e).length;
  };

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      const flats = flatsText
        .split(/[\n,]+/)
        .map((x) => x.trim())
        .filter(Boolean);
      const s = await api<Society>('/societies', {
        body: { ...f, code: f.code.toUpperCase(), buildings, flats, admin: withAdmin ? admin : undefined },
      });
      qc.invalidateQueries({ queryKey: ['societies'] });
      qc.invalidateQueries({ queryKey: ['analytics'] });
      toast.success(`${s.name} created`, { description: withAdmin ? `Admin account for ${admin.email} is ready.` : undefined });
      nav(`/admin/societies/${s.id}`);
    } catch (err) {
      toast.error(errMsg(err));
      if (err instanceof ApiError && err.status === 409) setErrors({ form: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <LinkButton to="/admin/societies" variant="ghost" size="sm" icon={ArrowLeft} className="-ml-3 mb-3">
        Societies
      </LinkButton>
      <PageHeader title="Create society" subtitle="Onboard a new residential society onto SocietyCare." />
      <form onSubmit={submit} noValidate className="space-y-6">
        {errors.form && <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{errors.form}</div>}
        <Card>
          <CardHeader title="Society details" icon={Building2} />
          <div className="grid gap-4 p-5 sm:grid-cols-3">
            <Field label="Society name" required error={errors.name} className="sm:col-span-2">
              <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Sunrise Heights" />
            </Field>
            <Field label="Short code" required error={errors.code} hint="Used in complaint IDs">
              <Input value={f.code} maxLength={5} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} placeholder="SRH" className="font-mono uppercase" />
            </Field>
            <Field label="City, State" required error={errors.location}>
              <Input value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} placeholder="Pune, Maharashtra" />
            </Field>
            <Field label="Address" className="sm:col-span-2">
              <Input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} placeholder="Street, sector, PIN" />
            </Field>
            <div className="sm:col-span-3">
              <span className="mb-1.5 block text-[13px] font-medium">
                Buildings / towers <span className="text-rose-500">*</span>
              </span>
              <div className="flex flex-wrap gap-2">
                {buildings.map((b) => (
                  <span key={b} className="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-2.5 py-1 text-sm font-medium text-brand-800">
                    {b}
                    <button type="button" onClick={() => setBuildings(buildings.filter((x) => x !== b))} className="text-brand-500 hover:text-rose-600" aria-label={`Remove ${b}`}>
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="mt-2 flex gap-2">
                <Input
                  value={bInput}
                  onChange={(e) => setBInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addBuilding();
                    }
                  }}
                  placeholder="Tower B"
                  className="max-w-xs"
                />
                <Button type="button" variant="outline" icon={Plus} onClick={addBuilding}>
                  Add
                </Button>
              </div>
              {errors.buildings && <span className="mt-1 block text-xs font-medium text-rose-600">{errors.buildings}</span>}
            </div>
            <Field label="Flats" hint="Comma or line separated, e.g. A-101, A-102, B-201" className="sm:col-span-3">
              <textarea value={flatsText} onChange={(e) => setFlatsText(e.target.value)} className="min-h-[72px] w-full rounded-lg border border-line px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10" placeholder="A-101, A-102, B-201" />
            </Field>
          </div>
        </Card>
        <Card>
          <CardHeader title="Society admin account" subtitle="The admin who will manage complaints for this society." icon={UserCog} action={<Switch checked={withAdmin} onChange={setWithAdmin} />} />
          {withAdmin ? (
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <Field label="Admin name" required error={errors.adminName}>
                <Input value={admin.name} onChange={(e) => setAdmin({ ...admin, name: e.target.value })} />
              </Field>
              <Field label="Admin email" required error={errors.adminEmail}>
                <Input type="email" value={admin.email} onChange={(e) => setAdmin({ ...admin, email: e.target.value })} />
              </Field>
              <Field label="Phone" required error={errors.adminPhone}>
                <Input value={admin.phone} onChange={(e) => setAdmin({ ...admin, phone: e.target.value })} placeholder="+91 98xxx xxxxx" />
              </Field>
              <Field label="Temporary password" required error={errors.adminPassword} hint="Share securely; the admin can change it from their profile.">
                <Input type="text" value={admin.password} onChange={(e) => setAdmin({ ...admin, password: e.target.value })} />
              </Field>
            </div>
          ) : (
            <p className="p-5 text-sm text-ink-mute">You can add an admin later from Society Admins.</p>
          )}
        </Card>
        <div className="flex justify-end gap-2">
          <LinkButton to="/admin/societies" variant="outline">
            Cancel
          </LinkButton>
          <Button type="submit" loading={saving} icon={Building2}>
            Create society
          </Button>
        </div>
      </form>
    </div>
  );
}
