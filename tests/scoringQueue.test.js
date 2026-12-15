import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { scoringStatus, splitScoringQueue } from '../src/utils/scoringQueue.js'

const scoredView = {
  enteredAt: '2026-12-01T10:00:00Z',
  latestResult: { evaluatedAt: '2026-12-01T11:00:00Z', result: { recommendation: 'APPROVE' } },
}

describe('scoringStatus', () => {
  it('classifies the ratios view', () => {
    assert.equal(scoringStatus(scoredView).group, 'scored')
    assert.equal(scoringStatus(null).group, 'needs')
    assert.equal(scoringStatus({ latestResult: null }).group, 'needs')
    assert.equal(
      scoringStatus({ latestResult: { result: { recommendation: 'INCOMPLETE' } } }).group,
      'needs',
    )
    assert.equal(
      scoringStatus({ ...scoredView, enteredAt: '2026-12-02T00:00:00Z' }).reason,
      'Inputs changed since the last score',
    )
    assert.equal(scoringStatus(undefined).group, 'unknown')
  })
})

describe('splitScoringQueue', () => {
  it('lists already-scored files under Scored, not "ready for a score"', () => {
    const loans = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
    const { needs, scored } = splitScoringQueue(loans, { a: scoredView, b: null })
    assert.deepEqual(scored.map((r) => r.loan.id), ['a'])
    assert.deepEqual(needs.map((r) => r.loan.id), ['b', 'c'])
    assert.equal(needs[1].reason, 'Score status not checked')
  })
})
