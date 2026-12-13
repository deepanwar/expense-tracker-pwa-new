import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { FullScreenSpinner } from '../components/FullScreenSpinner'
import { useSession } from './useSession'

/** Route guard: renders child routes only when signed in. */
export function RequireAuth() {
  const { session, loading } = useSession()
  const location = useLocation()

  if (loading) return <FullScreenSpinner />
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <Outlet />
}
