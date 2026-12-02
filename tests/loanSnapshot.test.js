import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { loanSnapshot } from '../src/utils/loanSnapshot.js'

const loan = { status: 'PENDING', currentRecommendation: { id: 'r1' } }
const docs = [{ id: 'a', status: 'UPLOADED' }, { id: 'b', status: 'VERIFIED' }]
const base = loanSnapshot(loan, docs, [{ id: '1' }])

describe('loan snapshot', () => {
  it('ignores order and unrelated fields', () =>
    assert.equal(loanSnapshot({ ...loan, firstName: 'Ada' }, [...docs].reverse(), [{ id: '1' }]), base))

  it('notices status, document and review changes', () => {
    assert.notEqual(loanSnapshot({ ...loan, status: 'OFFERED' }, docs, [{ id: '1' }]), base)
    assert.notEqual(loanSnapshot(loan, [docs[0], { id: 'b', status: 'REJECTED' }], [{ id: '1' }]), base)
    assert.notEqual(loanSnapshot(loan, docs, [{ id: '1' }, { id: '2' }]), base)
  })
})
