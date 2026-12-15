import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  checklistWarning,
  composeRecommendationNotes,
  validateRecommendationRationale,
} from '../src/utils/recommendationRationale.js'

const longReason = 'Instalment would take more than 70% of disposable income.'

describe('validateRecommendationRationale', () => {
  it('rejects the production decline that had a vague note and no reason category', () => {
    // 41 characters, so length alone would pass; the missing reason category is what blocks it.
    const { valid, errors } = validateRecommendationRationale({
      recommendation: 'RECOMMEND_DECLINE',
      reasonCategories: [],
      notes: 'Could not process this at this time.sorry',
    })
    assert.equal(valid, false)
    assert.ok(errors.reasonCategories)
    assert.equal(errors.notes, undefined)
  })

  it('requires a reason category for a decline', () => {
    const { valid, errors } = validateRecommendationRationale({
      recommendation: 'RECOMMEND_DECLINE',
      reasonCategories: [],
      notes: longReason,
    })
    assert.equal(valid, false)
    assert.ok(errors.reasonCategories)
  })

  it('ignores unknown reason values', () => {
    const { errors } = validateRecommendationRationale({
      recommendation: 'RECOMMEND_DECLINE',
      reasonCategories: ['MADE_UP'],
      notes: longReason,
    })
    assert.ok(errors.reasonCategories)
  })

  it('requires a justification of at least 40 characters', () => {
    const { valid, errors } = validateRecommendationRationale({
      recommendation: 'RECOMMEND_APPROVAL',
      notes: 'Looks fine.',
    })
    assert.equal(valid, false)
    assert.ok(errors.notes)
  })

  it('accepts an approval with a real justification and no categories', () => {
    const { valid } = validateRecommendationRationale({
      recommendation: 'RECOMMEND_APPROVAL',
      notes: 'Stable salary for 4 years, instalment is 25% of net income.',
    })
    assert.equal(valid, true)
  })
})

describe('composeRecommendationNotes', () => {
  it('puts decline reasons in front of the justification', () => {
    assert.equal(
      composeRecommendationNotes({
        recommendation: 'RECOMMEND_DECLINE',
        reasonCategories: ['REPAYMENT_CAPACITY', 'SECURITY'],
        notes: `  ${longReason}  `,
      }),
      `Reasons: Repayment capacity, Collateral / guarantees insufficient. ${longReason}`,
    )
  })

  it('sends only the justification for an approval', () => {
    assert.equal(
      composeRecommendationNotes({ recommendation: 'RECOMMEND_APPROVAL', reasonCategories: ['INCOME'], notes: longReason }),
      longReason,
    )
  })
})

describe('checklistWarning', () => {
  it('warns when the checklist is incomplete', () => {
    assert.match(checklistWarning({ available: true, complete: false, answered: 0, total: 55 }), /0 of 55/)
  })

  it('is silent when complete or unavailable', () => {
    assert.equal(checklistWarning({ available: true, complete: true, answered: 5, total: 5 }), null)
    assert.equal(checklistWarning({ available: false }), null)
  })
})

describe('rationale boundaries (review follow-up)', () => {
  it('pins the justification minimum at exactly 40 trimmed characters', () => {
    const at = (notes) => validateRecommendationRationale({ recommendation: 'RECOMMEND_APPROVAL', notes }).valid
    assert.equal(at('x'.repeat(39)), false)
    assert.equal(at('x'.repeat(40)), true)
    assert.equal(at(`  ${'x'.repeat(39)}  `), false)
  })

  it('keeps valid categories and drops unknown ones when composing', () => {
    assert.equal(
      composeRecommendationNotes({ recommendation: 'RECOMMEND_DECLINE', reasonCategories: ['MADE_UP', 'INCOME'], notes: 'text' }),
      'Reasons: Income could not be confirmed. text',
    )
  })
})
