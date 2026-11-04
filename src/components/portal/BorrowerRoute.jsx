import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { homePathFor, isBorrowerUser } from '../../auth/roles'
import BrandLoader from './BrandLoader'

/**
 * Borrower portal routes. Staff-only accounts (Trust Admin without USER) are
 * redirected to the operations console — including /profile → /staff/profile.
 */
export default function BorrowerRoute() {
  const { user, loading, isAuthenticated } = useAuth()
  const location = useLocation()

  if (loading) {
    return <BrandLoader fullScreen />
  }

  if (!isAuthenticated) {
    const next = `${location.pathname}${location.search}`
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />
  }

  if (!isBorrowerUser(user)) {
    if (location.pathname === '/profile' || location.pathname.startsWith('/profile/')) {
      return <Navigate to="/staff/profile" replace />
    }
    return <Navigate to={homePathFor(user)} replace />
  }

  return <Outlet />
}
