import { Link, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import AppLayout from '@/components/layout/AppLayout';
import Landing from '@/pages/public/Landing';
import Onboarding from '@/pages/public/Onboarding';
import Login from '@/pages/auth/Login';
import Register from '@/pages/auth/Register';
import ConfirmEmail from '@/pages/auth/ConfirmEmail';
import ForgotPassword from '@/pages/auth/ForgotPassword';
import ResetPassword from '@/pages/auth/ResetPassword';
import Dashboard from '@/pages/student/Dashboard';
import HealthProfile from '@/pages/student/HealthProfile';
import Tracking from '@/pages/student/Tracking';
import Goals from '@/pages/student/Goals';
import Analytics from '@/pages/student/Analytics';
import Report from '@/pages/student/Report';
import Assistant from '@/pages/student/Assistant';
import Challenges from '@/pages/student/Challenges';
import Achievements from '@/pages/student/Achievements';
import Notifications from '@/pages/student/Notifications';
import Settings from '@/pages/student/Settings';
import AdminDashboard from '@/pages/admin/AdminDashboard';
import AdminStudents from '@/pages/admin/AdminStudents';
import AdminChallenges from '@/pages/admin/AdminChallenges';
import AdminAnnouncements from '@/pages/admin/AdminAnnouncements';
import AdminReports from '@/pages/admin/AdminReports';
import { Logo } from '@/components/ui';

function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <Logo />
      <h1 className="text-3xl font-bold">Page not found</h1>
      <p className="max-w-sm text-sm text-slate-500">
        The page you are looking for does not exist or may have moved.
      </p>
      <Link
        to="/"
        className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
      >
        Back to home
      </Link>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/onboarding" element={<Onboarding />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/verify-otp" element={<ConfirmEmail />} />
      <Route path="/confirm-email" element={<ConfirmEmail />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      <Route element={<ProtectedRoute role="student" />}>
        <Route path="/app" element={<AppLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="profile" element={<HealthProfile />} />
          <Route path="tracking" element={<Tracking />} />
          <Route path="goals" element={<Goals />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="report" element={<Report />} />
          <Route path="challenges" element={<Challenges />} />
          <Route path="achievements" element={<Achievements />} />
          <Route path="assistant" element={<Assistant />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="settings" element={<Settings />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute role="admin" />}>
        <Route path="/admin" element={<AppLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="students" element={<AdminStudents />} />
          <Route path="challenges" element={<AdminChallenges />} />
          <Route path="announcements" element={<AdminAnnouncements />} />
          <Route path="reports" element={<AdminReports />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
