import { userMessageFromError } from '../src/api/errors.js'
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  allowedDecisions,
  buildGovernancePayload,
  governanceSummary,
  GOVERNANCE_AUTHORITY_LEVELS,
  initialGovernanceForm,
  referredRecommendation,
  requiredAuthorityOf,
  validateGovernanceForm,
} from '../src/utils/governanceForm.js'

const now = new Date('2026-12-15T10:00:00')
const complete = {
  authorityLevel: 'CREDIT_COMMITTEE',
  decision: 'DECLINED',
  decisionReference: 'CC-14',
  meetingReference: '',
  decisionDate: '2026-12-15',
  notes: '',
  evidenceDocumentId: '',
}

describe('initialGovernanceForm', () => {
  it('pre-selects nothing when the required authority is unknown', () => {
    const form = initialGovernanceForm({ approvalAuthority: null })
    assert.equal(form.authorityLevel, '')
    assert.equal(form.decision, '')
    assert.equal(form.decisionDate, '')
  })

  it('never pre-selects an approval', () => {
    const form = initialGovernanceForm({ approvalAuthority: { requiredAuthority: 'CREDIT_COMMITTEE' } })
    assert.equal(form.decision, '')
  })

  it('pre-selects only the authority the server requires', () => {
    const form = initialGovernanceForm({ approvalAuthority: { requiredAuthority: 'CREDIT_COMMITTEE' } })
    assert.equal(form.authorityLevel, 'CREDIT_COMMITTEE')
  })

  it('ignores an unknown required authority value', () => {
    assert.equal(requiredAuthorityOf({ requiredAuthority: 'SOMETHING_ELSE' }), null)
    assert.equal(initialGovernanceForm({ approvalAuthority: { requiredAuthority: 'X' } }).authorityLevel, '')
  })
})

describe('referredRecommendation and allowedDecisions', () => {
  it('reads a decline from the referral before the review', () => {
    assert.equal(
      referredRecommendation({
        committeeReferral: { recommendation: 'RECOMMEND_DECLINE' },
        creditReview: { recommendation: 'RECOMMEND_APPROVAL' },
      }),
      'DECLINE',
    )
  })

  it('falls back to the credit review', () => {
    assert.equal(referredRecommendation({ creditReview: { recommendation: 'RECOMMEND_APPROVAL' } }), 'APPROVAL')
    assert.equal(referredRecommendation({}), null)
  })

  it('allows only DECLINED on a decline referral', () => {
    assert.deepEqual(allowedDecisions('DECLINE').map((item) => item.value), ['DECLINED'])
  })

  it('allows all decisions on an approval referral', () => {
    assert.deepEqual(
      allowedDecisions('APPROVAL').map((item) => item.value),
      ['APPROVED', 'APPROVED_WITH_CONDITIONS', 'DECLINED'],
    )
  })
})

describe('validateGovernanceForm', () => {
  it('requires authority, decision, reference and date on an empty form', () => {
    const { valid, errors } = validateGovernanceForm(initialGovernanceForm(), { now })
    assert.equal(valid, false)
    assert.ok(errors.authorityLevel)
    assert.ok(errors.decision)
    assert.ok(errors.decisionReference)
    assert.ok(errors.decisionDate)
  })

  it('accepts a complete decline on a decline referral', () => {
    const result = validateGovernanceForm(complete, { recommendation: 'DECLINE', now })
    assert.equal(result.valid, true)
    assert.equal(result.overrule, false)
  })

  it('rejects an approval on a decline referral', () => {
    const { valid, errors } = validateGovernanceForm(
      { ...complete, decision: 'APPROVED' },
      { recommendation: 'DECLINE', now },
    )
    assert.equal(valid, false)
    assert.match(errors.decision, /only a decline/i)
  })

  it('allows escalation from MD to credit committee for both approval decisions', () => {
    for (const decision of ['APPROVED', 'APPROVED_WITH_CONDITIONS']) {
      const form = { ...complete, decision }
      const md = { approvalAuthority: { requiredAuthority: 'MANAGING_DIRECTOR' }, now }
      const committee = { approvalAuthority: { requiredAuthority: 'CREDIT_COMMITTEE' }, now }
      assert.equal(validateGovernanceForm(form, md).valid, true)
      assert.equal(validateGovernanceForm(form, committee).valid, true)
      const lower = validateGovernanceForm({ ...form, authorityLevel: 'MANAGING_DIRECTOR' }, committee)
      assert.match(lower.errors.authorityLevel, /credit committee/i)
      for (const authorityLevel of ['BOARD_COMMITTEE', 'BOARD_OF_DIRECTORS']) {
        assert.ok(validateGovernanceForm({ ...form, authorityLevel }, committee).errors.authorityLevel)
      }
    }
  })

  it('offers only MD and credit committee and refuses board evidence even for declines', () => {
    assert.deepEqual(GOVERNANCE_AUTHORITY_LEVELS.map(item => item.value), ['MANAGING_DIRECTOR', 'CREDIT_COMMITTEE'])
    for (const authorityLevel of ['BOARD_COMMITTEE', 'BOARD_OF_DIRECTORS']) {
      assert.ok(validateGovernanceForm({ ...complete, authorityLevel }, { now }).errors.authorityLevel)
    }
  })

  it('does not apply the approval minimum to declines', () => {
    const result = validateGovernanceForm(
      { ...complete, authorityLevel: 'MANAGING_DIRECTOR' },
      { approvalAuthority: { requiredAuthority: 'CREDIT_COMMITTEE' }, recommendation: 'DECLINE', now },
    )
    assert.equal(result.valid, true)
  })

  it('explains governance conflicts and preserves other server messages', () => {
    const conflict = (code) => userMessageFromError({ status: 409, code, message: 'Review this decision.' })
    assert.match(conflict('AUTHORITY_LEVEL_INSUFFICIENT'), /cannot approve/i)
    assert.match(conflict('REFERRAL_REQUIRED'), /managing director must refer/i)
    assert.equal(conflict('OTHER'), 'Review this decision.')
  })

  it('rejects a future decision date', () => {
    const { errors } = validateGovernanceForm(
      { ...complete, decisionDate: '2026-12-16' },
      { recommendation: 'DECLINE', now },
    )
    assert.match(errors.decisionDate, /future/i)
  })

  it('requires an explanation when declining against an approval recommendation', () => {
    const short = validateGovernanceForm(
      { ...complete, notes: 'no' },
      { recommendation: 'APPROVAL', now },
    )
    assert.equal(short.overrule, true)
    assert.equal(short.valid, false)
    assert.ok(short.errors.notes)

    const explained = validateGovernanceForm(
      { ...complete, notes: 'Committee judged the repayment capacity insufficient.' },
      { recommendation: 'APPROVAL', now },
    )
    assert.equal(explained.valid, true)
  })
})

