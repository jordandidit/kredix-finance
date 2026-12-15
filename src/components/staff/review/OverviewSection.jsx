import { maskId } from '../../../utils/maskId.js'
import { useState } from 'react'
import {
  AlertTriangle,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  IdCard,
  Phone,
  UserRound,
  Wallet,
} from 'lucide-react'
import { DISBURSEMENT_METHOD_LABELS, LOAN_STATUS_LABELS } from '../../../constants/lending'
import { borrowerDisplayName } from '../../../utils/borrower'
import {
  productLabel,
  productTypeOf,
  repaymentFrequencyLabel,
  requestedAmountOf,
} from '../../../utils/displayLabels'
import { formatDate, formatDateTime, formatMoney } from '../../../utils/money'
import { Card, DefinitionList } from '../../portal/ui'
import { approvalReviewSummary, creditDecisionLabel } from './creditDecision'
import DecisionTimeline from './DecisionTimeline'
import { assessmentNotesForDisplay, labelMap, valueOrMissing } from './display'
import { EMPLOYMENT_STATUS_LABELS, GENDER_LABELS, MARITAL_STATUS_LABELS } from './labels'

function residenceLine(personal = {}) {
  const parts = [
    personal.residenceVillage,
    personal.residenceCell,
    personal.residenceSector,
    personal.residenceDistrict,
    personal.residenceProvince,
  ].filter(Boolean)
  return parts.length ? parts.join(', ') : null
}

function sumLiabilities(liabilities, key) {
  return liabilities.reduce((total, row) => {
    const amount = Number(row?.[key])
    return Number.isFinite(amount) ? total + amount : total
  }, 0)
}

function tenureLabel(months) {
  const n = Number(months)
  if (!Number.isFinite(n) || n <= 0) return null
  if (n >= 12) {
    const years = Math.round((n / 12) * 10) / 10
    return `${years} year${years === 1 ? '' : 's'}`
  }
  return `${n} month${n === 1 ? '' : 's'}`
}

