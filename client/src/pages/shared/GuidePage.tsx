import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowLeft, LogIn, Droplets, Zap, CheckCircle2 } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { Button, Card } from '@/components/ui';
import { api, errMsg } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { ROLE_META } from '@/lib/constants';
import { cn } from '@/lib/utils';

interface Step {
  who: string; // demo email
  whoLabel: string;
  title: string;
  detail: string;
}

const SCENARIOS: { key: string; icon: typeof Droplets; title: string; subtitle: string; steps: Step[] }[] = [
  {
    key: 'water',
    icon: Droplets,
    title: 'Scenario 1 · Water leakage → Plumber',
    subtitle: 'The full lifecycle, from complaint to resident feedback.',
    steps: [
      { who: 'neha.gupta@greenvalley.in', whoLabel: 'Neha Gupta · Green Valley resident (A-204)', title: 'Raise the complaint', detail: 'Raise Complaint → Title "Water Leakage in Bathroom", Category Water Leakage, Priority High, description "Continuous water leakage from the bathroom ceiling pipe." Attach a photo and submit.' },
      { who: 'amit.sharma@greenvalley.in', whoLabel: 'Amit Sharma · Green Valley admin', title: 'Review & assign', detail: 'Open the new complaint from the dashboard or Assignments. Click "Assign technician"; plumbers are recommended first. Pick Rahul Kumar, add instructions, and confirm.' },
      { who: 'rahul.kumar@greenvalley.in', whoLabel: 'Rahul Kumar · Plumber', title: 'Accept & start work', detail: 'Open the job from "Awaiting your response". Accept it, then click "Start work" to move it to In Progress.' },
      { who: 'rahul.kumar@greenvalley.in', whoLabel: 'Rahul Kumar · Plumber', title: 'Add progress & evidence, then resolve', detail: 'Add a progress note with a "before" photo, then "Mark resolved" with closing remarks and an "after" photo.' },
      { who: 'amit.sharma@greenvalley.in', whoLabel: 'Amit Sharma · Green Valley admin', title: 'Verify the work', detail: 'Open the complaint (it shows under "Awaiting verification"), review the evidence and click "Verify work".' },
      { who: 'neha.gupta@greenvalley.in', whoLabel: 'Neha Gupta · Green Valley resident', title: 'Track & give feedback', detail: 'Open the complaint → "Full tracking view" to see the whole timeline, then rate the service. The complaint closes automatically.' },
    ],
  },
  {
    key: 'elec',
    icon: Zap,
    title: 'Scenario 2 · Electricity → Electrician',
    subtitle: 'Uses the seeded complaint "Power fluctuation in kitchen sockets" (Karan Malhotra, A-101).',
    steps: [
      { who: 'amit.sharma@greenvalley.in', whoLabel: 'Amit Sharma · Green Valley admin', title: 'Assign the electrician', detail: 'Assignments → "Power fluctuation in kitchen sockets" → Assign. Electricians are recommended. Choose Rohit Verma.' },
      { who: 'rohit.verma@greenvalley.in', whoLabel: 'Rohit Verma · Electrician', title: 'Accept, work, resolve', detail: 'Accept → Start work → Mark resolved with an "after" photo. Try "Decline" on another job to see the reassignment flow.' },
      { who: 'amit.sharma@greenvalley.in', whoLabel: 'Amit Sharma · Green Valley admin', title: 'Verify or send back', detail: 'Verify the work, or use "Send back for rework" to return it to the electrician with a remark.' },
    ],
  },
];

const EXTRA = [
  { who: 'priya.sharma@royalresidency.in', label: 'Royal Residency admin', note: 'Shows data isolation: none of the Green Valley complaints are visible.' },
  { who: 'superadmin@societycare.in', label: 'Super Admin', note: 'Cross-society analytics, create/deactivate societies, manage society admins.' },
];

