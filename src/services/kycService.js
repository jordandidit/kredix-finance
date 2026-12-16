import { api } from '../api/http'

export function getKycDetails() {
  return api.get('/api/auth/kyc/details')
}

/** Current Didit / KYC status for the authenticated borrower. */
export function getKycStatus() {
  return api.get('/api/auth/kyc/status')
}

/** Staff or own-user KYC status. */
export function getKycStatusForUser(userId) {
  return api.get(`/api/auth/kyc/status/${userId}`)
}

/**
 * Start or resume Didit identity verification.
 * POST /api/auth/kyc/start — no body.
 * Returns verificationUrl (treat like a password: never log or persist).
 */
export function startKycVerification() {
  return api.post('/api/auth/kyc/start')
}

const reviewsPath = '/api/auth/kyc/identity-reviews'

export function listIdentityReviews() {
  return api.get(reviewsPath)
}

export function listVerifiedMismatches() {
  return api.get(`${reviewsPath}/verified-mismatches`)
}

export function decideIdentityReview(verificationId, decision, reason) {
  return api.post(`${reviewsPath}/${encodeURIComponent(verificationId)}/decision`, { decision, reason })
}
