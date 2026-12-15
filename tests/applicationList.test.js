import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { applicationSort, applicationStatusSummary } from '../src/utils/applicationList.js'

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

describe('applicationSort', () => {
  it('requests principal in both directions across pages', () => {
    for (const order of ['asc', 'desc']) {
      const sort = applicationSort('amount-' + order)
      assert.equal(sort.sortBy, 'principal')
      assert.equal(sort.order, order)
    }
  })

  it('uses createdAt for age and falls back to newest for unsupported keys', () => {
    assert.equal(applicationSort('oldest').order, 'asc')
    assert.equal(applicationSort('oldest').sortBy, 'createdAt')
    assert.equal(applicationSort('requestedAmount'), applicationSort('newest'))
  })
})
