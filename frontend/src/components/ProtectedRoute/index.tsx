import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function ProtectedRoute() {
  const { session, isAdmin, loading, error } = useAuth();
  const location = useLocation();
  if (loading) return <div className="admin-state" role="status">Checking administrator access…</div>;
  if (!session) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  if (!isAdmin) return <main className="admin-access"><h1>Access denied</h1><p role="alert">{error ?? 'This account does not have administrator access.'}</p><a href="/">Return to GiftHeaven</a></main>;
  return <Outlet />;
}
