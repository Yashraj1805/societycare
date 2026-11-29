import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Send, ArrowLeft, Info, AlertOctagon } from 'lucide-react';
import { Button, Card, CardHeader, Field, Input, LinkButton, PageHeader, Select, Textarea } from '@/components/ui';
import { ImageUploader } from '@/components/complaint';
import { useAuth, useUser } from '@/lib/auth';
import { useSettings } from '@/lib/hooks';
import { api, ApiError, errMsg } from '@/lib/api';
import { CATEGORIES, CATEGORY_META, PRIORITIES, PRIORITY_META, VISIT_TIMES } from '@/lib/constants';
import { cn } from '@/lib/utils';
import type { Complaint, Priority } from '@/lib/types';

const PRIORITY_HELP: Record<Priority, string> = {
  LOW: 'Minor issue, can wait a few days',
  MEDIUM: 'Needs attention within 2 days',
  HIGH: 'Affecting daily use, same day',
  EMERGENCY: 'Safety risk / major damage',
};

export default function RaiseComplaintPage() {
  const user = useUser();
  const { session } = useAuth();
  const settings = useSettings();
  const nav = useNavigate();
  const qc = useQueryClient();
  const [params] = useSearchParams();
  const initialCat = params.get('category') && CATEGORIES[params.get('category')!] ? params.get('category')! : '';
  const [f, setF] = useState({
    title: '',
    category: initialCat,
    subcategory: initialCat ? CATEGORIES[initialCat][0] : '',
    description: '',
    priority: 'MEDIUM' as Priority,
    preferredVisitTime: VISIT_TIMES[0],
    contactPhone: user.phone,
  });
  const [files, setFiles] = useState<File[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const max = settings.data?.maxImagesPerComplaint ?? 5;

  const validate = () => {
    const e: Record<string, string> = {};
    if (f.title.trim().length < 5) e.title = 'Title must be at least 5 characters';
    if (!f.category) e.category = 'Select a category';
    if (!f.subcategory) e.subcategory = 'Select a subcategory';
    if (f.description.trim().length < 10) e.description = 'Please describe the issue (min 10 characters)';
    if (!/^[0-9+\-\s]{8,16}$/.test(f.contactPhone.trim())) e.contactPhone = 'Enter a valid contact number';
    setErrors(e);
    return !Object.keys(e).length;
  };

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!validate()) {
      toast.error('Please fix the highlighted fields');
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(f).forEach(([k, v]) => fd.append(k, String(v).trim()));
      fd.append('flat', user.flat ?? '');
      files.forEach((file) => fd.append('images', file));
      const c = await api<Complaint>('/complaints', { body: fd });
      qc.invalidateQueries({ queryKey: ['complaints'] });
      toast.success(`Complaint ${c.code} submitted`, { description: 'Your society admin has been notified.' });
      nav(`/resident/complaints/${c.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.fields) {
        setErrors(Object.fromEntries(Object.entries(err.fields).map(([k, v]) => [k, v[0]])));
      }
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl">
      <LinkButton to="/resident" variant="ghost" size="sm" icon={ArrowLeft} className="-ml-3 mb-3">
        Home
      </LinkButton>
      <PageHeader title="Raise a complaint" subtitle="Describe the problem and add photos. Your society admin will assign a technician." />
      <form onSubmit={submit} noValidate className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader title="What's the issue?" />
            <div className="space-y-5 p-5">
              <div>
                <span className="mb-2 block text-[13px] font-medium">
                  Category <span className="text-rose-500">*</span>
                </span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {Object.keys(CATEGORIES).map((cat) => {
                    const M = CATEGORY_META[cat];
                    const active = f.category === cat;
                    return (
                      <button
                        type="button"
                        key={cat}
                        onClick={() => setF({ ...f, category: cat, subcategory: CATEGORIES[cat][0] })}
                        className={cn('flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-center text-[11.5px] font-medium leading-tight transition', active ? 'border-brand-500 bg-brand-50 text-brand-800 ring-4 ring-brand-500/10' : 'border-line text-ink-soft hover:border-brand-200')}
                      >
                        <span className={cn('grid h-8 w-8 place-items-center rounded-lg', M.tint)}>
                          <M.icon className="h-4 w-4" />
                        </span>
                        {cat}
                      </button>
                    );
                  })}
                </div>
                {errors.category && <span className="mt-1 block text-xs font-medium text-rose-600">{errors.category}</span>}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Subcategory" required error={errors.subcategory}>
                  <Select value={f.subcategory} onChange={(e) => setF({ ...f, subcategory: e.target.value })} disabled={!f.category} invalid={!!errors.subcategory}>
                    {!f.category && <option value="">Select a category first</option>}
                    {(CATEGORIES[f.category] ?? []).map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Complaint title" required error={errors.title}>
                  <Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Water Leakage in Bathroom" maxLength={120} invalid={!!errors.title} />
                </Field>
              </div>
              <Field label="Description" required error={errors.description} hint={`${f.description.length}/2000`}>
                <Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={2000} placeholder="When did it start? Where exactly? Anything you've already tried?" invalid={!!errors.description} className="min-h-[120px]" />
              </Field>
            </div>
          </Card>
          <Card>
            <CardHeader title="Photos" subtitle="Clear photos help the technician bring the right tools." />
            <div className="p-5">
              <ImageUploader files={files} onChange={setFiles} max={max} />
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Priority" />
            <div className="space-y-2 p-5">
              {PRIORITIES.map((p) => (
                <label key={p} className={cn('flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition', f.priority === p ? (p === 'EMERGENCY' ? 'border-red-400 bg-red-50' : 'border-brand-500 bg-brand-50/60') : 'border-line hover:border-brand-200')}>
                  <input type="radio" name="priority" className="mt-0.5 h-4 w-4 accent-brand-600" checked={f.priority === p} onChange={() => setF({ ...f, priority: p })} />
                  <span>
                    <span className="flex items-center gap-1.5 text-sm font-semibold">
                      <span className="h-2 w-2 rounded-full" style={{ background: PRIORITY_META[p].color }} />
                      {PRIORITY_META[p].label}
                    </span>
                    <span className="block text-xs text-ink-mute">{PRIORITY_HELP[p]}</span>
                  </span>
                </label>
              ))}
              {f.priority === 'EMERGENCY' && (
                <div className="flex gap-2 rounded-lg bg-red-50 p-3 text-xs text-red-800">
                  <AlertOctagon className="h-4 w-4 shrink-0" /> For fire, gas leak or immediate danger, also call society security right away.
                </div>
              )}
            </div>
          </Card>
          <Card>
            <CardHeader title="Location & contact" />
            <div className="space-y-4 p-5">
              <Field label="Society">
                <Input value={session?.society?.name ?? ''} disabled />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Building">
                  <Input value={user.building ?? ''} disabled />
                </Field>
                <Field label="Flat">
                  <Input value={user.flat ?? ''} disabled />
                </Field>
              </div>
              <p className="flex gap-1.5 text-xs text-ink-mute">
                <Info className="h-3.5 w-3.5 shrink-0" /> Complaints are raised for your registered flat.
              </p>
              <Field label="Preferred visit time">
                <Select value={f.preferredVisitTime} onChange={(e) => setF({ ...f, preferredVisitTime: e.target.value })}>
                  {VISIT_TIMES.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Contact number" required error={errors.contactPhone}>
                <Input value={f.contactPhone} onChange={(e) => setF({ ...f, contactPhone: e.target.value })} invalid={!!errors.contactPhone} />
              </Field>
            </div>
          </Card>
          <Button type="submit" size="lg" className="w-full" icon={Send} loading={saving}>
            Submit complaint
          </Button>
        </div>
      </form>
    </div>
  );
}
