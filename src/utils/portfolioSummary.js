/**
 * Portfolio figures the dashboard can check against the loan list.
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

function outstandingOf(loan) {
  const value = loan?.outstandingBalance ?? loan?.outstandingTotal
  const n = Number(value)
  return value == null || value === '' || !Number.isFinite(n) ? 0 : n
}

function listOf(page) {
  if (Array.isArray(page)) return page
  return Array.isArray(page?.content) ? page.content : []
}

/**
 * Sums outstanding balances from a loan list, split into disbursed loans and
 * loans not yet paid out. `complete` is false when the page didn't hold every loan.
 */
export function outstandingFromLoans(page) {
  const loans = listOf(page)
  const total = Array.isArray(page) ? loans.length : Number(page?.totalElements ?? loans.length)
  let disbursed = 0
  let notDisbursed = 0
  let notDisbursedCount = 0
  for (const loan of loans) {
    const amount = outstandingOf(loan)
    if (isDisbursed(loan)) disbursed += amount
    else if (amount > 0) {
      notDisbursed += amount
      notDisbursedCount += 1
    }
  }
  return { disbursed, notDisbursed, notDisbursedCount, complete: total <= loans.length }
}

/**
 * What the dashboard "Outstanding" card shows.
 * - Full list loaded: the disbursed-only figure, with a hint about any excluded offers.
 * - Otherwise: the server total, labelled so it isn't read as money already lent.
 * `outstandingPage` is the `outstandingOnly=true` loan list, or null when it couldn't load.
 */
export function outstandingCard(summary, outstandingPage) {
  const serverTotal = summary?.totalOutstanding
  if (outstandingPage) {
    const figures = outstandingFromLoans(outstandingPage)
    if (figures.complete) {
      return {
        label: 'Outstanding',
        value: figures.disbursed,
        hint:
          figures.notDisbursedCount > 0
            ? `Disbursed loans only. Excludes ${figures.notDisbursedCount} offer${
                figures.notDisbursedCount === 1 ? '' : 's'
              } not yet paid out.`
            : 'Disbursed loans only.',
        source: 'loans',
        excluded: figures.notDisbursed,
      }
    }
  }
  return {
    label: 'Outstanding (incl. offers not yet disbursed)',
    value: serverTotal ?? null,
    hint: 'Server total. May include offers that have not been paid out.',
    source: 'summary',
    excluded: null,
  }
}
