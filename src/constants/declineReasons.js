/** Decline reason categories for POST .../reject (KREDIX-DECLINE-REASON-01). */

export const DECLINE_REASON_CATEGORIES = [
  'REPAYMENT_CAPACITY',
  'CREDIT_HISTORY',
  'INCOME',
  'SECURITY',
  'INCOMPLETE_INFORMATION',
  'OTHER',
]

export const DECLINE_REASON_OPTIONS = [
  {
    value: 'REPAYMENT_CAPACITY',
    label: 'Repayment capacity',
    borrowerWording:
      'Based on the income and expenses you shared, the repayment on the amount and period you asked for would take up too much of your monthly income. You are welcome to contact us to discuss a smaller amount or a different repayment period.',
  },
  {
    value: 'CREDIT_HISTORY',
    label: 'Credit history',
    borrowerWording:
      'Your credit bureau report shows a current default, a written-off loan, or a payment more than 90 days late. We can look at a new application once this is resolved.',
  },
  {
    value: 'INCOME',
    label: 'Income could not be confirmed',
    borrowerWording:
      'We could not confirm a regular source of income to repay this loan. You are welcome to contact us if you can share proof of regular income.',
  },
  {
    value: 'SECURITY',
    label: 'Collateral / guarantees insufficient',
    borrowerWording:
      'The collateral or guarantees offered do not cover the amount requested. You are welcome to contact us to discuss a smaller amount or additional security.',
  },
  {
    value: 'INCOMPLETE_INFORMATION',
    label: 'Incomplete information',
    borrowerWording:
      'We did not receive all the information needed to complete our assessment. You are welcome to apply again with the missing information.',
  },
  {
    value: 'OTHER',
    label: 'Other',
    borrowerWording: null,
  },
]

export const DECLINE_BORROWER_MESSAGE_MAX = 1000

export function declineReasonOption(value) {
  return DECLINE_REASON_OPTIONS.find((option) => option.value === value) || null
}