function InfoRow({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-3 py-2">
      <Icon className="mt-0.5 size-4 shrink-0 text-[#0F6B4F]" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-[11.5px] text-[#68736C]">{label}</p>
        <p className="truncate text-[14px] font-semibold text-[#111814]">{value}</p>
      </div>
    </div>
  )
}

const SUBTABS = [
  ['snapshot', 'Snapshot'],
  ['applicant', 'Applicant'],
  ['financing', 'Financing'],
  ['employment', 'Employment'],
]

export default function OverviewSection({ loan, reviews = [], assessment = null }) {
  const [revealedFor, setRevealedFor] = useState(null)
  const identity = loan.application?.personal?.nationalIdOrPassport || loan.application?.personal?.nationalId
  const visible = revealedFor === loan?.id && loan?.id != null
  const idDisplay = identity ? (
    <>
      {visible ? identity : maskId(identity)}
      <button type="button" className="ml-2 text-sm text-[#0F6B4F] underline"
        onClick={() => setRevealedFor(visible ? null : loan.id)}>
        {visible ? 'Hide' : 'Show'}
      </button>
    </>
  ) : '—'
  const [pane, setPane] = useState('snapshot')
  const personal = loan.application?.personal || {}
  const loanRequest = loan.application?.loanRequest || {}
  const employment = loan.application?.employment || {}
  const financial = loan.application?.financialPosition || {}
  const liabilities = Array.isArray(loan.application?.existingLiabilities)
    ? loan.application.existingLiabilities
    : []
  const currency = loan.currency || 'RWF'
  const approval = approvalReviewSummary(reviews)
  const existingOutstanding = sumLiabilities(liabilities, 'outstandingBalance') || sumLiabilities(liabilities, 'outstandingAmount')
  const monthlyIncome =
    assessment?.totalMonthlyIncome ?? financial.monthlySalaryOrBusinessIncome ?? employment.averageMonthlyIncome
  const flags = []
  if (
    assessment?.outcome === 'MORE_INFORMATION_REQUIRED' &&
    (loan.status === 'PENDING' || loan.status === 'AWAITING_BORROWER_INFORMATION')
  ) {
    flags.push({
      tone: 'warning',
      title: 'More information required',
      body: 'Assessment is waiting on additional facts before a decision.',
    })
  }
  if (assessment?.crbStatus && !['CLEAR', 'NOT_CHECKED', 'PENDING'].includes(String(assessment.crbStatus).toUpperCase())) {
    flags.push({
      tone: 'danger',
      title: `CRB: ${String(assessment.crbStatus).replaceAll('_', ' ')}`,
      body: 'Bureau status needs a closer look before recommendation.',
    })
  }
  if (loan.documentSummary?.complete === false) {
    flags.push({
      tone: 'warning',
      title: 'Document package incomplete',
      body: 'Required files are still missing or unverified.',
    })
  }
  assessmentNotesForDisplay(assessment?.reasons).forEach((reason) => {
    flags.push({ tone: 'warning', title: reason, body: null })
  })

  return (
    <div className="space-y-4">
      <div className="flex gap-1 overflow-x-auto border-b border-[#E4E9E6]">
        {SUBTABS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`border-b-2 px-3 py-2.5 text-[13.5px] font-medium ${
              pane === id ? 'border-[#0F6B4F] text-[#073D2D]' : 'border-transparent text-[#68736C]'
            }`}
            onClick={() => setPane(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {pane === 'snapshot' ? (
        <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
          <Card>
            <h2 className="text-[15px] font-semibold">Applicant information</h2>
            <div className="mt-2 divide-y divide-[#EEF2F0]">
              <InfoRow
                icon={UserRound}
                label="Full name"
                value={valueOrMissing(borrowerDisplayName(loan) || personal.fullName)}
              />
              <InfoRow icon={Phone} label="Phone number" value={valueOrMissing(personal.primaryPhone)} />
              <InfoRow icon={IdCard} label="National ID" value={idDisplay} />
              <InfoRow icon={Calendar} label="Date of birth" value={formatDate(personal.dateOfBirth)} />
            </div>
          </Card>

          <Card>
            <h2 className="text-[15px] font-semibold">Financial summary</h2>
            <div className="mt-2 divide-y divide-[#EEF2F0]">
              <InfoRow
                icon={Wallet}
                label="Monthly income"
                value={valueOrMissing(monthlyIncome, (v) => formatMoney(v, currency))}
              />
              <InfoRow
                icon={Building2}
                label="Existing loans"
                value={
                  liabilities.length
                    ? `${liabilities.length} · ${formatMoney(existingOutstanding, currency)}`
                    : valueOrMissing(financial.monthlyExistingLoanRepayments, (v) => formatMoney(v, currency))
                }
              />
              <InfoRow
                icon={Briefcase}
                label="Employment"
                value={labelMap(EMPLOYMENT_STATUS_LABELS, employment.employmentStatus)}
              />
              <InfoRow
                icon={Calendar}
                label="Time in role"
                value={valueOrMissing(tenureLabel(employment.employmentOrBusinessDurationMonths))}
              />
            </div>
          </Card>

          <Card>
            <h2 className="text-[15px] font-semibold">Risk flags</h2>
            {flags.length === 0 ? (
              <div className="mt-4 flex items-start gap-2 rounded-[14px] bg-[#E9F8EF] px-3 py-3">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#0F6B4F]" aria-hidden />
                <div>
                  <p className="text-[14px] font-semibold text-[#0F6B4F]">No critical risk flags</p>
                  <p className="mt-1 text-[13px] leading-relaxed text-[#3D4A44]">
                    No CRB, document, or assessment warnings were returned for this file.
                  </p>
                </div>
              </div>
            ) : (
              <ul className="mt-3 space-y-2">
                {flags.map((flag) => (
                  <li key={`${flag.title}-${flag.body || ''}`} className="flex items-start gap-2">
                    <AlertTriangle
                      className={`mt-0.5 size-4 shrink-0 ${
                        flag.tone === 'danger' ? 'text-[#B42318]' : 'text-[#C5A35A]'
                      }`}
                      aria-hidden
                    />
                    <div>
                      <p className="text-[13.5px] font-semibold text-[#111814]">{flag.title}</p>
                      {flag.body ? <p className="text-[12.5px] text-[#68736C]">{flag.body}</p> : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <h2 className="text-[15px] font-semibold">Decision history</h2>
            <div className="mt-4">
              <DecisionTimeline loan={loan} reviews={reviews} assessment={assessment} />
            </div>
          </Card>
        </div>
      ) : null}

      {pane === 'applicant' ? (
        <Card>
          <h2 className="text-[16px] font-semibold">Applicant</h2>
          <div className="mt-4">
            <DefinitionList
              items={[
                { label: 'Full name', value: valueOrMissing(borrowerDisplayName(loan) || personal.fullName) },
                { label: 'Gender', value: labelMap(GENDER_LABELS, personal.gender) },
                { label: 'Date of birth', value: formatDate(personal.dateOfBirth) },
                { label: 'Nationality', value: valueOrMissing(personal.nationality) },
                { label: 'Marital status', value: labelMap(MARITAL_STATUS_LABELS, personal.maritalStatus) },
                { label: 'National ID / passport', value: idDisplay },
                { label: 'TIN', value: valueOrMissing(personal.tinNumber) },
                { label: 'Primary phone', value: valueOrMissing(personal.primaryPhone) },
                { label: 'Secondary phone', value: valueOrMissing(personal.secondaryPhone) },
                { label: 'Email', value: valueOrMissing(personal.email) },
                { label: 'Residence', value: valueOrMissing(residenceLine(personal)), wide: true },
                { label: 'Years at residence', value: valueOrMissing(personal.yearsAtCurrentResidence) },
              ]}
            />
          </div>
        </Card>
      ) : null}

      {pane === 'financing' ? (
        <Card>
          <h2 className="text-[16px] font-semibold">Requested financing</h2>
          <div className="mt-4">
            <DefinitionList
              items={[
                { label: 'Credit decision', value: creditDecisionLabel(loan) },
                { label: 'Loan status', value: labelMap(LOAN_STATUS_LABELS, loan.status) },
                {
                  label: 'Requested amount',
                  value: valueOrMissing(requestedAmountOf(loan) ?? loanRequest.requestedAmount, (v) =>
                    formatMoney(v, currency),
                  ),
                },
                { label: 'Purpose', value: valueOrMissing(loanRequest.purpose), wide: true },
                {
                  label: 'Product',
                  value: valueOrMissing(productLabel(productTypeOf(loan) || loanRequest.productType)),
                },
                {
                  label: 'Tenure',
                  value: valueOrMissing(
                    loanRequest.requestedTenureMonths ?? loan.requestedTenureMonths,
                    (v) => `${v} months`,
                  ),
                },
                {
                  label: 'Repayment frequency',
                  value: valueOrMissing(repaymentFrequencyLabel(loanRequest.repaymentFrequency)),
                },
                {
                  label: 'Preferred disbursement',
                  value: labelMap(DISBURSEMENT_METHOD_LABELS, loanRequest.disbursementMethod),
                },
                { label: 'Disbursement destination', value: valueOrMissing(loanRequest.disbursementDestination) },
                ...(loanRequest.disbursementMethod === 'MOBILE_MONEY'
                  ? []
                  : [{ label: 'Bank', value: valueOrMissing(loanRequest.disbursementBankName) }]),
                { label: 'Account name', value: valueOrMissing(loanRequest.disbursementAccountHolderName) },
                {
                  label: 'Requested principal',
                  value: valueOrMissing(
                    loan.requestedAmount ?? loan.application?.loanRequest?.requestedAmount ?? loan.principal,
                    (v) => formatMoney(v, currency),
                  ),
                },
                { label: 'Interest rate', value: valueOrMissing(loan.interestRate, (v) => `${v}%`) },
                {
                  label: 'Outstanding',
                  value: valueOrMissing(loan.outstandingBalance ?? loan.outstandingTotal, (v) =>
                    formatMoney(v, currency),
                  ),
                },
                ...(approval
                  ? [
                      { label: 'Approved by', value: valueOrMissing(approval.by) },
                      { label: 'Approved at', value: valueOrMissing(approval.at, formatDateTime) },
                    ]
                  : []),
              ]}
            />
          </div>
        </Card>
      ) : null}

      {pane === 'employment' ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <h2 className="text-[16px] font-semibold">Employment / business</h2>
            <div className="mt-4">
              <DefinitionList
                items={[
                  { label: 'Status', value: labelMap(EMPLOYMENT_STATUS_LABELS, employment.employmentStatus) },
                  { label: 'Employer / business', value: valueOrMissing(employment.employerOrBusinessName) },
                  { label: 'Position / activity', value: valueOrMissing(employment.positionOrBusinessActivity) },
                  {
                    label: 'Duration',
                    value: valueOrMissing(tenureLabel(employment.employmentOrBusinessDurationMonths)),
                  },
                  {
                    label: 'Average monthly income',
                    value: valueOrMissing(employment.averageMonthlyIncome, (v) => formatMoney(v, currency)),
                  },
                  {
                    label: 'Other monthly income',
                    value: valueOrMissing(employment.otherMonthlyIncome, (v) => formatMoney(v, currency)),
                  },
                ]}
              />
            </div>
          </Card>
          <Card>
            <h2 className="text-[16px] font-semibold">Declared cash flow</h2>
            <div className="mt-4">
              <DefinitionList
                items={[
                  {
                    label: 'Salary / business income',
                    value: valueOrMissing(financial.monthlySalaryOrBusinessIncome, (v) => formatMoney(v, currency)),
                  },
                  {
                    label: 'Existing loan repayments',
                    value: valueOrMissing(financial.monthlyExistingLoanRepayments, (v) => formatMoney(v, currency)),
                  },
                  {
                    label: 'Disposable income',
                    value: valueOrMissing(assessment?.disposableIncome, (v) => formatMoney(v, currency)),
                  },
                  {
                    label: 'Expected installment',
                    value: valueOrMissing(assessment?.expectedInstallment, (v) => formatMoney(v, currency)),
                  },
                ]}
              />
            </div>
          </Card>
        </div>
      ) : null}
    </div>
  )
}
