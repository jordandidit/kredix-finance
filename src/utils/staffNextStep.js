/**
 * Single case next-step for staff application hero.
 * Advisory only — permissions still gate actual actions.
 */

export function staffNextStep(loan, { scoringHref = null, canRecommend = false } = {}) {
  if (!loan) return null
  const status = String(loan.status || '').toUpperCase()
  const missing = loan.documentSummary?.missing?.length
  const docsIncomplete = loan.documentSummary?.complete === false || missing > 0
  const docsVerified =
    loan.documentSummary?.complete === true &&
    !(Array.isArray(loan.documents) && loan.documents.some((d) => String(d.status || '').toUpperCase() !== 'VERIFIED'))
  const hasRecommendation = Boolean(
    loan.currentRecommendation ||
      loan.currentRecommendationStatus ||
      loan.creditRecommendation,
  )

  if (status === 'AWAITING_BORROWER_INFORMATION') {
    return {
      tone: 'warning',
      title: 'Waiting on borrower',
      body: 'An information request is open. Follow up if documents or answers are overdue.',
    }
  }

  if (status === 'PENDING') {
    if (docsIncomplete) {
      return {
        tone: 'warning',
        title: 'Documents incomplete',
        body: 'Verify what is uploaded, then request missing items or continue appraisal when ready.',
        ctaLabel: 'Open documents',
        ctaTab: 'documents',
      }
    }
    if (!docsIncomplete && !hasRecommendation) {
      return {
        tone: 'success',
        title: 'Documents ready — next step',
        body: scoringHref
          ? 'Documents look complete. Run credit scoring, then submit a recommendation.'
          : canRecommend
            ? 'Documents look complete. Submit a credit recommendation when scoring is done.'
            : 'Documents look complete. Continue appraisal and decision within your authority.',
        ctaLabel: scoringHref ? 'Run credit scoring' : canRecommend ? 'Go to recommendation' : null,
        ctaHref: scoringHref || null,
        ctaTab: !scoringHref && canRecommend ? 'review' : null,
      }
    }
    if (hasRecommendation) {
      return {
        tone: 'info',
        title: 'Recommendation recorded',
        body: 'Escalate to committee or wait for MD decision within your authority.',
        ctaLabel: 'Open decision',
        ctaTab: 'decision',
      }
    }
    return {
      tone: 'info',
      title: 'Ready for review',
      body: 'Finish verification and credit appraisal, then recommend or escalate within your authority.',
      ctaLabel: scoringHref ? 'Run credit scoring' : null,
      ctaHref: scoringHref || null,
    }
  }

  if (status === 'OFFERED') {
    return {
      tone: 'info',
      title: 'Offer outstanding',
      body: 'Waiting for the borrower to review and accept the offer. Acceptance confirms terms — payout is recorded separately.',
    }
  }

  if (status === 'READY_TO_DISBURSE') {
    return {
      tone: 'success',
      title: 'Awaiting payout confirmation',
      body: 'Record disbursement only after the bank transfer has already been made.',
      ctaLabel: 'Open disbursement',
      ctaTab: 'disbursement',
    }
  }

  if (['DISBURSED', 'ACTIVE', 'OVERDUE'].includes(status)) {
    return {
      tone: status === 'OVERDUE' ? 'warning' : 'info',
      title: status === 'OVERDUE' ? 'Overdue on book' : 'On book',
      body: 'Record repayments from verified bank receipts. Amounts follow the loan schedule.',
      ctaLabel: 'Open repayments',
      ctaTab: 'repayments',
    }
  }

  if (status === 'EXPIRED') {
    return {
      tone: 'neutral',
      title: 'Closed file',
      body: 'Offer expired without acceptance.',
    }
  }

  // silence unused until callers pass docsVerified for finer UX
  void docsVerified

  return null
}
