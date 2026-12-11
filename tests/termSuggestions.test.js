import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { applyOptionToRecommendation, canStillRecommend } from '../src/utils/termSuggestions.js'

const form = {
  recommendation: 'RECOMMEND_DECLINE',
  notes: 'kept',
  recommendedAmount: '7000000',
  recommendedInterestRate: '3',
  recommendedTenureMonths: '12',
  recommendedRepaymentFrequency: 'WEEKLY',
}

describe('term suggestions', () => {
  it('fills the recommendation and keeps the officer rate and notes', () => {
    assert.deepEqual(applyOptionToRecommendation(form, { amount: 3862000, tenureMonths: 10 }), {
      recommendation: 'RECOMMEND_APPROVAL',
      notes: 'kept',
      recommendedAmount: '3862000',
      recommendedInterestRate: '3',
      recommendedTenureMonths: '10',
      recommendedRepaymentFrequency: 'MONTHLY',
    })
  })

  it('keeps an officer-entered rate even when the option carries the pilot rate', () => {
    const next = applyOptionToRecommendation(form, { amount: 3862000, tenureMonths: 10, monthlyRatePercent: 4.5 })
    assert.equal(next.recommendedInterestRate, '3')
  })

  it('fills an empty rate with the pilot rate the option was scored at', () => {
    const empty = { ...form, recommendedInterestRate: '' }
    const next = applyOptionToRecommendation(empty, { amount: 3862000, tenureMonths: 12, monthlyRatePercent: 4.5 })
    assert.equal(next.recommendedInterestRate, '4.5')
    assert.equal(next.recommendedAmount, '3862000')
    assert.equal(next.recommendedTenureMonths, '12')
  })

  it('leaves the rate empty when no pilot rate is known', () => {
    const empty = { ...form, recommendedInterestRate: '' }
    assert.equal(applyOptionToRecommendation(empty, { amount: 1, tenureMonths: 1 }).recommendedInterestRate, '')
  })

  it('only allows recommending on a pending loan without a current recommendation', () => {
    assert.equal(canStillRecommend({ status: 'PENDING' }), true)
    assert.equal(canStillRecommend({ status: 'PENDING', currentRecommendation: 'RECOMMEND_DECLINE' }), false)
    assert.equal(
      canStillRecommend({ status: 'PENDING', currentRecommendation: 'RECOMMEND_DECLINE', recommendationStale: true }),
      true,
    )
    assert.equal(canStillRecommend({ status: 'AWAITING_BORROWER_INFORMATION' }), false)
    assert.equal(canStillRecommend(null), false)
  })
})
