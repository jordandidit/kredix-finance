import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  DECISION_ACTIONS,
  DECISION_STAGES,
  resolveDecisionWorkspace,
} from '../src/utils/decisionWorkspaceCore.js'

const pendingLoan = { id: 'l1', status: 'PENDING', requestedAmount: 5_000_000 }
const creditReview = {
  id: 'r1',
  recommendation: 'RECOMMEND_APPROVAL',
  recommendedAmount: 5_000_000,
  createdAt: '2026-01-01T00:00:00Z',
}

describe('resolveDecisionWorkspace', () => {
  it('hides Decision tab for accountant without decision permissions', () => {
    const ws = resolveDecisionWorkspace({
      loan: pendingLoan,
      perms: { financials: true, disburse: false },
    })
    assert.equal(ws.showTab, false)
    assert.equal(ws.stage, DECISION_STAGES.HIDDEN)
  })

  it('shows recommendation action for loan officer, not committee forms', () => {
    const ws = resolveDecisionWorkspace({
      loan: pendingLoan,
      perms: { recommend: true },
    })
    assert.equal(ws.showTab, true)
    assert.equal(ws.stage, DECISION_STAGES.OFFICER_RECOMMEND)
    assert.equal(ws.primaryAction, DECISION_ACTIONS.RECOMMEND)
    assert.ok(ws.availableActions.includes(DECISION_ACTIONS.RECOMMEND))
    assert.equal(ws.perms.approve, false)
    assert.equal(ws.perms.governance, false)
    assert.equal(ws.perms.refer, false)
  })

  it('shows referral for MD after recommendation exists', () => {
    const ws = resolveDecisionWorkspace({
      loan: { ...pendingLoan, currentRecommendation: 'RECOMMEND_APPROVAL' },
      perms: { refer: true },
      creditReview,
    })
    assert.equal(ws.stage, DECISION_STAGES.MD_REFERRAL)
    assert.equal(ws.primaryAction, DECISION_ACTIONS.REFER)
    assert.equal(ws.perms.governance, false)
    assert.equal(ws.completed.recommendation, true)
  })

  it('shows only governance action until evidence is recorded', () => {
    const ws = resolveDecisionWorkspace({
      loan: { ...pendingLoan, currentRecommendation: 'RECOMMEND_APPROVAL' },
      perms: { governance: true, approve: true, reject: true },
      creditReview,
      committeeReferral: { id: 'ref1', status: 'REFERRED' },
      governanceDecisions: [],
    })
    assert.equal(ws.stage, DECISION_STAGES.COMMITTEE)
    assert.equal(ws.primaryAction, DECISION_ACTIONS.GOVERNANCE)
    assert.deepEqual(ws.availableActions, [DECISION_ACTIONS.GOVERNANCE])
  })

  it('shows only final decision after governance evidence exists', () => {
    const ws = resolveDecisionWorkspace({
      loan: { ...pendingLoan, currentRecommendation: 'RECOMMEND_APPROVAL' },
      perms: { governance: true, approve: true, reject: true },
      creditReview,
      committeeReferral: { id: 'ref1', status: 'REFERRED' },
      governanceDecisions: [{ id: 'g1', decision: 'APPROVED' }],
    })
    assert.equal(ws.stage, DECISION_STAGES.COMMITTEE)
    assert.equal(ws.primaryAction, DECISION_ACTIONS.APPROVE)
    assert.deepEqual(ws.availableActions, [DECISION_ACTIONS.APPROVE])
    assert.equal(ws.availableActions.includes(DECISION_ACTIONS.GOVERNANCE), false)
  })

  it('keeps multi-permission users able to access authorized actions', () => {
    const ws = resolveDecisionWorkspace({
      loan: { ...pendingLoan, currentRecommendation: 'RECOMMEND_APPROVAL' },
      perms: { recommend: true, refer: true, approve: true },
      creditReview,
      committeeReferral: null,
    })
    assert.equal(ws.primaryAction, DECISION_ACTIONS.REFER)
    assert.ok(ws.availableActions.includes(DECISION_ACTIONS.REFER))
    assert.equal(ws.completed.recommendation, true)
  })

  it('marks completed recommendation as read-only stage message for officer', () => {
    const ws = resolveDecisionWorkspace({
      loan: { ...pendingLoan, currentRecommendation: 'RECOMMEND_APPROVAL' },
      perms: { recommend: true },
      creditReview,
    })
    assert.equal(ws.stage, DECISION_STAGES.OFFICER_RECOMMEND)
    assert.equal(ws.primaryAction, null)
    assert.match(ws.nextStepTitle, /awaiting MD referral/i)
  })

  describe('committee actions require an MD referral', () => {
    const recommendedLoan = { ...pendingLoan, currentRecommendation: 'RECOMMEND_DECLINE' }
    const committeePerms = { governance: true, approve: true, reject: true, conditions: true }

    it('gives a committee member no governance or final-decision action before referral', () => {
      const ws = resolveDecisionWorkspace({
        loan: recommendedLoan,
        perms: committeePerms,
        creditReview,
        committeeReferral: null,
        governanceDecisions: [],
      })
      assert.notEqual(ws.stage, DECISION_STAGES.COMMITTEE)
      assert.equal(ws.primaryAction, null)
      assert.deepEqual(ws.availableActions, [])
      assert.match(ws.nextStepTitle, /awaiting MD referral/i)
    })

    it('still blocks committee actions before referral when governance already exists', () => {
      const ws = resolveDecisionWorkspace({
        loan: recommendedLoan,
        perms: committeePerms,
        creditReview,
        committeeReferral: null,
        governanceDecisions: [{ id: 'g1', decision: 'DECLINED' }],
      })
      assert.equal(ws.availableActions.includes(DECISION_ACTIONS.APPROVE), false)
      assert.equal(ws.availableActions.includes(DECISION_ACTIONS.REJECT), false)
      assert.equal(ws.availableActions.includes(DECISION_ACTIONS.GOVERNANCE), false)
    })

    it('offers governance to the same committee member once the file is referred', () => {
      const ws = resolveDecisionWorkspace({
        loan: recommendedLoan,
        perms: committeePerms,
        creditReview,
        committeeReferral: { id: 'ref1', status: 'REFERRED' },
        governanceDecisions: [],
      })
      assert.equal(ws.stage, DECISION_STAGES.COMMITTEE)
      assert.equal(ws.primaryAction, DECISION_ACTIONS.GOVERNANCE)
    })

    it('keeps the MD on the referral action before referral', () => {
      const ws = resolveDecisionWorkspace({
        loan: recommendedLoan,
        perms: { refer: true },
        creditReview,
        committeeReferral: null,
      })
      assert.equal(ws.stage, DECISION_STAGES.MD_REFERRAL)
      assert.equal(ws.primaryAction, DECISION_ACTIONS.REFER)
    })

    it('shows the committee nothing to act on while the recommendation is stale', () => {
      const ws = resolveDecisionWorkspace({
        loan: { ...recommendedLoan, recommendationStale: true },
        perms: committeePerms,
        creditReview,
        committeeReferral: { id: 'ref1' },
      })
      assert.notEqual(ws.stage, DECISION_STAGES.COMMITTEE)
      assert.deepEqual(ws.availableActions, [])
    })
  })

  it('allows stale recommendation revisit for officer', () => {
    const ws = resolveDecisionWorkspace({
      loan: {
        ...pendingLoan,
        currentRecommendation: 'RECOMMEND_APPROVAL',
        recommendationStale: true,
      },
      perms: { recommend: true },
      creditReview,
    })
    assert.equal(ws.staleRecommendation, true)
    assert.equal(ws.primaryAction, DECISION_ACTIONS.RECOMMEND)
    assert.match(ws.nextStepTitle, /stale/i)
  })

  it('shows awaiting borrower after offer', () => {
    const ws = resolveDecisionWorkspace({
      loan: { ...pendingLoan, status: 'OFFERED' },
      perms: { approve: true },
      creditReview,
      committeeReferral: { id: 'ref1' },
      governanceDecisions: [{ id: 'g1' }],
    })
    assert.equal(ws.stage, DECISION_STAGES.AWAITING_BORROWER)
    assert.match(ws.nextStepTitle, /awaiting borrower/i)
  })

  it('points to disbursement after offer acceptance', () => {
    const ws = resolveDecisionWorkspace({
      loan: { ...pendingLoan, status: 'READY_TO_DISBURSE' },
      perms: { disburse: true, approve: true },
    })
    assert.equal(ws.stage, DECISION_STAGES.READY_DISBURSE)
    assert.equal(ws.primaryAction, DECISION_ACTIONS.GO_DISBURSE)
  })

  it('does not treat disbursement as a committee decision stage', () => {
    const ws = resolveDecisionWorkspace({
      loan: { ...pendingLoan, status: 'READY_TO_DISBURSE' },
      perms: { governance: true, approve: true },
    })
    assert.notEqual(ws.stage, DECISION_STAGES.COMMITTEE)
    assert.equal(ws.stage, DECISION_STAGES.READY_DISBURSE)
  })
})
