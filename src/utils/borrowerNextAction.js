/**
 * Derive the borrower's single most important next action from server loan status.
 * Never invents ETA, queue position, or approval promises.
 */

export function borrowerNextAction(loan) {
  if (!loan) return null
  const status = String(loan.status || '').toUpperCase()
  const id = loan.id

  if (status === 'AWAITING_BORROWER_INFORMATION') {
    return {
      tone: 'warning',
      title: 'We need a little more information',
      body:
        loan.informationRequestMessage ||
        'Your loan officer asked for more details or documents. Respond from the documents page.',
      cta: 'Respond now',
      to: `/loans/${id}/documents`,
    }
  }

  if (status === 'OFFERED') {
    return {
      tone: 'info',
      title: 'Your offer is ready to review',
      body: 'Review the terms carefully. Accepting confirms the offer — money is sent separately afterward.',
      cta: 'Review your offer',
      to: `/loans/${id}/agreement`,
    }
  }

  if (status === 'READY_TO_DISBURSE') {
    return {
      tone: 'success',
      title: 'Offer accepted — payout in progress',
      body: 'Kredix will transfer the funds and update your loan when the payment is complete. Nothing more is needed from you here.',
      cta: 'View application',
      to: `/loans/${id}`,
    }
  }

  if (status === 'PENDING') {
    const missing = loan.documentSummary?.missing?.length
    if (missing) {
      return {
        tone: 'warning',
        title: 'Add missing documents while we review',
        body: 'Your application is under review. You can still upload documents that are marked missing.',
        cta: 'Open documents',
        to: `/loans/${id}/documents`,
      }
    }
    return {
      tone: 'info',
      title: 'Under review',
      body: 'Kredix staff are reviewing your application. We will ask if anything else is needed.',
    }
  }

  if (['DISBURSED', 'ACTIVE', 'OVERDUE'].includes(status)) {
    return {
      tone: status === 'OVERDUE' ? 'warning' : 'success',
      title: status === 'OVERDUE' ? 'A payment appears overdue' : 'View your repayment schedule',
      body: 'Pay through the bank details Kredix shared with you. Your schedule updates when payments are confirmed.',
      cta: 'Open schedule',
      to: `/loans/${id}/repayments`,
    }
  }

  if (status === 'EXPIRED') {
    return {
      tone: 'warning',
      title: 'This offer expired',
      body: 'The offer is no longer available to accept. Contact Kredix if you still need financing.',
      cta: 'View details',
      to: `/loans/${id}`,
    }
  }

  return null
}

/** Rank loans so actionable ones surface first. */
export function sortLoansByActionPriority(loans) {
  const weight = (status) => {
    switch (String(status || '').toUpperCase()) {
      case 'AWAITING_BORROWER_INFORMATION':
        return 0
      case 'OFFERED':
        return 1
      case 'OVERDUE':
        return 2
      case 'READY_TO_DISBURSE':
        return 3
      case 'PENDING':
        return 4
      case 'ACTIVE':
      case 'DISBURSED':
        return 5
      default:
        return 6
    }
  }
  return [...(loans || [])].sort((a, b) => weight(a.status) - weight(b.status))
}

export function isPostOfferLoan(status) {
  return ['READY_TO_DISBURSE', 'DISBURSED', 'ACTIVE', 'OVERDUE', 'DEFAULTED', 'PAID'].includes(
    String(status || '').toUpperCase(),
  )
}
