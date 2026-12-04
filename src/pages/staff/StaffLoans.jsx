import { Navigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { canViewAllLoans } from '../../auth/roles'
import { LOAN_BOOK_FILTERS, loanBookFilter } from '../../utils/loanBook'
import StaffLoanList from './StaffLoanList'

export default function StaffLoans() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const selected = loanBookFilter(searchParams.get('status'))
  const select = (value) =>
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      if (value) next.set('status', value)
      else next.delete('status')
      return next
    })

  if (!canViewAllLoans(user)) return <Navigate to="/staff/dashboard" replace />
  return (
    <StaffLoanList
      eyebrow=""
      title="Loan book"
      description="Open a loan to see its repayment schedule and payments."
      defaultFilters={{ sortBy: 'updatedAt', order: 'desc' }}
      statusFilter={{ options: LOAN_BOOK_FILTERS, selected, onChange: select }}
      showRemainingBalance
      loanHref={(loan) => `/staff/loans/${loan.id}`}
    />
  )
}
