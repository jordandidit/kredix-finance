import {
  ASSESSMENT_OUTCOME_LABELS,
  BORROWER_LOAN_STATUS_LABELS,
  FORM_TO_API,
  LOAN_STATUS_LABELS,
  PRODUCT_TYPE_LABELS,
  REPAYMENT_FREQUENCY_LABELS,
  assessmentOutcomeForDisplay,
} from '../constants/lending'
import { borrowerDisplayName, borrowerLabel } from './borrower'
import { documentLabel as friendlyDocumentLabel } from './documentLabels'

function humanizeToken(value) {
  return String(value || '')
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\w/, (c) => c.toUpperCase())
}

/** Normalize any product key (API enum or form camelCase) to a staff/borrower label. */
export function productLabel(value) {
  if (value == null || value === '') return '—'
  const raw = String(value).trim()
  if (PRODUCT_TYPE_LABELS[raw]) return PRODUCT_TYPE_LABELS[raw]
  const upper = raw.toUpperCase().replace(/[\s-]+/g, '_')
  if (PRODUCT_TYPE_LABELS[upper]) return PRODUCT_TYPE_LABELS[upper]
  const fromForm = FORM_TO_API.productType?.[raw]
  if (fromForm && PRODUCT_TYPE_LABELS[fromForm]) return PRODUCT_TYPE_LABELS[fromForm]
  if (upper === 'OTHER') return 'Other financing'
  return humanizeToken(raw) || '—'
}

/** Loan lifecycle label. audience: 'staff' | 'borrower' */
export function loanStatusLabel(status, audience = 'staff') {
  if (!status) return '—'
  const key = String(status).toUpperCase()
  const map = audience === 'borrower' ? BORROWER_LOAN_STATUS_LABELS : LOAN_STATUS_LABELS
  return map[key] || humanizeToken(key)
}

export function assessmentLabel(loan, assessmentOrOutcome) {
  const code = assessmentOutcomeForDisplay(loan, assessmentOrOutcome)
  if (!code) return '—'
  return ASSESSMENT_OUTCOME_LABELS[code] || humanizeToken(code)
}

export function documentTypeLabel(value) {
  return friendlyDocumentLabel(value)
}

export function repaymentFrequencyLabel(value) {
  if (!value) return '—'
  return REPAYMENT_FREQUENCY_LABELS[value] || humanizeToken(value)
}

/** One place for customer title across queues, heroes, exports. */
export function customerTitle(loan) {
  return borrowerLabel(loan)
}

export function customerNameOrEmpty(loan) {
  return borrowerDisplayName(loan)
}

export function loanReference(loan) {
  return loan?.reference || loan?.loanReference || loan?.id || '—'
}

export function requestedAmountOf(loan) {
  return (
    loan?.requestedAmount ??
    loan?.application?.loanRequest?.requestedAmount ??
    loan?.loanRequest?.requestedAmount ??
    null
  )
}

export function productTypeOf(loan) {
  return (
    loan?.productType ||
    loan?.application?.loanRequest?.productType ||
    loan?.loanRequest?.productType ||
    null
  )
}
