/**
 * Loan book filter. A paid-out loan stays DISBURSED until its first repayment, so "Active" covers both,
 * like the dashboard count.
 */
export const LOAN_BOOK_FILTERS = [
  { value: 'OPEN', label: 'All open loans', statuses: ['DISBURSED', 'ACTIVE', 'OVERDUE', 'DEFAULTED'] },
  { value: 'ACTIVE', label: 'Active', statuses: ['DISBURSED', 'ACTIVE'] },
  { value: 'OVERDUE', label: 'Overdue', statuses: ['OVERDUE'] },
  { value: 'DEFAULTED', label: 'Defaulted', statuses: ['DEFAULTED'] },
  { value: 'PAID', label: 'Paid', statuses: ['PAID'] },
]

/** Reads ?status=…; anything missing or unknown shows all open loans. */
export function loanBookFilter(param) {
  const key = String(param || '').toUpperCase()
  return LOAN_BOOK_FILTERS.find((item) => item.value === key) || LOAN_BOOK_FILTERS[0]
}
