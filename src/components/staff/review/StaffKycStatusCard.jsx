import { useEffect, useState } from 'react'
import { messageFromError } from '../../../api/errors'
import { getKycStatusForUser } from '../../../services/kycService'
import {
  flattenKycFields,
  kycFailureMessage,
  kycStatusHeadline,
  kycVerifiedFromPayload,
  normalizeKycStatus,
} from '../../../utils/kycDisplay'
import { Alert, Card, DefinitionList } from '../../portal/ui'

/**
 * Staff view of borrower KYC via GET /api/auth/kyc/status/{userId}
 * (own record or VIEW_USERS). Didit-backed; UNDER_REVIEW is not verified.
 */
export default function StaffKycStatusCard({ userId }) {
  const [payload, setPayload] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!userId) {
      setPayload(null)
      return undefined
    }
    let cancelled = false
    setLoading(true)
    setError('')
    getKycStatusForUser(userId)
      .then((data) => {
        if (!cancelled) setPayload(data)
      })
      .catch((err) => {
        if (!cancelled) {
          setPayload(null)
          if (err?.status === 403) setError('')
          else setError(messageFromError(err, 'Could not load borrower KYC status.'))
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [userId])

  if (!userId) return null
  if (!payload && !loading && !error) return null

  const fields = flattenKycFields(payload)
  const statusKey = normalizeKycStatus(payload)
  const headline = kycVerifiedFromPayload(payload)
    ? 'Verified'
    : kycStatusHeadline(payload) || (loading ? 'Loading…' : 'Not loaded')
  const failed = statusKey === 'FAILED'
  const underReview = statusKey === 'UNDER_REVIEW' || statusKey === 'IN_REVIEW'

  return (
    <Card>
      <h2 className="text-[16px] font-semibold">Borrower identity</h2>
      <p className="mt-1 text-[13px] text-[#68736C]">
        Verification status for this applicant
        {payload?.provider ? ` · ${payload.provider}` : ''}.
      </p>
      <p className="mt-3 text-[18px] font-semibold tracking-[-0.02em]">{headline}</p>
      {underReview ? (
        <p className="mt-2 text-[13.5px] text-[#68736C]">
          Documents are under review. This does not count as verified yet.
        </p>
      ) : null}
      {failed ? (
        <div className="mt-3">
          <Alert tone="warning">{kycFailureMessage(payload?.resultCode)}</Alert>
        </div>
      ) : null}
      {error ? (
        <div className="mt-3">
          <Alert>{error}</Alert>
        </div>
      ) : null}
      {fields.length ? (
        <div className="mt-4">
          <DefinitionList items={fields} />
        </div>
      ) : !loading && !error ? (
        <p className="mt-3 text-[14.5px] text-[#68736C]">No identity details to show yet.</p>
      ) : null}
    </Card>
  )
}
