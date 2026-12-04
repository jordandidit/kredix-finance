import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { buildAmortization } from '../src/utils/amortization.js'

// Mirrors the reference sheet: 300,000 at 8%/year, 4 annual payments of 90,576.24.
const schedule = [
  { sequence: 3, dueDate: '2029-01-12', principalDue: 77654.53, interestDue: 12921.71, amountDue: 90576.24, amountPaid: 0, status: 'PENDING' },
  { sequence: 1, dueDate: '2027-01-12', principalDue: 66576.24, interestDue: 24000, amountDue: 90576.24, amountPaid: 90576.24, status: 'PAID' },
  { sequence: 4, dueDate: '2030-01-12', principalDue: 83866.89, interestDue: 6709.35, amountDue: 90576.24, amountPaid: 0, status: 'PENDING' },
  { sequence: 2, dueDate: '2028-01-12', principalDue: 71902.34, interestDue: 18673.9, amountDue: 90576.24, amountPaid: 20000, status: 'PARTIAL' },
]

describe('buildAmortization', () => {
  const now = new Date('2027-06-01T10:00:00')
  const { rows, summary } = buildAmortization(schedule, { now })

  it('orders rows by sequence and carries running balances', () => {
    assert.deepEqual(rows.map((r) => r.sequence), [1, 2, 3, 4])
    assert.deepEqual(rows.map((r) => r.beginningBalance), [300000, 233423.76, 161521.42, 83866.89])
    assert.deepEqual(rows.map((r) => r.endingBalance), [233423.76, 161521.42, 83866.89, 0])
    assert.deepEqual(rows.map((r) => r.cumulativeInterest), [24000, 42673.9, 55595.61, 62304.96])
  })

  it('summarises the loan', () => {
    assert.equal(summary.principal, 300000)
    assert.equal(summary.scheduledPayment, 90576.24)
    assert.equal(summary.scheduledCount, 4)
    assert.equal(summary.paidCount, 1)
    assert.equal(summary.totalInterest, 62304.96)
    assert.equal(summary.totalRepayable, 362304.96)
    assert.equal(summary.totalPaid, 110576.24)
    assert.equal(summary.firstDueDate, '2027-01-12')
    assert.equal(summary.finalDueDate, '2030-01-12')
  })

  it('counts only payments against future installments as paid ahead', () => {
    assert.equal(summary.paidAhead, 20000)
  })

  it('handles an empty or missing schedule', () => {
    for (const input of [[], undefined, null]) {
      const result = buildAmortization(input)
      assert.deepEqual(result.rows, [])
      assert.equal(result.summary.principal, null)
      assert.equal(result.summary.scheduledCount, 0)
    }
  })

  it('accepts string amounts and a missing amountDue', () => {
    const result = buildAmortization([
      { sequence: 1, dueDate: '2027-01-01', principalDue: '100.10', interestDue: '0.20', status: 'PENDING' },
      { sequence: 2, dueDate: '2027-02-01', principalDue: '0.20', interestDue: '0.10', status: 'PENDING' },
    ])
    assert.equal(result.summary.principal, 100.3)
    assert.equal(result.summary.scheduledPayment, 100.3)
    assert.equal(result.rows[1].endingBalance, 0)
  })
})
