import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { FullPageLoader } from '@/components/ui';
import type { Role } from '@/types';

export function ProtectedRoute({ role }: { role?: Role }) {
  const { session, profile, loading } = useAuth();
  const location = useLocation();

  if (loading) return <FullPageLoader />;

  if (!session || !profile) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (role && profile.role !== role) {
    return <Navigate to={profile.role === 'admin' ? '/admin' : '/app'} replace />;
  }

  return <Outlet />;
}
