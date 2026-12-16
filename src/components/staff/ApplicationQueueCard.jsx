import { isRecommendationStale } from '../../utils/staffQueues'
import { Link } from 'react-router-dom'
import { initialsFromName } from '../../utils/borrower'
import {
  assessmentLabel,
  customerTitle,
  loanReference,
  productLabel,
  productTypeOf,
  requestedAmountOf,
} from '../../utils/displayLabels'
import { formatDate, formatMoney } from '../../utils/money'
import { AssessmentBadge, StatusBadge } from '../portal/ui'

export default function ApplicationQueueCard({ loan, to, extra = null }) {
  const name = customerTitle(loan)
  const product = productLabel(productTypeOf(loan))
  const amount = requestedAmountOf(loan)

  return (
    <Link
      to={to}
      className="flex flex-wrap items-center gap-4 rounded-[18px] border border-[#E4E9E6] bg-white p-4 shadow-[0_8px_30px_-24px_rgba(17,24,20,0.16)] transition-shadow hover:shadow-[0_12px_36px_-20px_rgba(17,24,20,0.28)]"
    >
      <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-[#E8F3EE] text-[13px] font-bold text-[#073D2D]">
        {initialsFromName(name)}
      </span>
      <div className="min-w-0 flex-1 max-sm:basis-[calc(100%-64px)]">
        <p className="truncate text-[15px] font-semibold text-[#111814]">{name}</p>
        <p className="mt-0.5 text-[12.5px] text-[#68736C]">
          {loanReference(loan)}
          {product && product !== '—' ? ` · ${product}` : ''}
          {loan.createdAt ? ` · ${formatDate(loan.createdAt)}` : ''}
        </p>
      </div>
      <p className="text-[15px] font-semibold tabular-nums text-[#073D2D]">
        {formatMoney(amount, loan.currency || 'RWF')}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge value={loan.status} />
        {loan.assessmentOutcome ? (
          <span className="sr-only">{assessmentLabel(loan, loan.assessmentOutcome)}</span>
        ) : null}
        {loan.assessmentOutcome ? <AssessmentBadge value={loan.assessmentOutcome} loan={loan} /> : null}
        {loan.status === 'PENDING' && isRecommendationStale(loan) ? (
          <span className="text-sm text-[#7A5B00]">Needs a new recommendation</span>
        ) : null}
        {extra}
      </div>
    </Link>
  )
}
