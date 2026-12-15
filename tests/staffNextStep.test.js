import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { resolveDecisionWorkspace } from '../src/utils/decisionWorkspaceCore.js'
import { recommendationLine, staffNextStep } from '../src/utils/staffNextStep.js'

const loan = {
  id: 'l1',
  status: 'PENDING',
  currentRecommendation: 'RECOMMEND_DECLINE',
  documentSummary: { complete: true, missing: [] },
}
const creditReview = { id: 'r1', recommendation: 'RECOMMEND_DECLINE', createdAt: '2026-12-14T16:13:00Z' }

function nextFor(perms, committeeReferral = null) {
  const workspace = resolveDecisionWorkspace({ loan, perms, creditReview, committeeReferral })
  return staffNextStep(loan, { workspace, creditReview })
}

describe('staffNextStep with a recommendation on file', () => {
  it('gives officer, MD and committee different next steps on the same file', () => {
    const officer = nextFor({ recommend: true })
    const md = nextFor({ refer: true })
    const committee = nextFor({ governance: true, approve: true, reject: true })

    assert.match(officer.title, /awaiting MD referral/i)
    assert.match(md.title, /refer to credit committee/i)
    assert.match(committee.title, /awaiting MD referral/i)
    assert.notEqual(officer.body, md.body)
    assert.notEqual(md.body, committee.body)
  })

  it('never promises an MD decision within authority', () => {
    for (const perms of [{ recommend: true }, { refer: true }, { governance: true }]) {
      const next = nextFor(perms)
      assert.doesNotMatch(next.body, /MD decision within your authority/i)
    }
  })

  it('asks the committee for evidence once the file is referred', () => {
    const next = nextFor({ governance: true, approve: true, reject: true }, { id: 'ref1' })
    assert.match(next.title, /governance evidence/i)
    assert.equal(next.ctaLabel, 'Open decision')
  })

  it('states the recommendation on file for every role', () => {
    const md = nextFor({ refer: true })
    assert.match(md.body, /Officer recommended DECLINE on/)
  })

  it('keeps a neutral message when no workspace is passed', () => {
    const next = staffNextStep(loan, { creditReview })
    assert.equal(next.title, 'Recommendation recorded')
    assert.doesNotMatch(next.body, /within your authority/i)
  })
})

describe('recommendationLine', () => {
  it('reads the loan when no review row is loaded', () => {
    assert.equal(recommendationLine(null, { currentRecommendation: 'RECOMMEND_APPROVAL' }), 'Officer recommended APPROVAL.')
  })

  it('returns null when nothing is recommended', () => {
    assert.equal(recommendationLine(null, {}), null)
  })
})

describe('next step for roles without decision access (review follow-up)', () => {
  it('offers no decision link when the decision tab is hidden', () => {
    const next = nextFor({ financials: true })
    assert.equal(next.ctaTab, null)
    assert.equal(next.ctaLabel, null)
  })

  it('links actionable and waiting roles to the decision tab', () => {
    const md = nextFor({ refer: true })
    assert.equal(md.ctaTab, 'decision')
    assert.equal(md.ctaLabel, 'Open decision')
    const waiting = nextFor({ governance: true, approve: true, reject: true })
    assert.equal(waiting.ctaLabel, 'View decision')
  })
})
