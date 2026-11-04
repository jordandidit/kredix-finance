/**
 * Present credit decision separately from lifecycle status (FE-GAP-09).
 * Does not invent an APPROVED lifecycle status.
 */
export function creditDecisionLabel(loan) {
  if (!loan) return 'Not provided'
  if (loan.finalDecision) return String(loan.finalDecision)
  if (loan.declineReason || loan.status === 'REJECTED' || loan.status === 'DECLINED') {
    return 'Declined'
  }
  const approvedLifecycle = new Set([
    'OFFERED',
    'READY_TO_DISBURSE',
    'DISBURSED',
    'ACTIVE',
    'OVERDUE',
    'PAID',
    'DEFAULTED',
  ])
  if (approvedLifecycle.has(loan.status)) return 'Approved'
  if (loan.status === 'PENDING' || loan.status === 'INFORMATION_REQUESTED') return 'Pending'
  return 'Not provided'
}

export function approvalReviewSummary(reviews = []) {
  const list = Array.isArray(reviews) ? reviews : []
  const approval = list.find((review) => {
    const type = String(review.reviewType || review.type || '').toUpperCase()
    const decision = String(review.recommendation || review.decision || '').toUpperCase()
    return type.includes('APPROV') || decision.includes('APPROV')
  })
  if (!approval) return null
  return {
    by: approval.reviewedBy || approval.createdBy || approval.actorName || approval.userId || null,
    at: approval.createdAt || approval.reviewedAt || approval.decidedAt || null,
    notes: approval.notes || null,
  }
}
