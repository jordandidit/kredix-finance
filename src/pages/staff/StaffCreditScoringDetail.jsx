import { Navigate, useParams, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { canAppraiseSecurity, canRecommend } from '../../auth/roles'
import CreditScoringStudio from '../../components/staff/review/CreditScoringStudio'

export default function StaffCreditScoringDetail() {
  const { loanId } = useParams()
  const { user } = useAuth()
  const [searchParams] = useSearchParams()
  const currentUserId = user?.id || user?.userId || null
  // `?field=<path>` opens the appraisal facts at that field (used by the alternative-offers panel).
  const openFactsField = searchParams.get('field')

  if (!canAppraiseSecurity(user)) return <Navigate to="/staff/dashboard" replace />

  return (
    <CreditScoringStudio
      loanId={loanId}
      currentUserId={currentUserId}
      showApplicationLink
      openFactsField={openFactsField}
      canRecommend={canRecommend(user)}
    />
  )
}
