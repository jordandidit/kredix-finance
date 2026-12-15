import { formatDate } from './money.js'

/**
 * Single case next-step for staff application hero.
 * Advisory only — permissions still gate actual actions.
 */

function recommendationDirection(value) {
  const raw = String(value || '').toUpperCase()
  if (!raw) return null
  if (raw.includes('DECLIN') || raw.includes('REJECT')) return 'decline'
  if (raw.includes('APPROV')) return 'approval'
  return null
}

/**
 * "Officer recommended DECLINE on 14 Dec 2026" — what is on file, for every role.
 * @param {object|null} creditReview latest CREDIT_REVIEW
 * @param {object|null} loan used when no review row is loaded
 */
export function recommendationLine(creditReview, loan) {
  const fromLoan =
    typeof loan?.currentRecommendation === 'string'
      ? loan.currentRecommendation
      : loan?.currentRecommendation?.recommendation || loan?.currentRecommendation?.decision
  const direction = recommendationDirection(
    creditReview?.recommendation || creditReview?.decision || fromLoan,
  )
  if (!direction) return null
  const word = direction === 'decline' ? 'DECLINE' : 'APPROVAL'
  const at = creditReview?.createdAt || creditReview?.reviewedAt
  return at ? `Officer recommended ${word} on ${formatDate(at)}.` : `Officer recommended ${word}.`
}

/**
 * @param {object} loan
 * @param {object} [options]
 * @param {object|null} [options.workspace] result of resolveDecisionWorkspace for the signed-in user.
 *   When given, a pending file with a recommendation uses its role-aware next step.
 * @param {object|null} [options.creditReview] latest credit review, for the recommendation line.
 */
export function staffNextStep(
  loan,
  { scoringHref = null, canRecommend = false, workspace = null, creditReview = null } = {},
) {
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
      const line = recommendationLine(creditReview, loan)
      if (workspace && !workspace.showTab) {
        // No decision permissions: state the position, link nowhere the user cannot open.
        return {
          tone: 'info',
          title: 'Recommendation recorded',
          body: [line, 'The file is with management and the credit committee for a decision.'].filter(Boolean).join(' '),
          ctaLabel: null,
          ctaTab: null,
        }
      }
      if (workspace && workspace.nextStepTitle) {
        const actionable = Boolean(workspace.primaryAction)
        return {
          tone: actionable ? 'warning' : 'info',
          title: workspace.nextStepTitle,
          body: [line, workspace.nextStepBody].filter(Boolean).join(' '),
          ctaLabel: workspace.showTab ? (actionable ? 'Open decision' : 'View decision') : null,
          ctaTab: workspace.showTab ? 'decision' : null,
        }
      }
      return {
        tone: 'info',
        title: 'Recommendation recorded',
        body: [line, 'The file is with management for referral and the credit committee for a decision.']
          .filter(Boolean)
          .join(' '),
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
      body: 'Record disbursement only after the payment has already been made.',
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
