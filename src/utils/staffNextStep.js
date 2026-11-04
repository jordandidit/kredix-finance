/**
 * Single case next-step for staff application hero.
 * Advisory only — permissions still gate actual actions.
 */

export function staffNextStep(loan) {
  if (!loan) return null
  const status = String(loan.status || '').toUpperCase()
  const missing = loan.documentSummary?.missing?.length
  const docsIncomplete = loan.documentSummary?.complete === false || missing > 0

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
      }
    }
    return {
      tone: 'info',
      title: 'Ready for review',
      body: 'Finish verification and credit appraisal, then recommend or escalate within your authority.',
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
    }
  }

  if (['DISBURSED', 'ACTIVE', 'OVERDUE'].includes(status)) {
    return {
      tone: status === 'OVERDUE' ? 'warning' : 'info',
      title: status === 'OVERDUE' ? 'Overdue on book' : 'On book',
      body: 'Record repayments from verified bank receipts. Amounts follow the loan schedule.',
    }
  }

  if (status === 'EXPIRED') {
    return {
      tone: 'neutral',
      title: 'Closed file',
      body: 'Offer expired without acceptance.',
    }
  }

  return null
}
