import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute({ role }) {
  const { user } = useAuth();
  const loginPath = role === 'admin' ? '/admin-login' : role === 'student' ? '/student-login' : '/parent-login';
  if (!user) return <Navigate to={loginPath} replace />;
  if (role && user.role !== role) return <Navigate to={loginPath} replace />;
  return <Outlet />;
}
