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
  if (isRecommendationStale(loan)) return 'Needs a new recommendation'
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

export const APPLICATION_SORTS = [
  { value: 'newest', label: 'Newest first', sortBy: 'createdAt', order: 'desc' },
  { value: 'oldest', label: 'Oldest first (age)', sortBy: 'createdAt', order: 'asc' },
  { value: 'amount-desc', label: 'Amount: high to low', sortBy: 'principal', order: 'desc' },
  { value: 'amount-asc', label: 'Amount: low to high', sortBy: 'principal', order: 'asc' },
]

export function applicationSort(value) {
  return APPLICATION_SORTS.find((item) => item.value === value) || APPLICATION_SORTS[0]
}
