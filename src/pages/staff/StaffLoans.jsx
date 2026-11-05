import { Navigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { canViewAllLoans } from '../../auth/roles'
import StaffLoanList from './StaffLoanList'

const BOOK_STATUSES = new Set(['ACTIVE', 'OVERDUE', 'DEFAULTED', 'PAID'])

export default function StaffLoans() {
  const { user } = useAuth()
  const [searchParams] = useSearchParams()
  const statusParam = String(searchParams.get('status') || 'ACTIVE').toUpperCase()
  const lockedStatus = BOOK_STATUSES.has(statusParam) ? statusParam : 'ACTIVE'

  if (!canViewAllLoans(user)) return <Navigate to="/staff/dashboard" replace />
  return (
    <StaffLoanList
      eyebrow=""
      title="Loan book"
      description={
        lockedStatus === 'ACTIVE'
          ? 'Active loans. Open one to see the repayment schedule and payments.'
          : `${lockedStatus.charAt(0)}${lockedStatus.slice(1).toLowerCase()} loans on the book.`
      }
      defaultFilters={{ status: lockedStatus, sortBy: 'updatedAt', order: 'desc' }}
      lockedStatus={lockedStatus}
      loanHref={(loan) => `/staff/loans/${loan.id}`}
      showBookFilters
    />
  )
}
