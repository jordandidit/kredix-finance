import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { matchPreAppToApplication } from '../src/utils/preAppMatch.js'

const loans = [
  { id: 'loan-1', reference: 'LN-1', userId: 'u1', productType: 'ASSET_FINANCE', requestedAmount: 2000000, createdAt: '2026-12-01' },
  { id: 'loan-2', reference: 'LN-2', userId: 'u1', productType: 'ASSET_FINANCE', requestedAmount: 2000000, createdAt: '2026-12-05' },
  { id: 'loan-3', reference: 'LN-3', userId: 'u2', productType: 'MONEY_LENDING', requestedAmount: 300000, createdAt: '2026-12-02' },
]

describe('matchPreAppToApplication', () => {
  it('prefers a link the API gives', () => {
    assert.deepEqual(matchPreAppToApplication({ id: 'p', loanId: 'loan-3' }, loans), { loan: loans[2], how: 'link' })
    assert.equal(matchPreAppToApplication({ id: 'p', loanReference: 'LN-1' }, loans).loan.id, 'loan-1')
    assert.equal(
      matchPreAppToApplication({ id: 'p9' }, [...loans, { id: 'loan-9', preApplicationId: 'p9' }]).loan.id,
      'loan-9',
    )
  })

  it('falls back to same borrower, product and amount, newest first', () => {
    const match = matchPreAppToApplication(
      { id: 'p', userId: 'u1', productType: 'ASSET_FINANCE', requestedAmount: '2000000' },
      loans,
    )
    assert.deepEqual(match, { loan: loans[1], how: 'details' })
  })

  it('does not match on partial details', () => {
    assert.equal(matchPreAppToApplication({ id: 'p', userId: 'u1', productType: 'ASSET_FINANCE', requestedAmount: 5 }, loans), null)
    assert.equal(matchPreAppToApplication({ id: 'p', productType: 'ASSET_FINANCE', requestedAmount: 2000000 }, loans), null)
    assert.equal(
      matchPreAppToApplication(
        { id: 'p', userId: 'u1', productType: 'ASSET_FINANCE', requestedAmount: 2000000 },
        [{ ...loans[0], status: 'CANCELLED' }],
      ),
      null,
    )
    assert.equal(matchPreAppToApplication(null, loans), null)
  })
})
