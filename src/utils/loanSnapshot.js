import { REPAYABLE_STATUSES } from '../constants/lending.js'
import { formatMoney, formatDate } from './money.js'

export function isDisbursed(status) {
  return status === 'PAID' || REPAYABLE_STATUSES.includes(status)
}

export function borrowerSnapshot(loan) {
  if (!isDisbursed(loan.status)) {
    return loan.nextPaymentDate ? [{ label: 'Projected first payment', value: formatDate(loan.nextPaymentDate) + ' (after payout)' }] : []
  }
  return [
    { label: 'Outstanding', value: formatMoney(loan.outstandingBalance ?? loan.outstandingTotal, loan.currency) },
    { label: 'Overdue', value: formatMoney(loan.overdueAmount, loan.currency) },
    { label: 'Days past due', value: loan.daysPastDue ?? '—' },
    { label: 'Next payment', value: loan.nextPaymentDate && loan.status !== 'PAID'
      ? formatDate(loan.nextPaymentDate) + ' · ' + formatMoney(loan.nextPaymentAmount, loan.currency) : '—' },
    { label: 'Paid / remaining', value: [loan.installmentsPaid ?? '—', loan.installmentsRemaining ?? '—'].join(' / ') },
  ]
}

export function borrowerRequests(loan, result) {
  if (!['PENDING', 'AWAITING_BORROWER_INFORMATION', 'UNDER_REVIEW'].includes(loan.status)) return []
  const rows = [result, result?.content, result?.requests, result?.items].find(Array.isArray) || []
  const messages = rows.filter(row => ['OPEN', 'PENDING', 'RETURNED', 'AWAITING_RESPONSE'].includes(
    String(row.status || row.state || 'OPEN').toUpperCase()
  )).map(row => row.explanation || row.notes || row.message || 'Additional information needed')
  if (!messages.length && loan.status === 'AWAITING_BORROWER_INFORMATION') {
    messages.push(loan.informationRequestMessage || 'Review the information request')
  }
  return messages
}

const sorted = (rows, text) => (Array.isArray(rows) ? rows : []).map(text).sort()

/** What matters for a decision. The API has no last-updated time on a loan. */
export function loanSnapshot(loan, documents, reviews) {
  return JSON.stringify([
    loan?.status ?? null,
    loan?.activeInformationRequestId ?? null,
    loan?.informationRequestStatus ?? null,
    loan?.currentRecommendation?.id ?? null,
    loan?.outstandingTotal ?? null,
    sorted(loan?.approvalConditions, (row) => `${row.id}:${row.status}`),
    sorted(documents, (row) => `${row.id}:${row.status}`),
    sorted(reviews, (row) => String(row.id)),
  ])
}
