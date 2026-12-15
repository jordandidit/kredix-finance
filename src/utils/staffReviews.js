import { humanizeIdentifier } from '../api/errors.js'

export const RETURN_REASON_LIMIT = 2000

export function returnReason(value) {
  if (typeof value !== 'string') return null
  const reason = value.trim()
  return reason && value.length <= RETURN_REASON_LIMIT ? reason : null
}

export function latestCreditReview(loan, reviews = []) {
  if (loan?.currentRecommendation && typeof loan.currentRecommendation === 'object') return loan.currentRecommendation
  if (!Array.isArray(reviews)) return null
  return reviews
    .filter(row =>
      (row.reviewType || row.type) === 'CREDIT_REVIEW' || (!row.reviewType && !row.type && row.recommendation),
    )
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0] || null
}

// A return carries the previous recommendation too. Only a later credit review replaces it.
export function latestReturn(reviews) {
  if (!Array.isArray(reviews)) return null
  const latest = reviews
    .filter(row => ['CREDIT_REVIEW', 'RETURNED_TO_OFFICER'].includes(row.reviewType))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0]
  return latest?.reviewType === 'RETURNED_TO_OFFICER' ? latest : null
}

export function reviewText(review) {
  const type = review.reviewType || review.type
  if (type === 'RETURNED_TO_OFFICER') {
    return `Returned by ${review.reviewerName || 'managing director'}: ${review.notes || ''}`
  }
  return [humanizeIdentifier(type) || 'Review', humanizeIdentifier(review.recommendation || review.decision), review.notes]
    .filter(Boolean).join(' \u00b7 ')
}
