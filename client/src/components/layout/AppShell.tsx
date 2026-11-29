import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Building2,
  ChevronDown,
  ClipboardList,
  FileBarChart,
  HardHat,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  Search,
  Settings,
  ShieldCheck,
  UserCircle,
  UserCog,
  Users,
  Wrench,
  X,
  CheckCheck,
  Compass,
  type LucideIcon,
} from 'lucide-react';
import { Logo } from '@/components/Logo';
import { Avatar } from '@/components/ui';
import { useAuth, useUser } from '@/lib/auth';
import { useNotifications } from '@/lib/hooks';
import { api } from '@/lib/api';
import { ROLE_META } from '@/lib/constants';
import { ago, cn } from '@/lib/utils';
import type { Role } from '@/lib/types';

type NavItem = { to: string; label: string; icon: LucideIcon; end?: boolean };

const NAV: Record<Role, { section?: string; items: NavItem[] }[]> = {
  SUPER_ADMIN: [
    {
      items: [
        { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
        { to: '/admin/societies', label: 'Societies', icon: Building2 },
        { to: '/admin/admins', label: 'Society Admins', icon: UserCog },
        { to: '/admin/complaints', label: 'All Complaints', icon: ClipboardList },
        { to: '/admin/analytics', label: 'Platform Analytics', icon: FileBarChart },
      ],
    },
    { section: 'Account', items: [{ to: '/admin/notifications', label: 'Notifications', icon: Bell }, { to: '/admin/settings', label: 'Settings', icon: Settings }] },
  ],
  SOCIETY_ADMIN: [
    {
      items: [
        { to: '/society', label: 'Dashboard', icon: LayoutDashboard, end: true },
        { to: '/society/complaints', label: 'Complaints', icon: ClipboardList },
        { to: '/society/assignments', label: 'Assignments', icon: Wrench },
        { to: '/society/technicians', label: 'Technicians', icon: HardHat },
        { to: '/society/residents', label: 'Residents', icon: Users },
        { to: '/society/reports', label: 'Reports & Analytics', icon: FileBarChart },
      ],
    },
    { section: 'Account', items: [{ to: '/society/notifications', label: 'Notifications', icon: Bell }, { to: '/society/profile', label: 'Profile', icon: UserCircle }] },
  ],
  RESIDENT: [
    {
      items: [
        { to: '/resident', label: 'Home', icon: LayoutDashboard, end: true },
        { to: '/resident/new', label: 'Raise Complaint', icon: PlusCircle },
        { to: '/resident/complaints', label: 'My Complaints', icon: ClipboardList },
      ],
    },
    { section: 'Account', items: [{ to: '/resident/notifications', label: 'Notifications', icon: Bell }, { to: '/resident/profile', label: 'Profile', icon: UserCircle }] },
  ],
  TECHNICIAN: [
    {
      items: [
        { to: '/tech', label: 'Dashboard', icon: LayoutDashboard, end: true },
        { to: '/tech/jobs', label: 'Assigned Jobs', icon: Wrench },
        { to: '/tech/history', label: 'Job History', icon: History },
      ],
    },
    { section: 'Account', items: [{ to: '/tech/notifications', label: 'Notifications', icon: Bell }, { to: '/tech/profile', label: 'Profile', icon: UserCircle }] },
  ],
};

function useClickOutside(onOut: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onOut();
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [onOut]);
  return ref;
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const user = useUser();
  const { session } = useAuth();
  const { data } = useNotifications();
  return (
    <div className="flex h-full flex-col bg-navy-900 text-navy-300">
      <div className="flex h-16 items-center px-5">
        <Logo dark sub />
      </div>
      <div className="mx-4 mb-3 rounded-xl border border-white/5 bg-white/[0.04] px-3 py-2.5">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-navy-400">
          {user.role === 'SUPER_ADMIN' ? <ShieldCheck className="h-3.5 w-3.5" /> : <Building2 className="h-3.5 w-3.5" />}
          {ROLE_META[user.role].label}
        </div>
        <div className="mt-0.5 truncate text-[13px] font-medium text-white">{session?.society?.name ?? 'All societies · Platform'}</div>
        {session?.society && <div className="truncate text-[11.5px] text-navy-400">{session.society.location}</div>}
      </div>
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
        {NAV[user.role].map((group, gi) => (
          <div key={gi}>
            {group.section && <div className="mb-1.5 px-3 text-[10.5px] font-semibold uppercase tracking-wider text-navy-400/80">{group.section}</div>}
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cn(
                      'group flex items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] font-medium transition',
                      isActive ? 'bg-brand-600 text-white shadow-lg shadow-brand-900/40' : 'hover:bg-white/[0.06] hover:text-white',
                    )
                  }
                >
                  <item.icon className="h-[18px] w-[18px] shrink-0" />
                  <span className="flex-1">{item.label}</span>
                  {item.label === 'Notifications' && !!data?.unread && <span className="rounded-full bg-rose-500 px-1.5 text-[11px] font-semibold text-white">{data.unread}</span>}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>
      <Link to="/guide" onClick={onNavigate} className="mx-3 mb-3 flex items-center gap-3 rounded-lg border border-dashed border-white/10 px-3 py-2.5 text-[13px] hover:border-white/25 hover:text-white">
        <Compass className="h-[18px] w-[18px]" />
        Guided demo
      </Link>
    </div>
  );
}

function NotificationBell() {
  const user = useUser();
  const nav = useNavigate();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(() => setOpen(false));
  const { data } = useNotifications();
  const base = ROLE_META[user.role].base;
  const readAll = useMutation({ mutationFn: () => api('/notifications/read-all', { method: 'POST' }), onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }) });
  const openOne = async (id: string, complaintId?: string) => {
    setOpen(false);
    await api(`/notifications/${id}/read`, { method: 'POST' }).catch(() => undefined);
    qc.invalidateQueries({ queryKey: ['notifications'] });
    if (complaintId) nav(`${base}/${user.role === 'TECHNICIAN' ? 'jobs' : 'complaints'}/${complaintId}`);
  };
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="relative grid h-10 w-10 place-items-center rounded-lg text-ink-soft hover:bg-slate-100" aria-label="Notifications">
        <Bell className="h-5 w-5" />
        {!!data?.unread && <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white ring-2 ring-white">{data.unread > 9 ? '9+' : data.unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-40 w-[min(92vw,380px)] overflow-hidden rounded-2xl border border-line bg-white shadow-pop animate-scale-in">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <div className="text-sm font-semibold">Notifications {!!data?.unread && <span className="ml-1 text-xs font-medium text-ink-mute">· {data.unread} unread</span>}</div>
            <button disabled={!data?.unread || readAll.isPending} onClick={() => readAll.mutate()} className="flex items-center gap-1 text-xs font-medium text-brand-600 disabled:opacity-40">
              <CheckCheck className="h-3.5 w-3.5" /> Mark all read
            </button>
          </div>
          <div className="max-h-[380px] overflow-y-auto">
            {!data?.items.length ? (
              <div className="px-4 py-10 text-center text-sm text-ink-mute">You're all caught up.</div>
            ) : (
              data.items.slice(0, 8).map((n) => (
                <button key={n.id} onClick={() => openOne(n.id, n.complaintId)} className={cn('flex w-full gap-3 border-b border-line/70 px-4 py-3 text-left hover:bg-slate-50', !n.read && 'bg-brand-50/40')}>
                  <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-brand-600')} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-ink">{n.title}</span>
                    <span className="line-clamp-2 block text-xs text-ink-mute">{n.message}</span>
                    <span className="mt-1 block text-[11px] text-ink-faint">{ago(n.createdAt)}</span>
                  </span>
                </button>
              ))
            )}
          </div>
          <Link to={`${base}/notifications`} onClick={() => setOpen(false)} className="block border-t border-line px-4 py-2.5 text-center text-[13px] font-medium text-brand-600 hover:bg-slate-50">
            View all notifications
          </Link>
        </div>
      )}
    </div>
  );
}