export default function GuidePage() {
  const { session, login, logout } = useAuth();
  const nav = useNavigate();
  const [busy, setBusy] = useState<string | null>(null);
  const [done, setDone] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem('societycare.guide') || '{}');
    } catch {
      return {};
    }
  });
  const demo = useQuery({ queryKey: ['demo-accounts'], queryFn: () => api<{ enabled: boolean; accounts: { email: string; password: string }[] }>('/auth/demo-accounts'), retry: false });

  const toggle = (k: string) => {
    const next = { ...done, [k]: !done[k] };
    setDone(next);
    try {
      localStorage.setItem('societycare.guide', JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  /** Real sign-out followed by a real sign-in with the demo credentials. */
  const switchTo = async (email: string) => {
    const acct = demo.data?.accounts.find((a) => a.email === email);
    if (!acct) return;
    setBusy(email);
    try {
      if (session) logout();
      const s = await login(acct.email, acct.password);
      toast.success(`Signed in as ${s.user.name}`);
      nav(ROLE_META[s.user.role].base);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(null);
    }
  };

  const enabled = !!demo.data?.enabled;

  return (
    <div className="min-h-screen bg-canvas">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <Link to={session ? ROLE_META[session.user.role].base : '/login'} className="flex items-center gap-1.5 text-sm font-medium text-ink-soft hover:text-ink">
            <ArrowLeft className="h-4 w-4" /> {session ? 'Back to dashboard' : 'Back to sign in'}
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="mb-8">
          <div className="text-xs font-semibold uppercase tracking-wider text-brand-600">Guided demo</div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl">Walk through SocietyCare end-to-end</h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-mute">
            Each step names the account to use. "Sign in as" performs a real sign-out and sign-in, so every role only sees what it is authorised to see.
            {session && (
              <>
                {' '}
                You are currently signed in as <b className="text-ink">{session.user.name}</b>.
              </>
            )}
          </p>
          {!enabled && !demo.isLoading && <p className="mt-3 text-sm font-medium text-amber-700">Demo mode is disabled on this server, so quick sign-in buttons are hidden.</p>}
        </div>

        <div className="space-y-6">
          {SCENARIOS.map((s) => (
            <Card key={s.key} className="overflow-hidden">
              <div className="flex items-center gap-3 border-b border-line bg-slate-50/60 px-5 py-4">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-600 text-white">
                  <s.icon className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="font-semibold">{s.title}</h2>
                  <p className="text-xs text-ink-mute">{s.subtitle}</p>
                </div>
              </div>
              <ol className="divide-y divide-line">
                {s.steps.map((st, i) => {
                  const k = `${s.key}-${i}`;
                  const current = session?.user.email === st.who;
                  return (
                    <li key={k} className={cn('flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center', done[k] && 'bg-emerald-50/40')}>
                      <button onClick={() => toggle(k)} className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 text-sm font-bold transition', done[k] ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-line text-ink-mute hover:border-brand-400')} aria-label="Mark step done">
                        {done[k] ? <CheckCircle2 className="h-4 w-4" /> : i + 1}
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold">{st.title}</div>
                        <div className="text-xs font-medium text-brand-700">{st.whoLabel}</div>
                        <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">{st.detail}</p>
                      </div>
                      {enabled && (
                        <Button size="sm" variant={current ? 'secondary' : 'outline'} icon={LogIn} loading={busy === st.who} disabled={!!busy} onClick={() => (current ? nav(ROLE_META[session!.user.role].base) : switchTo(st.who))}>
                          {current ? 'Go to dashboard' : 'Sign in as'}
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ol>
            </Card>
          ))}

          <Card className="p-5">
            <h2 className="font-semibold">Also worth showing</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {EXTRA.map((e) => (
                <div key={e.who} className="flex items-start justify-between gap-3 rounded-xl border border-line p-4">
                  <div>
                    <div className="text-sm font-semibold">{e.label}</div>
                    <p className="mt-0.5 text-xs text-ink-mute">{e.note}</p>
                  </div>
                  {enabled && (
                    <Button size="sm" variant="outline" loading={busy === e.who} disabled={!!busy} onClick={() => switchTo(e.who)}>
                      Sign in
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}