describe('governanceSummary and buildGovernancePayload', () => {
  it('summarises the decision in one sentence', () => {
    assert.equal(governanceSummary(complete), 'Credit committee: declined on 2026-12-15, reference CC-14.')
  })

  it('keeps the request body shape and trims text', () => {
    const payload = buildGovernancePayload({ ...complete, decisionReference: '  CC-14 ', notes: '  ' })
    assert.deepEqual(payload, {
      authorityLevel: 'CREDIT_COMMITTEE',
      decision: 'DECLINED',
      decisionReference: 'CC-14',
      meetingReference: undefined,
      decisionDate: '2026-12-15',
      notes: undefined,
      evidenceDocumentId: undefined,
    })
  })
})

describe('governance boundaries (review follow-up)', () => {
  const approvalRef = { recommendation: 'APPROVAL', now }
  const declineOverrule = { ...complete, decision: 'DECLINED' }

  it('pins the overrule note minimum at exactly 20 trimmed characters', () => {
    assert.equal(validateGovernanceForm({ ...declineOverrule, notes: 'x'.repeat(19) }, approvalRef).valid, false)
    assert.equal(validateGovernanceForm({ ...declineOverrule, notes: 'x'.repeat(20) }, approvalRef).valid, true)
    assert.equal(validateGovernanceForm({ ...declineOverrule, notes: `   ${'x'.repeat(19)}   ` }, approvalRef).valid, false)
  })

  it('does not treat a decision that follows the recommendation as an overrule', () => {
    for (const decision of ['APPROVED', 'APPROVED_WITH_CONDITIONS']) {
      const result = validateGovernanceForm({ ...complete, decision }, approvalRef)
      assert.equal(result.overrule, false, decision)
      assert.equal(result.valid, true, decision)
    }
    assert.equal(validateGovernanceForm(complete, { recommendation: null, now }).overrule, false)
  })

  it('rejects APPROVED_WITH_CONDITIONS on a decline referral too', () => {
    const result = validateGovernanceForm({ ...complete, decision: 'APPROVED_WITH_CONDITIONS' }, { recommendation: 'DECLINE', now })
    assert.equal(result.valid, false)
  })

  it('accepts the matching required authority and rejects unknown values', () => {
    const required = { approvalAuthority: { requiredAuthority: 'CREDIT_COMMITTEE' }, recommendation: 'DECLINE', now }
    assert.equal(validateGovernanceForm(complete, required).valid, true)
    assert.ok(validateGovernanceForm({ ...complete, authorityLevel: 'BOGUS' }, { recommendation: 'DECLINE', now }).errors.authorityLevel)
  })

  it('accepts a past date and rejects a malformed one', () => {
    const ctx = { recommendation: 'DECLINE', now }
    assert.equal(validateGovernanceForm({ ...complete, decisionDate: '2026-11-30' }, ctx).valid, true)
    assert.match(validateGovernanceForm({ ...complete, decisionDate: '15/12/2026' }, ctx).errors.decisionDate, /valid date/i)
  })
})
