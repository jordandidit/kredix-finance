import { latestCreditReview } from './staffReviews.js'

/**
 * Decision timeline steps (pure — safe for Node tests).
 * A file heading for decline does not show offer, disbursement or repayment steps.
 */

const OFFERED = ['OFFERED', 'READY_TO_DISBURSE', 'DISBURSED', 'ACTIVE', 'OVERDUE', 'PAID']
const ACCEPTED = ['READY_TO_DISBURSE', 'DISBURSED', 'ACTIVE', 'OVERDUE', 'PAID']
const DISBURSED = ['DISBURSED', 'ACTIVE', 'OVERDUE', 'PAID']
const REPAYING = ['ACTIVE', 'OVERDUE', 'PAID']

function isDeclineValue(value) {
  const raw = String(value || '').toUpperCase()
  return raw.includes('DECLIN') || raw.includes('REJECT')
}

function personOf(record) {
  if (!record || typeof record !== 'object') return null
  return (
    record.reviewerName ||
    record.reviewedByName ||
    record.createdByName ||
    record.referredByName ||
    record.decidedByName ||
    record.decidedBy ||
    record.reviewedBy ||
    record.referredBy ||
    record.createdBy ||
    null
  )
}

function latestOf(list) {
  const items = Array.isArray(list) ? list : []
  if (!items.length) return null
  return [...items].sort(
    (a, b) => (Date.parse(b?.createdAt || b?.decidedAt || '') || 0) - (Date.parse(a?.createdAt || a?.decidedAt || '') || 0),
  )[0]
}

/**
 * @param {object} loan
 * @param {object} [options]
 * @param {object[]} [options.reviews]
 * @param {object|null} [options.assessment]
 * @param {object|null} [options.creditReview] latest CREDIT_REVIEW; excludes returns
 * @param {object|null} [options.committeeReferral]
 * @param {object[]} [options.governanceDecisions]
 * @returns {Array<{id: string, label: string, at: string|null, by: string|null, complete: boolean}>}
 */
export function buildDecisionSteps(
  loan,
  { reviews = [], assessment = null, creditReview = null, committeeReferral = null, governanceDecisions = [] } = {},
) {
  const status = String(loan?.status || '').toUpperCase()
  const review = creditReview || latestCreditReview(loan, reviews)
  const governance = latestOf(governanceDecisions)

  const expiredOrDefaulted = status === 'EXPIRED' || status === 'DEFAULTED'
  const finalDecline =
    status === 'REJECTED' || isDeclineValue(loan?.creditDecision) || isDeclineValue(loan?.decision)
  const recommendedDecline = isDeclineValue(review?.recommendation || review?.decision)
  const offered = OFFERED.includes(status)
  const assessed = Boolean(assessment?.assessedAt || assessment?.outcome)
  const reviewed = Boolean(review) || offered || expiredOrDefaulted || finalDecline

  const steps = [
    { id: 'received', label: 'Application received', at: loan?.createdAt || null, by: null, complete: true },
    {
      id: 'assessed',
      label: assessed ? 'File assessed' : 'Assessment',
      at: assessment?.assessedAt || null,
      by: null,
      complete: assessed || offered || expiredOrDefaulted || finalDecline,
    },
    {
      id: 'review',
      label: review ? (recommendedDecline ? 'Officer recommended decline' : 'Officer recommended approval') : 'Credit review',
      at: review?.createdAt || review?.reviewedAt || review?.decidedAt || null,
      by: personOf(review),
      complete: reviewed,
    },
  ]

  // Referral only appears once the file is in the committee route (or when data shows it happened).
  if (committeeReferral || (status === 'PENDING' && review)) {
    steps.push({
      id: 'referral',
      label: committeeReferral ? 'Referred to credit committee' : 'MD referral',
      at: committeeReferral?.createdAt || committeeReferral?.referredAt || null,
      by: personOf(committeeReferral),
      complete: Boolean(committeeReferral) || offered || finalDecline,
    })
  }

  if (expiredOrDefaulted) {
    steps.push({
      id: 'decision',
      label: status === 'EXPIRED' ? 'Offer expired' : 'Defaulted',
      at: loan?.offeredAt || loan?.approvedAt || loan?.decidedAt || null,
      by: null,
      complete: true,
    })
    return steps
  }

  if (finalDecline) {
    steps.push({
      id: 'decision',
      label: 'Application declined',
      at: loan?.decidedAt || loan?.rejectedAt || governance?.decidedAt || governance?.createdAt || null,
      by: personOf(governance),
      complete: true,
    })
    return steps
  }

  steps.push({
    id: 'decision',
    label: offered ? 'Approved — offer issued' : recommendedDecline ? 'Committee decision' : 'Decision',
    at: loan?.offeredAt || loan?.approvedAt || loan?.decidedAt || null,
    by: personOf(governance),
    complete: offered,
  })

  // A pending file recommended for decline ends at the decision: no offer path is expected.
  if (recommendedDecline && !offered) return steps

  const paid = status === 'PAID'
  steps.push(
    { id: 'accepted', label: 'Offer accepted', at: loan?.acceptedAt || null, by: null, complete: ACCEPTED.includes(status) },
    {
      id: 'disbursed',
      label: 'Disbursed',
      at: loan?.disbursedAt || loan?.disbursement?.disbursedAt || null,
      by: null,
      complete: DISBURSED.includes(status),
    },
    {
      id: 'active',
      label: paid ? 'Paid off' : 'Active',
      at: (paid ? loan?.paidAt || loan?.closedAt : loan?.activatedAt) || null,
      by: null,
      complete: REPAYING.includes(status),
    },
  )
  return steps
}

/** True when nothing more will happen on this file. */
export function isTerminalTimeline(loan, steps) {
  const status = String(loan?.status || '').toUpperCase()
  const last = Array.isArray(steps) ? steps[steps.length - 1] : null
  return ['PAID', 'EXPIRED', 'DEFAULTED', 'REJECTED'].includes(status) || last?.label === 'Application declined'
}
