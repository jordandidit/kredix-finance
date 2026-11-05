import { Link } from 'react-router-dom'
import { humanizeIdentifier } from '../../../api/errors'
import {
  customerTitle,
  documentTypeLabel,
  loanReference,
  productLabel,
  productTypeOf,
  requestedAmountOf,
} from '../../../utils/displayLabels'
import { formatDateTime, formatMoney } from '../../../utils/money'
import { Alert, Card, PrimaryButton, StatusBadge } from '../../portal/ui'

/**
 * Compact MD-focused decision summary — high-signal only.
 */
export default function MdDecisionBrief({
  loan,
  assessment,
  documents = [],
  creditReview,
  committeeReferral,
  scoringHref = null,
  scoringSummary = null,
  onGoApprove,
  onGoReject,
}) {
  if (!loan) return null
  const currency = loan.currency || 'RWF'
  const request = loan.application?.loanRequest || {}
  const missing = loan.documentSummary?.missing || []
  const unverified = documents.filter((doc) => String(doc.status || '').toUpperCase() !== 'VERIFIED')
  const recommendation =
    typeof loan.currentRecommendation === 'string'
      ? loan.currentRecommendation
      : loan.currentRecommendation?.recommendation ||
        loan.currentRecommendation?.decision ||
        creditReview?.recommendation ||
        creditReview?.decision
  const recAmount =
    creditReview?.recommendedAmount ?? loan.currentRecommendation?.recommendedAmount ?? null
  const riskNotes = assessment?.reasons || []

  return (
    <Card className="border-[#0F6B4F]/25 bg-[#F7FBF9]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#0F6B4F]">
            MD decision brief
          </p>
          <h2 className="mt-1 text-[18px] font-semibold tracking-[-0.03em] text-[#073D2D]">
            {customerTitle(loan)}
          </h2>
          <p className="mt-1 text-[13.5px] text-[#68736C]">
            {loanReference(loan)} · {productLabel(productTypeOf(loan) || request.productType)}
          </p>
        </div>
        <StatusBadge value={loan.status} />
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ['Requested', formatMoney(requestedAmountOf(loan) ?? request.requestedAmount, currency)],
          [
            'Tenure',
            request.requestedTenureMonths || loan.requestedTenureMonths
              ? `${request.requestedTenureMonths || loan.requestedTenureMonths} months`
              : '—',
          ],
          [
            'Recommendation',
            recommendation ? humanizeIdentifier(recommendation) : 'Not submitted',
          ],
          [
            'Recommended amount',
            recAmount != null ? formatMoney(recAmount, currency) : '—',
          ],
        ].map(([label, value]) => (
          <div key={label} className="rounded-[12px] border border-[#E4E9E6] bg-white px-3 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#68736C]">{label}</p>
            <p className="mt-1 text-[14.5px] font-semibold text-[#111814]">{value}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <div className="rounded-[12px] border border-[#E4E9E6] bg-white px-3.5 py-3">
          <p className="text-[13px] font-semibold text-[#111814]">Credit scoring</p>
          {scoringSummary ? (
            <p className="mt-1 text-[13.5px] text-[#3D4A44]">{scoringSummary}</p>
          ) : (
            <p className="mt-1 text-[13.5px] text-[#7A5B00]">No scoring result on file yet.</p>
          )}
          {scoringHref ? (
            <Link to={scoringHref} className="mt-2 inline-block text-[13px] font-semibold text-[#0F6B4F] hover:underline">
              Open credit scoring
            </Link>
          ) : null}
        </div>
        <div className="rounded-[12px] border border-[#E4E9E6] bg-white px-3.5 py-3">
          <p className="text-[13px] font-semibold text-[#111814]">Documents</p>
          {missing.length ? (
            <p className="mt-1 text-[13.5px] text-[#B42318]">
              Missing: {missing.map((type) => documentTypeLabel(type)).join(', ')}
            </p>
          ) : unverified.length ? (
            <p className="mt-1 text-[13.5px] text-[#7A5B00]">
              {unverified.length} file{unverified.length === 1 ? '' : 's'} still need verification
            </p>
          ) : (
            <p className="mt-1 text-[13.5px] text-[#0F6B4F]">Required documents look complete</p>
          )}
          {committeeReferral ? (
            <p className="mt-2 text-[12.5px] text-[#3D4A44]">
              Committee referral on file
              {committeeReferral.createdAt ? ` · ${formatDateTime(committeeReferral.createdAt)}` : ''}
            </p>
          ) : null}
        </div>
      </div>

      {riskNotes.length ? (
        <div className="mt-4">
          <Alert tone="error">
            <p className="font-semibold">Risk / assessment flags</p>
            <ul className="mt-1 list-disc pl-5">
              {riskNotes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </Alert>
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        {onGoApprove ? (
          <PrimaryButton type="button" onClick={onGoApprove}>
            Review approve action
          </PrimaryButton>
        ) : null}
        {onGoReject ? (
          <button
            type="button"
            onClick={onGoReject}
            className="inline-flex min-h-12 items-center justify-center rounded-[14px] border border-[#F0C7C3] bg-[#FDECEC] px-5 text-[14.5px] font-semibold text-[#B42318]"
          >
            Review reject action
          </button>
        ) : null}
      </div>
    </Card>
  )
}
