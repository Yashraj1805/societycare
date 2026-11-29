import type { ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './lib/auth';
import { ROLE_META } from './lib/constants';
import type { Role } from './lib/types';
import { AppShell } from './components/layout/AppShell';
import { LogoMark } from './components/Logo';
import LoginPage from './pages/auth/LoginPage';
import GuidePage from './pages/shared/GuidePage';
import ComplaintsListPage from './pages/shared/ComplaintsListPage';
import ComplaintDetailPage from './pages/shared/ComplaintDetailPage';
import NotificationsPage from './pages/shared/NotificationsPage';
import ProfilePage from './pages/shared/ProfilePage';
import AnalyticsPage from './pages/shared/AnalyticsPage';
import SuperDashboard from './pages/super/SuperDashboard';
import SocietiesPage from './pages/super/SocietiesPage';
import CreateSocietyPage from './pages/super/CreateSocietyPage';
import SocietyDetailPage from './pages/super/SocietyDetailPage';
import AdminsPage from './pages/super/AdminsPage';
import SettingsPage from './pages/super/SettingsPage';
import SocietyDashboard from './pages/society/SocietyDashboard';
import AssignmentsPage from './pages/society/AssignmentsPage';
import MembersPage from './pages/society/MembersPage';
import ResidentDashboard from './pages/resident/ResidentDashboard';
import RaiseComplaintPage from './pages/resident/RaiseComplaintPage';
import TrackPage from './pages/resident/TrackPage';
import TechDashboard from './pages/tech/TechDashboard';
import NotFound from './pages/shared/NotFound';

function Splash() {
  return (
    <div className="grid min-h-screen place-items-center bg-canvas">
      <div className="flex flex-col items-center gap-3">
        <LogoMark className="h-12 w-12 animate-pulse" />
        <span className="text-sm text-ink-mute">Loading SocietyCare…</span>
      </div>
    </div>
  );
}

/** Route guard: requires a session and the right role; other roles are sent to their own home. */
function Protected({ role, children }: { role: Role; children: ReactNode }) {
  const { session, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <Splash />;
  if (!session) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (session.user.role !== role) return <Navigate to={ROLE_META[session.user.role].base} replace />;
  return <>{children}</>;
}

function HomeRedirect() {
  const { session, loading } = useAuth();
  if (loading) return <Splash />;
  return <Navigate to={session ? ROLE_META[session.user.role].base : '/login'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/guide" element={<GuidePage />} />

      {/* Super Admin */}
      <Route path="/admin" element={<Protected role="SUPER_ADMIN"><AppShell /></Protected>}>
        <Route index element={<SuperDashboard />} />
        <Route path="societies" element={<SocietiesPage />} />
        <Route path="societies/new" element={<CreateSocietyPage />} />
        <Route path="societies/:id" element={<SocietyDetailPage />} />
        <Route path="admins" element={<AdminsPage />} />
        <Route path="complaints" element={<ComplaintsListPage />} />
        <Route path="complaints/:id" element={<ComplaintDetailPage />} />
        <Route path="analytics" element={<AnalyticsPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>

      {/* Society Admin */}
      <Route path="/society" element={<Protected role="SOCIETY_ADMIN"><AppShell /></Protected>}>
        <Route index element={<SocietyDashboard />} />
        <Route path="complaints" element={<ComplaintsListPage />} />
        <Route path="complaints/:id" element={<ComplaintDetailPage />} />
        <Route path="assignments" element={<AssignmentsPage />} />
        <Route path="technicians" element={<MembersPage kind="TECHNICIAN" />} />
        <Route path="residents" element={<MembersPage kind="RESIDENT" />} />
        <Route path="reports" element={<AnalyticsPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>

      {/* Resident */}
      <Route path="/resident" element={<Protected role="RESIDENT"><AppShell /></Protected>}>
        <Route index element={<ResidentDashboard />} />
        <Route path="new" element={<RaiseComplaintPage />} />
        <Route path="complaints" element={<ComplaintsListPage />} />
        <Route path="complaints/:id" element={<ComplaintDetailPage />} />
        <Route path="complaints/:id/track" element={<TrackPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>

      {/* Technician */}
      <Route path="/tech" element={<Protected role="TECHNICIAN"><AppShell /></Protected>}>
        <Route index element={<TechDashboard />} />
        <Route path="jobs" element={<ComplaintsListPage />} />
        <Route path="jobs/:id" element={<ComplaintDetailPage />} />
        <Route path="jobs/:id/update" element={<ComplaintDetailPage focus="update" />} />
        <Route path="jobs/:id/evidence" element={<ComplaintDetailPage focus="evidence" />} />
        <Route path="history" element={<ComplaintsListPage history />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
