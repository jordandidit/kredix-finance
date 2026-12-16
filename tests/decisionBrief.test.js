import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { buildDecisionBrief, checklistCompletion } from '../src/utils/decisionBrief.js'

const loan = { id: 'l1', status: 'PENDING', documentSummary: { complete: true, missing: [] } }
const creditReview = {
  id: 'r1',
  recommendation: 'RECOMMEND_DECLINE',
  notes: 'Too short.',
  createdAt: '2026-12-14T16:13:00Z',
}
const sameFile = { originalFileName: 'scan.jpeg', status: 'VERIFIED' }
const documents = [
  { id: 'd1', documentType: 'NATIONAL_ID', ...sameFile },
  { id: 'd2', documentType: 'PROOF_OF_INCOME', ...sameFile },
]

describe('checklistCompletion', () => {
  it('uses the server counts for the recommendation gate', () => {
    assert.deepEqual(checklistCompletion({ answeredCount: 54, answerableCount: 55, items: [] }),
      { available: true, answered: 54, total: 55, complete: false })
  })
  it('counts saved answers only', () => {
    const state = checklistCompletion({
      items: [{ currentAnswer: { answer: 'YES' } }, { currentAnswer: null }, {}],
    })
    assert.deepEqual(state, { available: true, answered: 1, total: 3, complete: false })
  })

  it('reports unavailable when the checklist did not load', () => {
    assert.equal(checklistCompletion(null).available, false)
  })
})

describe('buildDecisionBrief', () => {
  const brief = buildDecisionBrief({
    loan,
    documents,
    checklist: { items: [{ currentAnswer: null }, { currentAnswer: null }] },
    creditReview,
    committeeReferral: null,
    assessment: { crbStatus: 'CLEAR', crbReference: '', disposableIncome: 0, expectedInstallment: 56413, reasons: ['Disposable income is zero or negative'] },
    scoringSummary: null,
    duplicateGroups: [{ keyUsed: 'originalFileName', documents }],
  })

  it('states the recommendation and flags a weak rationale', () => {
    assert.equal(brief.recommendation.direction, 'DECLINE')
    assert.equal(brief.recommendation.rationaleWeak, true)
  })

  it('surfaces the gaps the audit found', () => {
    const text = brief.warnings.join(' ')
    assert.match(text, /0 of 2 answered/)
    assert.match(text, /more than one document type/)
    assert.match(text, /no bureau reference/)
    assert.match(text, /below the expected instalment/)
  })

  it('lists duplicate file names once', () => {
    assert.deepEqual(brief.documents.duplicateFiles, ['scan.jpeg'])
  })

  it('marks the score unavailable when this role could not load it', () => {
    assert.deepEqual(brief.score, { available: false, summary: null })
  })

  it('shows the score summary when it was loaded', () => {
    const withScore = buildDecisionBrief({ loan, scoringSummary: 'Score 100% · Recommend' })
    assert.equal(withScore.score.available, true)
  })

  it('reports referral details when referred', () => {
    const referred = buildDecisionBrief({
      loan,
      committeeReferral: { id: 'ref1', createdAt: '2026-12-15T09:00:00Z', notes: 'Please decide' },
    })
    assert.equal(referred.referral.referred, true)
    assert.equal(referred.referral.notes, 'Please decide')
  })

  it('does not warn about a long rationale', () => {
    const ok = buildDecisionBrief({
      loan,
      creditReview: { ...creditReview, notes: 'Instalment would take over 70% of disposable income; no collateral.' },
    })
    assert.equal(ok.recommendation.rationaleWeak, false)
  })
})

describe('decision brief boundaries (review follow-up)', () => {
  it('uses the same minimum as the officer form', async () => {
    const { JUSTIFICATION_MIN } = await import('../src/utils/recommendationRationale.js')
    const { RATIONALE_MIN } = await import('../src/utils/decisionBrief.js')
    assert.equal(RATIONALE_MIN, JUSTIFICATION_MIN)
  })

  it('produces no warnings on a clean file', () => {
    const clean = buildDecisionBrief({
      loan,
      documents: [{ id: 'd1', documentType: 'NATIONAL_ID', status: 'VERIFIED' }],
      checklist: { items: [{ currentAnswer: { answer: 'YES' } }] },
      creditReview: { recommendation: 'RECOMMEND_APPROVAL', notes: 'x'.repeat(40) },
      assessment: { crbStatus: 'CLEAR', crbReference: 'CRB-1', disposableIncome: 100, expectedInstallment: 100 },
    })
    assert.deepEqual(clean.warnings, [])
  })

  it('warns on missing and unverified documents and an unrecorded CRB', () => {
    const brief = buildDecisionBrief({
      loan: { documentSummary: { missing: ['BANK_STATEMENT'] } },
      documents: [{ id: 'd1', status: 'UPLOADED' }],
    })
    const text = brief.warnings.join(' ')
    assert.match(text, /1 required document type missing/)
    assert.match(text, /1 document not verified/)
    assert.match(text, /CRB check not recorded/)
  })
})

describe('brief matches what the officer sees (browser check follow-up)', () => {
  it('counts every server-answerable checklist question', () => {
    const items = [
      { code: 'a', section: 'GENERAL', answerable: true, currentAnswer: null },
      { code: 'b', section: 'SELF_EMPLOYED', answerable: true, currentAnswer: null },
      { code: 'c', section: 'POST_APPRAISAL', answerable: false, currentAnswer: null },
    ]
    const brief = buildDecisionBrief({
      loan: { application: { employment: { employmentStatus: 'EMPLOYED' } } },
      checklist: { items },
    })
    assert.equal(brief.checklist.total, 2)
    assert.match(brief.warnings.join(' '), /0 of 2 answered/)
  })

  it('counts every attachment in a duplicate group', () => {
    const brief = buildDecisionBrief({ loan, duplicateGroups: [{ keyUsed: 'originalFileName', documents }] })
    assert.match(brief.warnings.join(' '), /2 attachments appear to be the same file/)
  })
})
