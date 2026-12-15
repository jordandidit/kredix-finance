import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { approvalRecord, approvedPrincipal, keyFactsView } from '../src/utils/offerFacts.js'

describe('keyFactsView', () => {
  it('reads offer-style field names the old card ignored', () => {
    const view = keyFactsView({
      approvedPrincipal: 500000,
      interestRate: 2.5,
      interestRateUnit: 'PER_MONTH',
      tenureMonths: 12,
      totalKnownFees: 15000,
      scheduledTotalPayable: 650000,
      regularInstallmentAmount: 54166,
      kfsPresentedAt: '2026-12-15T10:00:00Z',
    })
    assert.equal(view.principal, 500000)
    assert.equal(view.interest, '2.5% per month')
    assert.equal(view.fees, 15000)
    assert.equal(view.totalPayable, 650000)
    assert.equal(view.instalment, 54166)
    assert.equal(view.presentedAt, '2026-12-15T10:00:00Z')
  })

  it('prefers the server display text for interest', () => {
    assert.equal(keyFactsView({ interestTypeDisplay: 'Flat 2.5% per month', interestRate: 2.5 }).interest, 'Flat 2.5% per month')
  })

  it('keeps a zero fee and leaves unknown values null', () => {
    const view = keyFactsView({ totalKnownFees: 0 })
    assert.equal(view.fees, 0)
    assert.equal(view.totalPayable, null)
    assert.equal(keyFactsView(null).principal, null)
  })
})

describe('approvalRecord', () => {
  it('uses the approver on the loan first', () => {
    assert.deepEqual(approvalRecord({ loan: { approvedByName: 'A. Staff', approvedAt: '2026-12-15' } }), {
      by: 'A. Staff',
      at: '2026-12-15',
      source: 'loan',
    })
  })

  it('falls back to the approving governance decision', () => {
    const record = approvalRecord({
      loan: { approvedAt: '2026-12-15T12:00:00Z' },
      governanceDecisions: [
        { decision: 'DECLINED', createdAt: '2026-12-10T00:00:00Z' },
        { decision: 'APPROVED_WITH_CONDITIONS', authorityLevel: 'CREDIT_COMMITTEE', decisionDate: '2026-12-14' },
      ],
    })
    assert.equal(record.source, 'governance')
    assert.equal(record.by, 'Credit committee')
    assert.equal(record.at, '2026-12-14')
  })

  it('returns no approver rather than guessing', () => {
    assert.deepEqual(approvalRecord({ loan: {}, governanceDecisions: [{ decision: 'DECLINED' }] }), {
      by: null,
      at: null,
      source: null,
    })
  })
})

describe('approvedPrincipal', () => {
  it('shows the approved amount, not the requested amount', () => {
    assert.equal(approvedPrincipal({ requestedAmount: 900000, approvedAmount: 500000 }), 500000)
    assert.equal(approvedPrincipal({ requestedAmount: 900000 }), 900000)
  })
})

describe('offer facts follow-up', () => {
  it('never names the officer who recommended approval as the approver', () => {
    const record = approvalRecord({
      loan: {},
      reviews: [{ reviewType: 'CREDIT_REVIEW', recommendation: 'RECOMMEND_APPROVAL', createdByName: 'Officer' }],
    })
    assert.equal(record.by, null)
  })

  it('takes the approver from an approval review', () => {
    const record = approvalRecord({ reviews: [{ reviewType: 'FINAL_APPROVAL', decision: 'APPROVED', createdByName: 'MD' }] })
    assert.deepEqual([record.by, record.source], ['MD', 'review'])
  })

  it('picks the latest approving governance decision', () => {
    const record = approvalRecord({
      governanceDecisions: [
        { decision: 'APPROVED', decidedByName: 'Older', createdAt: '2026-12-01T00:00:00Z' },
        { decision: 'APPROVED', decidedByName: 'Newer', createdAt: '2026-12-10T00:00:00Z' },
      ],
    })
    assert.equal(record.by, 'Newer')
  })

  it('does not show the requested amount as the principal of an approved loan', () => {
    assert.equal(approvedPrincipal({ status: 'OFFERED', requestedAmount: 900000 }), null)
    assert.equal(approvedPrincipal({ status: 'OFFERED', approvedAmount: 0, requestedAmount: 900000 }), 0)
  })
})

describe('field names seen in the live KFS and loan responses', () => {
  it('reads loanTenureMonths, totalFeesAndCharges and loanAmount from the KFS', () => {
    const view = keyFactsView({ loanTenureMonths: 12, totalFeesAndCharges: 0, loanAmount: 350000 })
    assert.equal(view.tenureMonths, 12)
    assert.equal(view.fees, 0)
    assert.equal(view.principal, 350000)
  })

  it('reads approvedTenureMonths and approvedPrincipal from the loan', async () => {
    const { approvedTenure } = await import('../src/utils/offerFacts.js')
    assert.equal(approvedTenure({ approvedTenureMonths: 12, requestedTenureMonths: 18 }), 12)
    assert.equal(approvedPrincipal({ status: 'OFFERED', approvedPrincipal: 350000, requestedAmount: 900000 }), 350000)
  })
})
