import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  isBeforeDisbursement,
  isDisbursed,
  outstandingCard,
  outstandingFromLoans,
} from '../src/utils/portfolioSummary.js'

const offered = { id: '1', status: 'OFFERED', outstandingBalance: 473866 }
const active = { id: '2', status: 'ACTIVE', outstandingBalance: 100000 }
const overdue = { id: '3', status: 'OVERDUE', outstandingTotal: 25000 }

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

describe('outstandingFromLoans', () => {
  it('separates disbursed balances from offers', () => {
    const result = outstandingFromLoans({ content: [offered, active, overdue], totalElements: 3 })
    assert.deepEqual(result, { disbursed: 125000, notDisbursed: 473866, notDisbursedCount: 1, complete: true })
  })

  it('flags an incomplete page', () => {
    assert.equal(outstandingFromLoans({ content: [active], totalElements: 4 }).complete, false)
  })
})

describe('outstandingCard', () => {
  it('shows the disbursed-only figure when the whole list is loaded', () => {
    const card = outstandingCard({ totalOutstanding: 473866 }, { content: [offered], totalElements: 1 })
    assert.equal(card.label, 'Outstanding')
    assert.equal(card.value, 0)
    assert.match(card.hint, /Excludes 1 offer not yet paid out/)
  })

  it('labels the server total when the list could not be loaded in full', () => {
    const card = outstandingCard({ totalOutstanding: 473866 }, { content: [offered], totalElements: 300 })
    assert.equal(card.label, 'Outstanding (incl. offers not yet disbursed)')
    assert.equal(card.value, 473866)
    assert.equal(outstandingCard({ totalOutstanding: 5 }, null).source, 'summary')
  })
})
