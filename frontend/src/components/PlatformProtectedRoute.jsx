import { Navigate, Outlet } from 'react-router-dom';
import { usePlatformAuth } from '../context/PlatformAuthContext';

export default function PlatformProtectedRoute() {
  const { user, loading } = usePlatformAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-gray-500">
        Chargement...
      </div>
    );
  }

  if (!user || user.role !== 'super_admin') {
    return <Navigate to="/platform/login" replace />;
  }

  return <Outlet />;
}