function UserMenu() {
  const user = useUser();
  const { logout } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(() => setOpen(false));
  const base = ROLE_META[user.role].base;
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} aria-label="Account menu" className="flex items-center gap-2 rounded-lg py-1 pl-1 pr-2 hover:bg-slate-100">
        <Avatar name={user.name} size="sm" />
        <span className="hidden text-left leading-tight md:block">
          <span className="block text-[13px] font-semibold text-ink">{user.name}</span>
          <span className="block text-[11px] text-ink-mute">{user.flat ? `Flat ${user.flat}` : user.specialization ?? ROLE_META[user.role].label}</span>
        </span>
        <ChevronDown className="hidden h-4 w-4 text-ink-faint md:block" />
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-40 w-60 overflow-hidden rounded-xl border border-line bg-white py-1 shadow-pop animate-scale-in">
          <div className="border-b border-line px-4 py-3">
            <div className="truncate text-sm font-semibold">{user.name}</div>
            <div className="truncate text-xs text-ink-mute">{user.email}</div>
          </div>
          <button onClick={() => { setOpen(false); nav(user.role === 'SUPER_ADMIN' ? '/admin/settings' : `${base}/profile`); }} className="flex w-full items-center gap-2.5 px-4 py-2 text-sm hover:bg-slate-50">
            <UserCircle className="h-4 w-4 text-ink-mute" /> {user.role === 'SUPER_ADMIN' ? 'Settings' : 'My profile'}
          </button>
          <button onClick={() => { setOpen(false); nav('/guide'); }} className="flex w-full items-center gap-2.5 px-4 py-2 text-sm hover:bg-slate-50">
            <Compass className="h-4 w-4 text-ink-mute" /> Guided demo
          </button>
          <button onClick={() => { logout(); nav('/login'); }} className="flex w-full items-center gap-2.5 border-t border-line px-4 py-2 text-sm text-rose-600 hover:bg-rose-50">
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

