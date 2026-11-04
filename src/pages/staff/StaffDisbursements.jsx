import { Navigate } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { canDisburse } from '../../auth/roles'
import StaffLoanList from './StaffLoanList'

export default function StaffDisbursements() {
  const { user } = useAuth()
  if (!canDisburse(user)) return <Navigate to="/staff/dashboard" replace />
  return (
    <StaffLoanList
      eyebrow="Disbursement"
      title="Ready to disburse"
      description="Confirm a bank transfer that has already been completed. Kredix finance does not send money from this screen."
      defaultFilters={{ status: 'READY_TO_DISBURSE', sortBy: 'updatedAt', order: 'desc' }}
    />
  )
}
