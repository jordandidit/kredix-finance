import { Navigate, useParams } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { canAppraiseSecurity } from '../../auth/roles'
import CreditScoringStudio from '../../components/staff/review/CreditScoringStudio'

export default function StaffCreditScoringDetail() {
  const { loanId } = useParams()
  const { user } = useAuth()
  const currentUserId = user?.id || user?.userId || null

  if (!canAppraiseSecurity(user)) return <Navigate to="/staff/dashboard" replace />

  return (
    <CreditScoringStudio loanId={loanId} currentUserId={currentUserId} showApplicationLink />
  )
}
