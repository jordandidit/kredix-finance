import { Navigate } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { canDisburse } from '../../auth/roles'
import StaffLoanList from './StaffLoanList'

/** Only the statuses around payout; "Offer ready" shows what is coming next. */
const DISBURSEMENT_STATUS_OPTIONS = [
  { value: 'READY_TO_DISBURSE', label: 'Accepted, waiting for payout' },
  { value: 'OFFERED', label: 'Offer sent, waiting for the borrower' },
]

export default function StaffDisbursements() {
  const { user } = useAuth()
  if (!canDisburse(user)) return <Navigate to="/staff/dashboard" replace />
  return (
    <StaffLoanList
      eyebrow="Disbursement"
      title="Ready to disburse"
      description="Confirm a payment that has already been completed. Kredix finance does not send money from this screen."
      defaultFilters={{ status: 'READY_TO_DISBURSE', sortBy: 'updatedAt', order: 'desc' }}
      statusOptions={DISBURSEMENT_STATUS_OPTIONS}
      emptyBody="Loans appear here once the borrower accepts their offer. Open one to check payout readiness, then confirm a payment that has already been made."
    />
  )
}
