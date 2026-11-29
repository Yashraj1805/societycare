import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Eye, EyeOff, Lock, Mail, ShieldCheck, Building2, Home, HardHat, Zap, ArrowRight, Compass, Copy, CheckCircle2, Layers, BellRing, LineChart } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { Button, Field, Input, Spinner } from '@/components/ui';
import { api, errMsg } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { ROLE_META } from '@/lib/constants';
import { cn } from '@/lib/utils';
import type { Role } from '@/lib/types';

interface DemoAccount {
  label: string;
  group: string;
  name: string;
  email: string;
  password: string;
  role: Role;
  society: string;
  detail: string;
}

const ROLE_ICON: Record<string, typeof ShieldCheck> = {
  'Super Admin': ShieldCheck,
  'Green Valley Admin': Building2,
  'Royal Residency Admin': Building2,
  'Green Valley Resident': Home,
  'Royal Residency Resident': Home,
  Plumber: HardHat,
  Electrician: Zap,
};

export default function LoginPage() {
  const { session, login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation() as { state?: { from?: string } };
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [busy, setBusy] = useState<string | null>(null);

  const demo = useQuery({ queryKey: ['demo-accounts'], queryFn: () => api<{ enabled: boolean; accounts: DemoAccount[] }>('/auth/demo-accounts'), retry: false });

  if (session) return <Navigate to={ROLE_META[session.user.role].base} replace />;

  const doLogin = async (e: string, p: string, key: string) => {
    setBusy(key);
    setErrors({});
    try {
      const s = await login(e, p);
      toast.success(`Welcome, ${s.user.name.split(' ')[0]}`, { description: `Signed in as ${ROLE_META[s.user.role].label}` });
      const base = ROLE_META[s.user.role].base;
      nav(loc.state?.from?.startsWith(base) ? loc.state.from : base, { replace: true });
    } catch (err) {
      setErrors({ form: errMsg(err) });
    } finally {
      setBusy(null);
    }
  };

  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    const next: typeof errors = {};
    if (!email.trim()) next.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = 'Enter a valid email address';
    if (!password) next.password = 'Password is required';
    setErrors(next);
    if (Object.keys(next).length) return;
    doLogin(email.trim(), password, 'form');
  };

  const fill = (a: DemoAccount) => {
    setEmail(a.email);
    setPassword(a.password);
    setErrors({});
  };

  return (
    <div className="flex min-h-screen bg-white">
      {/* Brand panel */}
      <div className="relative hidden w-[44%] max-w-[640px] overflow-hidden bg-navy-900 p-12 text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute -right-40 -top-40 h-[480px] w-[480px] rounded-full bg-brand-600/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-48 -left-24 h-[420px] w-[420px] rounded-full bg-[#7CF0C4]/10 blur-3xl" />
        <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.05]" aria-hidden>
          <defs>
            <pattern id="grid" width="36" height="36" patternUnits="userSpaceOnUse">
              <path d="M36 0H0V36" fill="none" stroke="#fff" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />
        </svg>
        <div className="relative">
          <Logo dark />
        </div>
        <div className="relative mt-auto">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-navy-300">
            <span className="h-1.5 w-1.5 rounded-full bg-[#7CF0C4]" /> Multi-society maintenance platform
          </div>
          <h1 className="font-display text-[40px] font-extrabold leading-[1.1] tracking-tight">
            One Platform.
            <br />
            Every Society.
            <br />
            <span className="text-[#7CF0C4]">Every Maintenance Solution.</span>
          </h1>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-navy-300">
            Residents raise issues in seconds, admins dispatch the right technician, and every repair is tracked from complaint to verified fix.
          </p>
          <div className="mt-10 grid max-w-md grid-cols-2 gap-3">
            {[
              { icon: Layers, t: 'Society-level isolation', d: 'Each society sees only its data' },
              { icon: HardHat, t: 'Smart assignment', d: 'Skill-matched technicians' },
              { icon: BellRing, t: 'Live notifications', d: 'Every status, in real time' },
              { icon: LineChart, t: 'Analytics', d: 'Resolution time & workload' },
            ].map((f) => (
              <div key={f.t} className="rounded-xl border border-white/[0.07] bg-white/[0.04] p-3.5">
                <f.icon className="mb-2 h-4 w-4 text-[#7CF0C4]" />
                <div className="text-[13px] font-semibold">{f.t}</div>
                <div className="text-xs text-navy-400">{f.d}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="relative mt-10 text-xs text-navy-400">© {new Date().getFullYear()} SocietyCare Technologies · Demo environment</div>
      </div>

      {/* Form + demo accounts */}
      <div className="flex flex-1 flex-col overflow-y-auto">
        <div className="mx-auto w-full max-w-[560px] px-5 py-10 sm:px-8 lg:py-14">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <h2 className="font-display text-[26px] font-bold tracking-tight text-ink">Sign in to SocietyCare</h2>
          <p className="mt-1 text-sm text-ink-mute">Use your society account, or pick a demo account below.</p>

          <form onSubmit={submit} noValidate className="mt-7 space-y-4">
            {errors.form && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">{errors.form}</div>}
            <Field label="Email address" error={errors.email}>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                <Input type="email" autoComplete="email" placeholder="you@society.in" value={email} onChange={(e) => setEmail(e.target.value)} invalid={!!errors.email} className="pl-9" />
              </div>
            </Field>
            <Field label="Password" error={errors.password}>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                <Input type={show ? 'text' : 'password'} autoComplete="current-password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} invalid={!!errors.password} className="pl-9 pr-10" />
                <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-ink-faint hover:text-ink" aria-label={show ? 'Hide password' : 'Show password'}>
                  {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </Field>
            <Button type="submit" size="lg" className="w-full" loading={busy === 'form'} disabled={!!busy}>
              Sign in <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          {/* Demo selector - only rendered when the API runs in DEMO_MODE */}
          {demo.isLoading ? (
            <div className="mt-10 flex justify-center">
              <Spinner />
            </div>
          ) : demo.data?.enabled ? (
            <div className="mt-10">
              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-line" />
                <span className="text-xs font-semibold uppercase tracking-wider text-ink-mute">Demo accounts</span>
                <div className="h-px flex-1 bg-line" />
              </div>
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
                <b>Demo mode.</b> All demo accounts use the password <code className="rounded bg-white px-1.5 py-0.5 font-mono font-semibold">{demo.data.accounts[0]?.password}</code>. One click signs in with real authentication. This panel is disabled in production.
              </div>
              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                {demo.data.accounts.map((a) => {
                  const Icon = ROLE_ICON[a.label] ?? Home;
                  return (
                    <div key={a.email} className="group relative rounded-xl border border-line bg-white p-3 transition hover:border-brand-300 hover:shadow-card">
                      <button onClick={() => doLogin(a.email, a.password, a.email)} disabled={!!busy} className="flex w-full items-start gap-3 text-left disabled:opacity-60">
                        <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-lg', a.role === 'SUPER_ADMIN' ? 'bg-navy-900 text-white' : a.role === 'SOCIETY_ADMIN' ? 'bg-brand-50 text-brand-600' : a.role === 'RESIDENT' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600')}>
                          {busy === a.email ? <Spinner className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[13px] font-semibold text-ink">{a.label}</span>
                          <span className="block truncate text-xs text-ink-mute">
                            {a.name} · {a.detail}
                          </span>
                          <span className="mt-1 block truncate font-mono text-[11px] text-ink-faint">{a.email}</span>
                        </span>
                      </button>
                      <button onClick={() => fill(a)} title="Fill credentials into the form" className="absolute right-2 top-2 rounded-md p-1 text-ink-faint opacity-0 transition hover:bg-slate-100 hover:text-ink group-hover:opacity-100">
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
              <Link to="/guide" className="mt-4 flex items-center justify-between rounded-xl border border-brand-200 bg-brand-50/60 px-4 py-3 text-sm hover:bg-brand-50">
                <span className="flex items-center gap-2.5 font-medium text-brand-800">
                  <Compass className="h-4 w-4" /> Open the guided demo scenario
                </span>
                <ArrowRight className="h-4 w-4 text-brand-600" />
              </Link>
            </div>
          ) : (
            <p className="mt-8 flex items-center gap-2 text-xs text-ink-mute">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Secure sign-in. Contact your society admin if you need an account.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