function GlobalSearch() {
  const user = useUser();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const base = ROLE_META[user.role].base;
  const list = user.role === 'TECHNICIAN' ? 'jobs' : 'complaints';
  const submit = (e: FormEvent) => {
    e.preventDefault();
    nav(`${base}/${list}?q=${encodeURIComponent(q.trim())}`);
  };
  return (
    <form onSubmit={submit} className="relative hidden w-full max-w-sm sm:block">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={user.role === 'TECHNICIAN' ? 'Search jobs, flats…' : 'Search complaints, IDs, flats…'}
        className="h-10 w-full rounded-lg border border-transparent bg-slate-100/80 pl-9 pr-3 text-sm placeholder:text-ink-faint focus:border-line focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand-500/10"
      />
    </form>
  );
}

export function AppShell() {
  const [mobile, setMobile] = useState(false);
  const loc = useLocation();
  useEffect(() => setMobile(false), [loc.pathname]);
  return (
    <div className="min-h-screen bg-canvas">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[256px] lg:block">
        <Sidebar />
      </aside>
      {mobile && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-navy-950/50" onClick={() => setMobile(false)} />
          <div className="absolute inset-y-0 left-0 w-[272px] animate-fade-in">
            <Sidebar onNavigate={() => setMobile(false)} />
            <button onClick={() => setMobile(false)} className="absolute right-3 top-4 rounded-md p-1 text-navy-300 hover:text-white" aria-label="Close menu">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}
      <div className="lg:pl-[256px]">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line bg-white/85 px-4 backdrop-blur sm:px-6">
          <button onClick={() => setMobile(true)} className="rounded-lg p-2 text-ink-soft hover:bg-slate-100 lg:hidden" aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
          <GlobalSearch />
          <div className="ml-auto flex items-center gap-1">
            <NotificationBell />
            <UserMenu />
          </div>
        </header>
        <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8 animate-fade-in" key={loc.pathname}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
