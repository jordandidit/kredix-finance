import { Navigate } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { canViewAllLoans } from '../../auth/roles'
import StaffLoanList from './StaffLoanList'

export default function StaffLoans() {
  const { user } = useAuth()
  if (!canViewAllLoans(user)) return <Navigate to="/staff/dashboard" replace />
  return (
    <StaffLoanList
      eyebrow=""
      title="Loan book"
      description="Active loans only. Open one to see the repayment schedule and payments."
      defaultFilters={{ status: 'ACTIVE', sortBy: 'updatedAt', order: 'desc' }}
      lockedStatus="ACTIVE"
      loanHref={(loan) => `/staff/loans/${loan.id}`}
      showBookFilters
    />
  )
}
