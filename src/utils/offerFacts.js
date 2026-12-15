import { payoutDetails } from './payoutDetails.js'
import { enumLabel } from './displayLabels.js'

export function agreementLabel(status) {
  return status === 'GENERATED' ? 'Ready to sign' : enumLabel(status)
}

export function acknowledged(k) {
  return Boolean(k?.kfsAcknowledgedAt || k?.acknowledgedAt || k?.kfsStatus === 'ACKNOWLEDGED' || k?.status === 'ACKNOWLEDGED')
}

export function acceptGate({ loan, keyFacts, agreement, agreementOpened }) {
  let reason = ''
  if (loan?.status !== 'OFFERED') reason = 'No offer awaiting acceptance.'
  else if (!acknowledged(keyFacts)) reason = 'Acknowledge the key facts first.'
  else if ((agreement?.version != null && keyFacts?.agreementVersion != null &&
      String(agreement.version) !== String(keyFacts.agreementVersion)) ||
      (agreement?.termsHash && keyFacts?.termsHash && agreement.termsHash !== keyFacts.termsHash)) {
    reason = 'Agreement changed. Reload the offer.'
  } else if (!(agreementOpened || agreement?.borrowerOpenedAt || agreement?.openedAt || keyFacts?.agreementOpenedAt)) {
    reason = 'Open the agreement first.'
  }
  return { canAccept: !reason, reason }
}

// Only remember the revision. Never persist the agreement body or borrower data.
export function reviewKey(loanId, version, hash) {
  return loanId && version != null && hash ? 'kredix.review.' + JSON.stringify([loanId, version, hash]) : null
}

export function reviewedInTab(key, record = false) {
  if (!key) return false
  try {
    if (record) sessionStorage.setItem(key, 'opened')
    return sessionStorage.getItem(key) === 'opened'
  } catch {
    return false
  }
}

// LoanAgreementResponse.terms can be a nested snapshot of the approved terms.
// Keep server values intact, including zero fees and false flags.
function termLines(value, depth = 0) {
  if (value == null) return []
  if (typeof value !== 'object') {
    return String(value).trim() ? [String(value)] : []
  }
  return Object.entries(value).flatMap(([key, child]) => {
    const lines = termLines(child, depth + 1)
    if (!lines.length) return []
    const label = Array.isArray(value) ? `Item ${Number(key) + 1}` :
      key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/_/g, ' ').replace(/^./, c => c.toUpperCase())
    const heading = '  '.repeat(depth) + label
    return typeof child === 'object' ? [heading, ...lines] : [`${heading}: ${lines[0]}`]
  })
}

export function agreementText(...sources) {
  for (const item of sources) {
    for (const value of [item?.agreementText, item?.termsText, item?.agreementTerms, item?.terms]) {
      if (typeof value === 'string' && value.trim()) return value
      if (value && typeof value === 'object') {
        const text = termLines(value).join('\n')
        if (text) return text
      }
    }
  }
  return ''
}

/**
 * Offer / Key Fact Statement display helpers (pure — safe for Node tests).
 * The KFS is generated from the same approved terms as the offer, so the offer's field names
 * are read as fallbacks. Derived amounts require numeric inputs.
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
  const principal = first(k.approvedPrincipal, k.approvedAmount, k.principal, k.loanAmount)
  const feeTotal = first(k.totalKnownFees, k.totalFeesAndCharges, k.totalFees)
  const fees = feeTotal ?? (Array.isArray(k.fees) && !k.fees.length ? 0 : null)
  const total = first(k.totalAmountToRepay, k.scheduledTotalPayable, k.totalRepayable)
  const numeric = n => (typeof n === 'number' || typeof n === 'string') && String(n).trim() && Number.isFinite(Number(n))
  const monthly = first(k.monthlyRate, ['PERCENT_PER_MONTH', 'MONTHLY', 'PER_MONTH'].includes(unit) ? rate : null)
  const payout = k.payoutDetails || {}
  const destination = payout.disbursementDestination || payout.accountNumber || payout.accountMask || payout.destinationAccountMasked ||
    payoutDetails({}, k.application?.loanRequest || k.loanRequest || k).accountMask
  const dates = Array.isArray(k.schedule) ? k.schedule.map(row => row.dueDate).filter(Boolean).sort() : []
  return {
    knownFees: fees,
    totalInterest: [total, principal, fees].every(numeric) ? total - principal - fees : null,
    annualRateNominal: numeric(monthly) ? Number((monthly * 12).toFixed(8)) : null,
    firstDueDate: first(k.firstDueDate, k.firstPaymentDate, dates[0], k.nextPaymentDate),
    payoutAccount: destination ? '****' + String(destination).slice(-4) : null,
    latePaymentTerms: first(k.latePaymentTerms, k.penaltyTerms),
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
    totalCostOfCredit: [k.totalInterestPayable, k.totalFeesAndCharges].every(numeric)
      ? Number(k.totalInterestPayable) + Number(k.totalFeesAndCharges)
      : null,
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
  const loanBy = first(loan?.approvedByName, loan?.approvedBy, loan?.finalApprovedByName, loan?.finalApprovedBy)
  const loanAt = first(loan?.approvedAt, loan?.finalApprovedAt)
  if (loanBy) return { by: loanBy, at: loanAt, source: 'loan' }
  if (loan && 'approvedBy' in loan) return { by: null, at: loanAt, source: null }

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
