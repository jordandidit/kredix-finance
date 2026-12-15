/**
 * Offer / Key Fact Statement display helpers (pure — safe for Node tests).
 * The KFS is generated from the same approved terms as the offer, so the offer's field names
 * are read as fallbacks. Nothing is calculated here: missing values stay null.
 */

function first(...values) {
  for (const value of values) {
    if (value !== null && value !== undefined && value !== '') return value
  }
  return null
}

function isApproval(value) {
  const raw = String(value || '').toUpperCase()
  return raw === 'APPROVED' || raw === 'APPROVED_WITH_CONDITIONS'
}

/** Normalised KFS fields for the staff Key Fact Statement card. */
export function keyFactsView(keyFacts) {
  const k = keyFacts || {}
  const rate = first(k.interestRate)
  const unit = first(k.interestRateUnit)
  return {
    principal: first(k.principal, k.loanAmount, k.approvedPrincipal, k.approvedAmount, k.amount),
    interest: first(
      k.interestTypeDisplay,
      k.interestRateDisplay,
      rate !== null ? `${rate}%${unit ? ` ${String(unit).toLowerCase().replace(/_/g, ' ')}` : ''}` : null,
      k.interestCalculationMethod,
    ),
    tenureMonths: first(k.loanTenureMonths, k.tenureMonths, k.tenure, k.termMonths),
    repaymentFrequency: first(k.repaymentFrequency),
    instalment: first(k.regularInstallmentAmount, k.installmentAmount),
    fees: first(k.totalFeesAndCharges, k.totalKnownFees, k.totalFees, k.feesSummary, k.costsDisplay),
    totalCostOfCredit: first(k.totalCostOfCredit),
    totalPayable: first(k.scheduledTotalPayable, k.totalAmountToRepay, k.totalRepayable),
    version: first(k.version, k.termsReference, k.agreementVersion),
    presentedAt: first(k.presentedAt, k.kfsPresentedAt),
    acknowledgedAt: first(k.acknowledgedAt, k.kfsAcknowledgedAt, k.acknowledgementAt),
    acknowledgedBy: first(k.acknowledgedBy, k.acknowledgedByName, k.acknowledgedByUserId),
  }
}

/**
 * Who approved the loan and when, from the best record available:
 * the loan itself, then an APPROVAL review, then the latest approving governance decision.
 * @returns {{ by: string|null, at: string|null, source: 'loan'|'review'|'governance'|null }}
 */
export function approvalRecord({ loan = null, reviews = [], governanceDecisions = [] } = {}) {
  const loanBy = first(loan?.approvedByName, loan?.finalApprovedByName, loan?.approvedBy, loan?.finalApprovedBy)
  const loanAt = first(loan?.approvedAt, loan?.finalApprovedAt)
  if (loanBy) return { by: loanBy, at: loanAt, source: 'loan' }

  // An officer's recommendation is never the approval, even when it recommends approval.
  const review = (Array.isArray(reviews) ? reviews : []).find((item) => {
    const type = String(item?.reviewType || item?.type || '').toUpperCase()
    if (type.includes('RECOMMEND') || type.includes('CREDIT_REVIEW') || item?.recommendation) return false
    return type.includes('APPROV') || isApproval(item?.decision)
  })
  const reviewBy = first(review?.createdByName, review?.reviewerName, review?.officerName, review?.createdBy)
  if (reviewBy) return { by: reviewBy, at: first(review?.createdAt, loanAt), source: 'review' }

  const governance = (Array.isArray(governanceDecisions) ? governanceDecisions : [])
    .filter((item) => isApproval(item?.decision))
    .sort(
      (a, b) =>
        (Date.parse(b?.createdAt || b?.decisionDate || '') || 0) -
        (Date.parse(a?.createdAt || a?.decisionDate || '') || 0),
    )[0]
  if (governance) {
    const body = String(governance.authorityLevel || '').replace(/_/g, ' ').toLowerCase()
    const by = first(governance.decidedByName, governance.createdByName, governance.decidedBy, governance.createdBy)
    return {
      by: by || (body ? body.charAt(0).toUpperCase() + body.slice(1) : null),
      at: first(governance.decisionDate, governance.createdAt, loanAt),
      source: 'governance',
    }
  }
  return { by: null, at: loanAt, source: null }
}

const DECIDED = ['OFFERED', 'READY_TO_DISBURSE', 'DISBURSED', 'ACTIVE', 'OVERDUE', 'PAID', 'EXPIRED', 'DEFAULTED']

/**
 * Approved principal. Once the loan is approved the requested amount is never shown in its place:
 * a missing approved amount returns null so the UI says so.
 */
/** Approved tenure in months (the loan response uses approvedTenureMonths). */
export function approvedTenure(loan) {
  return first(loan?.approvedTenureMonths, loan?.tenureMonths)
}

export function approvedPrincipal(loan) {
  const approved = first(loan?.approvedAmount, loan?.approvedPrincipal, loan?.principal)
  if (approved !== null) return approved
  return DECIDED.includes(String(loan?.status || '').toUpperCase()) ? null : first(loan?.requestedAmount)
}
