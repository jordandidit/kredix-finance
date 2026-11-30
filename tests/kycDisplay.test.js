import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  kycActionLabel,
  kycFailureMessage,
  kycStatusHeadline,
  kycVerifiedFromPayload,
  normalizeKycStatus,
} from '../src/utils/kycDisplay.js'

describe('kycDisplay', () => {
  it('normalizes Didit statuses', () => {
    assert.equal(normalizeKycStatus({ status: 'under_review' }), 'UNDER_REVIEW')
    assert.equal(normalizeKycStatus({ status: 'PENDING' }), 'PENDING')
    assert.equal(normalizeKycStatus(null), 'NOT_STARTED')
  })

  it('does not treat UNDER_REVIEW as verified', () => {
    assert.equal(kycVerifiedFromPayload({ status: 'UNDER_REVIEW', kycVerified: false }), false)
    assert.equal(kycVerifiedFromPayload({ status: 'VERIFIED', kycVerified: true }), true)
    assert.equal(kycVerifiedFromPayload({ status: 'APPROVED' }), true)
  })

  it('maps failure result codes', () => {
    assert.match(kycFailureMessage('DECLINED'), /clear photo/i)
    assert.match(kycFailureMessage('ABANDONED'), /wasn't finished/i)
    assert.match(kycFailureMessage('EXPIRED'), /expired/i)
    assert.match(kycFailureMessage('KYC_EXPIRED'), /document has expired/i)
    assert.match(kycFailureMessage('PROVIDER_ERROR'), /temporarily unavailable/i)
    assert.match(kycFailureMessage('SOMETHING_NEW'), /temporarily unavailable/i)
  })

  it('uses clear headlines and action labels', () => {
    assert.equal(kycStatusHeadline({ status: 'UNDER_REVIEW' }), "We're reviewing your documents")
    assert.equal(kycActionLabel('PENDING'), 'Continue verification')
    assert.equal(kycActionLabel('FAILED'), 'Try again')
    assert.equal(kycActionLabel('NOT_STARTED'), 'Verify my ID')
  })
})
