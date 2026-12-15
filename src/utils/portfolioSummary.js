/**
 * Portfolio and disbursement helpers.
 * Pure: no React, no API calls.
 */

/** Loans where money has gone out and a balance can be owed. */
export const DISBURSED_STATUSES = ['DISBURSED', 'ACTIVE', 'OVERDUE', 'DEFAULTED', 'PAID']

function upper(value) {
  return String(value ?? '').toUpperCase()
}

export function isDisbursed(loan) {
  if (!loan) return false
  return DISBURSED_STATUSES.includes(upper(loan.status)) || Boolean(loan.disbursedAt)
}

/** OFFERED / READY_TO_DISBURSE and earlier: any schedule is a projection. */
export function isBeforeDisbursement(loan) {
  return Boolean(loan) && !isDisbursed(loan)
}

export function outstandingCard(summary) {
  return { label: 'Outstanding', value: summary?.totalOutstanding ?? null }
}
