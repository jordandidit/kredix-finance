import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { isStaffUser } from '../../auth/roles'
import PortalShell from './PortalShell'
import BrandLoader from './BrandLoader'

export default function StaffRoute() {
  const { user, loading, isAuthenticated } = useAuth()

  if (loading) {
    return <BrandLoader fullScreen />
  }

  if (!isAuthenticated) {
    return <Navigate to="/login?next=/staff/dashboard" replace />
  }

  if (!isStaffUser(user)) {
    return <Navigate to="/loans" replace />
  }

  return (
    <PortalShell staff>
      <Outlet />
    </PortalShell>
  )
}
