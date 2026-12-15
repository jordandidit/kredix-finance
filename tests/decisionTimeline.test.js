import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { buildDecisionSteps, isTerminalTimeline } from '../src/utils/decisionTimeline.js'

const ids = (steps) => steps.map((step) => step.id)
const OFFER_STEPS = ['accepted', 'disbursed', 'active']

describe('buildDecisionSteps', () => {
  it('shows no offer steps on a pending file recommended for decline', () => {
    const steps = buildDecisionSteps(
      { status: 'PENDING', createdAt: '2026-12-01T00:00:00Z' },
      { creditReview: { recommendation: 'RECOMMEND_DECLINE', createdAt: '2026-12-14T00:00:00Z' } },
    )
    for (const id of OFFER_STEPS) assert.ok(!ids(steps).includes(id), id)
    assert.equal(steps.find((step) => step.id === 'review').label, 'Officer recommended decline')
    assert.ok(ids(steps).includes('referral'))
  })

  it('ends at "Application declined" on a rejected loan', () => {
    const steps = buildDecisionSteps({ status: 'REJECTED', decidedAt: '2026-12-15T00:00:00Z' }, {
      creditReview: { recommendation: 'RECOMMEND_DECLINE' },
    })
    assert.equal(steps.at(-1).label, 'Application declined')
    assert.equal(steps.at(-1).complete, true)
    for (const id of OFFER_STEPS) assert.ok(!ids(steps).includes(id), id)
    assert.equal(isTerminalTimeline({ status: 'REJECTED' }, steps), true)
  })

  it('keeps the offer path for a recommended approval', () => {
    const steps = buildDecisionSteps({ status: 'PENDING' }, { creditReview: { recommendation: 'RECOMMEND_APPROVAL' } })
    for (const id of OFFER_STEPS) assert.ok(ids(steps).includes(id), id)
  })

  it('marks the referral done and names who referred', () => {
    const steps = buildDecisionSteps({ status: 'PENDING' }, {
      creditReview: { recommendation: 'RECOMMEND_DECLINE' },
      committeeReferral: { createdAt: '2026-12-15T09:00:00Z', referredByName: 'MD' },
    })
    const referral = steps.find((step) => step.id === 'referral')
    assert.equal(referral.complete, true)
    assert.equal(referral.by, 'MD')
  })

  it('shows a disbursed loan through to active', () => {
    const steps = buildDecisionSteps({ status: 'ACTIVE' }, { reviews: [{ recommendation: 'RECOMMEND_APPROVAL' }] })
    assert.ok(steps.filter((step) => OFFER_STEPS.includes(step.id)).every((step) => step.complete))
    assert.equal(isTerminalTimeline({ status: 'ACTIVE' }, steps), false)
  })

  it('keeps the expired-offer ending', () => {
    const steps = buildDecisionSteps({ status: 'EXPIRED' })
    assert.equal(steps.at(-1).label, 'Offer expired')
  })
})

describe('decline timelines (review follow-up)', () => {
  for (const [name, options] of [
    ['with a referral', { creditReview: { recommendation: 'RECOMMEND_DECLINE' }, committeeReferral: { id: 'r' } }],
    ['from reviews[0]', { reviews: [{ recommendation: 'RECOMMEND_DECLINE' }] }],
  ]) {
    it(`shows no offer steps for a decline recommendation ${name}`, () => {
      const steps = buildDecisionSteps({ status: 'PENDING' }, options)
      for (const id of OFFER_STEPS) assert.ok(!ids(steps).includes(id), id)
      assert.equal(steps.at(-1).id, 'decision')
      assert.equal(steps.at(-1).complete, false)
    })
  }
})
