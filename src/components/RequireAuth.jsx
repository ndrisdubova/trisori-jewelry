import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

// Sends visitors who aren't signed in to the login page, then brings them back.
export default function RequireAuth({ children }) {
  const { user, signedOut } = useAuth();
  const location = useLocation();
  if (!user) {
    if (signedOut) return <Navigate to="/" replace />;
    const next = location.pathname + location.search;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }
  return children;
}
