import { Navigate } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { canViewAllLoans } from '../../auth/roles'
import StaffLoanList from './StaffLoanList'

export default function StaffApplications() {
  const { user } = useAuth()
  if (!canViewAllLoans(user)) return <Navigate to="/staff/dashboard" replace />
  return (
    <StaffLoanList
      eyebrow=""
      title="Applications"
      description="People who finished applying. Open a file to review, verify documents, and decide next steps."
      defaultFilters={{ sortBy: 'createdAt', order: 'desc' }}
      layout="table"
      showBookFilters={false}
    />
  )
}
