import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { applicationSort, applicationStatusSummary, sortLoans } from '../src/utils/applicationList.js'

describe('applicationStatusSummary', () => {
  it('shows one status with the file check as detail, not two review labels', () => {
    const summary = applicationStatusSummary({ status: 'PENDING', assessmentOutcome: 'REVIEW_REQUIRED' })
    assert.equal(summary.label, 'Pending review')
    assert.equal(summary.detail, 'Needs a closer look')
    assert.doesNotMatch(summary.detail, /review/i)
  })

  it('adds the decision stage when known', () => {
    assert.equal(
      applicationStatusSummary({
        status: 'PENDING',
        assessmentOutcome: 'READY_FOR_REVIEW',
        currentRecommendation: { id: 'r' },
      }).detail,
      'File complete · Recommended, awaiting referral',
    )
    assert.equal(
      applicationStatusSummary({ status: 'PENDING', currentRecommendation: { id: 'r' } }, { referral: true }).detail,
      'With committee',
    )
  })

  it('drops the file check once the file is past decision', () => {
    const summary = applicationStatusSummary({ status: 'OFFERED', assessmentOutcome: 'READY_FOR_REVIEW' })
    assert.equal(summary.label, 'Offer ready')
    assert.equal(summary.detail, null)
  })

  it('says whether the borrower replied', () => {
    assert.equal(
      applicationStatusSummary({ status: 'AWAITING_BORROWER_INFORMATION', informationResponseReceived: true }).detail,
      'Borrower replied',
    )
  })
})

describe('sortLoans', () => {
  const rows = [
    { id: 'a', createdAt: '2026-12-10T00:00:00Z', requestedAmount: 500 },
    { id: 'b', createdAt: '2026-12-01T00:00:00Z', requestedAmount: 900 },
    { id: 'c', createdAt: null, requestedAmount: null },
  ]

  it('sorts by age and by amount, with blanks last', () => {
    assert.deepEqual(sortLoans(rows, 'oldest').map((r) => r.id), ['b', 'a', 'c'])
    assert.deepEqual(sortLoans(rows, 'newest').map((r) => r.id), ['a', 'b', 'c'])
    assert.deepEqual(sortLoans(rows, 'amount-desc').map((r) => r.id), ['b', 'a', 'c'])
    assert.deepEqual(sortLoans(rows, 'amount-asc').map((r) => r.id), ['a', 'b', 'c'])
  })

  it('falls back to newest for an unknown sort', () => {
    assert.equal(applicationSort('nope').value, 'newest')
  })
})

describe('amount sort never asks the server for requestedAmount', () => {
  it('requests newest first from the server for amount sorts (API returns 500 for requestedAmount)', () => {
    for (const value of ['amount-desc', 'amount-asc']) {
      const sort = applicationSort(value)
      assert.notEqual(sort.sortBy, 'requestedAmount')
      assert.equal(sort.sortBy, 'createdAt')
    }
  })
})
