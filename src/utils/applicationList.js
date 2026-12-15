/**
 * Applications list helpers: one status per row, sort keys and the age column.
 * Pure: safe for Node tests.
 */
import { LOAN_STATUS_LABELS, assessmentOutcomeForDisplay } from '../constants/lending.js'
import { hasRecommendation, isRecommendationStale, referralState } from './staffQueues.js'

/** Short file-check wording that doesn't repeat the status ("Pending review" / "Under review"). */
const FILE_CHECK_DETAIL = {
  MORE_INFORMATION_REQUIRED: 'Missing information',
  REVIEW_REQUIRED: 'Needs a closer look',
  READY_FOR_REVIEW: 'File complete',
}

function upper(value) {
  return String(value ?? '').toUpperCase()
}

function stageDetail(loan, referral) {
  if (referralState(loan, referral) === true) return 'With committee'
  if (isRecommendationStale(loan)) return 'Recommendation out of date'
  if (hasRecommendation(loan)) return 'Recommended, awaiting referral'
  return null
}

/**
 * One status for the list: the loan status plus a secondary detail.
 * The file check only matters while the file is open, so later statuses show no detail.
 */
export function applicationStatusSummary(loan, { referral } = {}) {
  const status = upper(loan?.status)
  const label = LOAN_STATUS_LABELS[status] || (status ? status.charAt(0) + status.slice(1).toLowerCase().replace(/_/g, ' ') : '—')
  let detail = null
  if (status === 'PENDING') {
    const stage = stageDetail(loan, referral)
    const outcome = assessmentOutcomeForDisplay(loan, loan?.assessmentOutcome)
    const fileCheck = FILE_CHECK_DETAIL[outcome] || null
    detail = stage && fileCheck && stage !== 'With committee' ? `${fileCheck} · ${stage}` : stage || fileCheck
  } else if (status === 'AWAITING_BORROWER_INFORMATION') {
    detail = loan?.informationResponseReceived ? 'Borrower replied' : 'Waiting on borrower'
  }
  return { status, label, detail }
}

export function receivedAtOf(loan) {
  return loan?.createdAt || loan?.submittedAt || loan?.applicationDate || null
}

/**
 * Sort options for the Applications list. `sortBy`/`order` go to the server; `key`/`keyOrder`
 * order the rows in the browser. The API returns 500 for sortBy=requestedAmount (seen live,
 * 2026-12-15), so amount sorts ask the server for newest first and sort the loaded page.
 */
export const APPLICATION_SORTS = [
  { value: 'newest', label: 'Newest first', sortBy: 'createdAt', order: 'desc', key: 'received', keyOrder: 'desc' },
  { value: 'oldest', label: 'Oldest first (age)', sortBy: 'createdAt', order: 'asc', key: 'received', keyOrder: 'asc' },
  { value: 'amount-desc', label: 'Amount: high to low (this page)', sortBy: 'createdAt', order: 'desc', key: 'amount', keyOrder: 'desc' },
  { value: 'amount-asc', label: 'Amount: low to high (this page)', sortBy: 'createdAt', order: 'desc', key: 'amount', keyOrder: 'asc' },
]

export function applicationSort(value) {
  return APPLICATION_SORTS.find((item) => item.value === value) || APPLICATION_SORTS[0]
}

function amountOf(loan) {
  const value = loan?.requestedAmount ?? loan?.amount ?? loan?.application?.loanRequest?.requestedAmount
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

/**
 * Sorts a page of loans in the browser, in the same order the server would.
 * Rows without a value go last.
 */
export function sortLoans(loans, sortValue) {
  const sort = applicationSort(sortValue)
  const list = Array.isArray(loans) ? [...loans] : []
  const keyOf = sort.key === 'amount' ? amountOf : (loan) => Date.parse(receivedAtOf(loan) ?? '')
  const dir = sort.keyOrder === 'asc' ? 1 : -1
  return list.sort((a, b) => {
    const ka = keyOf(a)
    const kb = keyOf(b)
    const va = ka == null || Number.isNaN(ka)
    const vb = kb == null || Number.isNaN(kb)
    if (va && vb) return 0
    if (va) return 1
    if (vb) return -1
    return (ka - kb) * dir
  })
}
