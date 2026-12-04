/**
 * Builds an amortization view (running balances + loan summary) from the
 * installment rows returned by GET .../loans/{id}/schedule.
 *
 * Everything is derived from the schedule itself so the figures always agree
 * with the installments shown: the opening balance is the sum of principalDue,
 * and each row's ending balance is the opening balance less principal scheduled
 * so far. Amounts are summed in minor units (cents) to avoid float drift.
 */

function cents(value) {
  const amount = Number(value)
  return Number.isFinite(amount) ? Math.round(amount * 100) : 0
}

function fromCents(value) {
  return value / 100
}

function startOfToday(now) {
  const day = new Date(now)
  day.setHours(0, 0, 0, 0)
  return day.getTime()
}

export function buildAmortization(schedule = [], { now = new Date() } = {}) {
  const rows = (Array.isArray(schedule) ? schedule : [])
    .slice()
    .sort((a, b) => Number(a?.sequence ?? 0) - Number(b?.sequence ?? 0))

  const principalTotal = rows.reduce((sum, row) => sum + cents(row.principalDue), 0)
  const today = startOfToday(now)

  let balance = principalTotal
  let cumulativeInterest = 0
  let interestTotal = 0
  let scheduledTotal = 0
  let paidTotal = 0
  let paidAhead = 0
  let paidCount = 0

  const amortized = rows.map((row) => {
    const principal = cents(row.principalDue)
    const interest = cents(row.interestDue)
    const amountDue = row.amountDue != null ? cents(row.amountDue) : principal + interest
    const paid = cents(row.amountPaid)
    const beginningBalance = balance
    balance = Math.max(0, balance - principal)
    cumulativeInterest += interest
    interestTotal += interest
    scheduledTotal += amountDue
    paidTotal += paid
    if (row.status === 'PAID') paidCount += 1
    const due = row.dueDate ? new Date(row.dueDate).getTime() : NaN
    if (paid > 0 && Number.isFinite(due) && due > today) paidAhead += paid

    return {
      ...row,
      beginningBalance: fromCents(beginningBalance),
      endingBalance: fromCents(balance),
      cumulativeInterest: fromCents(cumulativeInterest),
    }
  })

  const first = rows[0]
  const last = rows[rows.length - 1]

  return {
    rows: amortized,
    summary: {
      principal: rows.length ? fromCents(principalTotal) : null,
      scheduledPayment: first
        ? fromCents(first.amountDue != null ? cents(first.amountDue) : cents(first.principalDue) + cents(first.interestDue))
        : null,
      scheduledCount: rows.length,
      paidCount,
      firstDueDate: first?.dueDate ?? null,
      finalDueDate: last?.dueDate ?? null,
      totalInterest: rows.length ? fromCents(interestTotal) : null,
      totalRepayable: rows.length ? fromCents(scheduledTotal) : null,
      totalPaid: rows.length ? fromCents(paidTotal) : null,
      paidAhead: rows.length ? fromCents(paidAhead) : null,
    },
  }
}
