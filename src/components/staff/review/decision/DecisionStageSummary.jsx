import { humanizeIdentifier } from '../../../../api/errors'
import {
  customerTitle,
  loanReference,
  productLabel,
  productTypeOf,
  requestedAmountOf,
} from '../../../../utils/displayLabels'
import { formatMoney } from '../../../../utils/money'
import { StatusBadge } from '../../../portal/ui'

export default function DecisionStageSummary({
  loan,
  creditReview = null,
  scoringSummary = null,
  title,
  body,
}) {
  if (!loan) return null
  const currency = loan.currency || 'RWF'
  const request = loan.application?.loanRequest || {}
  const recommendation =
    typeof loan.currentRecommendation === 'string'
      ? loan.currentRecommendation
      : loan.currentRecommendation?.recommendation ||
        loan.currentRecommendation?.decision ||
        creditReview?.recommendation ||
        creditReview?.decision

  return (
    <div className="rounded-[18px] border border-[#E4E9E6] bg-white p-5 shadow-[0_1px_2px_rgba(7,61,45,0.04)] md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#0F6B4F]">Decision</p>
          <h2 className="mt-1 text-[20px] font-semibold tracking-[-0.03em] text-[#073D2D]">{title}</h2>
          {body ? <p className="mt-1.5 max-w-2xl text-[14px] leading-relaxed text-[#5C6B64]">{body}</p> : null}
        </div>
        <StatusBadge value={loan.status} />
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ['Applicant', customerTitle(loan)],
          ['Reference', loanReference(loan)],
          ['Product', productLabel(productTypeOf(loan) || request.productType)],
          ['Requested', formatMoney(requestedAmountOf(loan) ?? request.requestedAmount, currency)],
          [
            'Officer recommendation',
            recommendation ? humanizeIdentifier(recommendation) : 'Not submitted',
          ],
          ['Risk / scoring', scoringSummary || '—'],
        ].map(([label, value]) => (
          <div key={label} className="rounded-[12px] border border-[#E4E9E6] bg-[#FAFBFA] px-3 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#68736C]">{label}</p>
            <p className="mt-1 text-[14px] font-semibold text-[#111814]">{value || '—'}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
