import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { buildOfficerAttentionItems } from '../src/utils/officerAttention.js'

describe('buildOfficerAttentionItems', () => {
  it('surfaces CRB not checked above tabs for loan officers', () => {
    const items = buildOfficerAttentionItems({
      loan: {
        status: 'PENDING',
        documentSummary: { complete: true, missing: [] },
        application: {
          employment: { employmentStatus: 'PERMANENT', averageMonthlyIncome: 500000 },
          financialPosition: { monthlySalaryOrBusinessIncome: 500000 },
        },
      },
      assessment: { crbStatus: 'NOT_CHECKED' },
      documents: [{ id: 'd1', documentType: 'NATIONAL_ID', status: 'VERIFIED' }],
      canRecordCrb: true,
      canPatchDocuments: true,
      canAppraiseSecurity: true,
      canRecommend: true,
      scoringHref: '/staff/credit-scoring/loan-1',
      scoringView: { latestResult: { result: { recommendation: 'RECOMMEND', totalScore: 0.8 } } },
    })
    assert.ok(items.some((item) => item.id === 'crb'))
    assert.equal(items.find((item) => item.id === 'crb').tab, 'financial')
  })

  it('hides CRB once recorded clear', () => {
    const items = buildOfficerAttentionItems({
      loan: {
        status: 'PENDING',
        documentSummary: { complete: true, missing: [] },
        application: {
          employment: { employmentStatus: 'PERMANENT' },
          financialPosition: { monthlySalaryOrBusinessIncome: 1 },
        },
      },
      assessment: { crbStatus: 'CLEAR' },
      documents: [{ id: 'd1', status: 'VERIFIED' }],
      canRecordCrb: true,
      scoringHref: '/staff/credit-scoring/loan-1',
      scoringView: { latestResult: { result: { recommendation: 'RECOMMEND' } } },
    })
    assert.equal(items.some((item) => item.id === 'crb'), false)
  })

  it('lists missing documents and scoring gaps', () => {
    const items = buildOfficerAttentionItems({
      loan: {
        status: 'PENDING',
        documentSummary: { complete: false, missing: ['PROOF_OF_INCOME'] },
        application: {
          employment: { employmentStatus: 'PERMANENT' },
          financialPosition: { monthlySalaryOrBusinessIncome: 1 },
          collateral: [{ id: 'c1', collateralType: 'LAND' }],
        },
      },
      assessment: { crbStatus: 'CLEAR' },
      documents: [],
      collateralAssessments: [],
      canRecordCrb: true,
      canPatchDocuments: true,
      canAppraiseSecurity: true,
      scoringHref: '/staff/credit-scoring/loan-1',
      scoringView: null,
    })
    assert.ok(items.some((item) => item.id === 'documents-missing'))
    assert.ok(items.some((item) => item.id === 'scoring'))
    const collateral = items.find((item) => item.id === 'collateral')
    assert.ok(collateral)
    assert.equal(collateral.tab, 'security')
    assert.equal(collateral.anchor, 'officer-collateral-c1')
    assert.equal(collateral.openAppraisal, true)
  })
})
