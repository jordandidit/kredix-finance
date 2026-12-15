import { humanizeIdentifier } from '../api/errors.js'
import {
  ASSESSMENT_OUTCOME_LABELS,
  BORROWER_LOAN_STATUS_LABELS,
  FORM_TO_API,
  LOAN_STATUS_LABELS,
  PRODUCT_TYPE_LABELS,
  REPAYMENT_FREQUENCY_LABELS,
  assessmentOutcomeForDisplay,
} from '../constants/lending.js'
import { borrowerDisplayName, borrowerLabel } from './borrower.js'
import { documentLabel as friendlyDocumentLabel } from './documentLabels.js'

const labels = {
  ...PRODUCT_TYPE_LABELS,
  ...REPAYMENT_FREQUENCY_LABELS,
  REQUESTED: 'Requested',
  LEASING_ASSET_QUOTATION: 'Leasing asset quotation',
}

export function enumLabel(value) {
  const raw = String(value ?? '').trim()
  if (Object.hasOwn(labels, raw)) return labels[raw]
  return humanizeIdentifier(raw === raw.toUpperCase() ? raw.toLowerCase() : raw) || '—'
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
  return enumLabel(raw) || '—'
}

/** Loan lifecycle label. audience: 'staff' | 'borrower' */
export function loanStatusLabel(status, audience = 'staff') {
  if (!status) return '—'
  const key = String(status).toUpperCase()
  const map = audience === 'borrower' ? BORROWER_LOAN_STATUS_LABELS : LOAN_STATUS_LABELS
  return map[key] || enumLabel(key)
}

export function assessmentLabel(loan, assessmentOrOutcome) {
  const code = assessmentOutcomeForDisplay(loan, assessmentOrOutcome)
  if (!code) return '—'
  return ASSESSMENT_OUTCOME_LABELS[code] || enumLabel(code)
}

export function documentTypeLabel(value) {
  return friendlyDocumentLabel(value)
}

export function repaymentFrequencyLabel(value) {
  if (!value) return '—'
  return REPAYMENT_FREQUENCY_LABELS[value] || enumLabel(value)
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
