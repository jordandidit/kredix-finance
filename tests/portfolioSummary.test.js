import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  isBeforeDisbursement,
  isDisbursed,
  outstandingCard,
} from '../src/utils/portfolioSummary.js'

describe('isDisbursed / isBeforeDisbursement', () => {
  it('treats offers and accepted offers as not yet disbursed', () => {
    assert.equal(isBeforeDisbursement({ status: 'OFFERED' }), true)
    assert.equal(isBeforeDisbursement({ status: 'READY_TO_DISBURSE' }), true)
    assert.equal(isDisbursed({ status: 'DISBURSED' }), true)
    assert.equal(isDisbursed({ status: 'PAID' }), true)
    assert.equal(isDisbursed({ status: 'READY_TO_DISBURSE', disbursedAt: '2026-12-01' }), true)
    assert.equal(isBeforeDisbursement(null), false)
  })
})

describe('outstandingCard', () => {
  it('shows the summary unchanged, including zero, and distinguishes missing data', () => {
    for (const totalOutstanding of [125000, '120.50', 0]) {
      assert.deepEqual(outstandingCard({ totalOutstanding }), { label: 'Outstanding', value: totalOutstanding })
    }
    assert.equal(outstandingCard(null).value, null)
  })
})
