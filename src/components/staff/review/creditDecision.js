import { formatDate } from '../../../utils/money.js'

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

export function approverLine(loan) {
  const by = loan?.approvedByName || loan?.approvedBy
  return by ? `Approved by ${by}${loan.approvedAt ? ' on ' + formatDate(loan.approvedAt) : ''}` : null
}
