import { Link } from 'react-router-dom'
import { initialsFromName } from '../../../utils/borrower'
import {
  assessmentLabel as fileAssessmentLabel,
  customerTitle,
  loanReference,
  productLabel,
  productTypeOf,
  requestedAmountOf,
} from '../../../utils/displayLabels'
import { formatDateTime, formatMoney } from '../../../utils/money'
import { staffNextStep } from '../../../utils/staffNextStep'
import { NextActionCard, PrimaryButton, StatusBadge } from '../../portal/ui'
import { approverLine } from './creditDecision'
import CreditScoreSummary from './CreditScoreSummary'
import OfficerAttentionBanner from './OfficerAttentionBanner'
import { assessmentNotesForDisplay } from './display'

export default function ApplicationHero({
  loan,
  assessment,
  scoringHref = null,
  advisoryScore = null,
  loanId = null,
  canRecommend = false,
  onOpenTab = null,
  attentionItems = [],
  workspace = null,
  creditReview = null,
}) {
  const personal = loan?.application?.personal || {}
  const request = loan?.application?.loanRequest || {}
  const name = customerTitle(loan)
  const product = productLabel(productTypeOf(loan) || request.productType)
  const currency = loan?.currency || 'RWF'
  const reasons = assessmentNotesForDisplay(assessment?.reasons)
  const reference = loanReference(loan)
  const approval = approverLine(loan)
  const next = staffNextStep(loan, { scoringHref, canRecommend, workspace, creditReview })
  const assessmentText = fileAssessmentLabel(loan, assessment)
  const docsSummary =
    loan.documentSummary?.complete === true ? 'All required types uploaded' : 'Check documents'

  const nextAction =
    next?.ctaHref ? (
      <Link to={next.ctaHref}>
        <PrimaryButton type="button">{next.ctaLabel}</PrimaryButton>
      </Link>
    ) : next?.ctaTab && onOpenTab && next.ctaLabel ? (
      <PrimaryButton type="button" onClick={() => onOpenTab(next.ctaTab)}>
        {next.ctaLabel}
      </PrimaryButton>
    ) : null

  return (
    <div className="mb-5 space-y-4">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0F6B4F]">
          Case · {reference}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <h1 className="text-[24px] font-semibold tracking-[-0.04em] text-[#073D2D]">{name || 'Applicant'}</h1>
          <StatusBadge value={loan.status} />
        </div>
        <p className="mt-1 text-[13.5px] text-[#68736C]">
          {product || 'Financing'} · Application #{reference}
        </p>
      </div>

      {approval ? <p className="text-sm font-medium text-[#073D2D]">{approval}</p> : null}

      <OfficerAttentionBanner items={attentionItems} onOpenTab={onOpenTab} />

      {next ? (
        <NextActionCard tone={next.tone} title={next.title} body={next.body} action={nextAction} />
      ) : null}

      <div className="flex flex-wrap items-center gap-4 rounded-[16px] border border-[#E4E9E6] bg-white px-4 py-3.5 shadow-[var(--shadow-quiet)]">
        <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-[#E8F3EE] text-[12px] font-bold text-[#073D2D]">
          {initialsFromName(name)}
        </span>
        <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ['Customer', name],
            ['Phone', personal.primaryPhone || '—'],
            ['Product', product || '—'],
            ['Applied on', formatDateTime(loan.createdAt)],
          ].map(([label, value]) => (
            <div key={label} className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#68736C]">{label}</p>
              <p className="mt-0.5 truncate text-[14px] font-semibold text-[#111814]">{value}</p>
            </div>
          ))}
        </div>
      </div>

      {advisoryScore ? (
        <div className="rounded-[16px] border border-[#E4E9E6] bg-white p-4 text-sm">
          <h2 className="font-semibold">Credit scoring advice</h2>
          <p>{advisoryScore}</p>
          <p className="text-[#68736C]">Staff make the final credit decision.</p>
        </div>
      ) : null}
      {loanId && scoringHref ? (
        <CreditScoreSummary loanId={loanId} scoringHref={scoringHref} />
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ['Requested', formatMoney(requestedAmountOf(loan) ?? request.requestedAmount, currency)],
          [
            'Tenure',
            request.requestedTenureMonths || loan.requestedTenureMonths
              ? `${request.requestedTenureMonths || loan.requestedTenureMonths} months`
              : '—',
          ],
          ['Assessment', assessmentText],
          ['Documents', docsSummary],
        ].map(([label, value]) => (
          <div key={label} className="rounded-[14px] border border-[#E4E9E6] bg-white px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#68736C]">{label}</p>
            <p className="mt-1 truncate text-[15px] font-semibold capitalize tabular-nums text-[#111814]">{value}</p>
          </div>
        ))}
      </div>

      {reasons.length ? (
        <div className="rounded-[14px] border border-[#F0C7C3] bg-[#FDECEC] px-4 py-3">
          <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#B42318]">Risk / assessment notes</p>
          <ul className="mt-1 list-disc pl-5 text-[13.5px] text-[#8F2F28]">
            {reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}
