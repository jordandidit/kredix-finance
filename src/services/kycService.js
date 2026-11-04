import { api } from '../api/http'
import { toQuery } from '../api/query'

export function getKycDetails() {
  return api.get('/api/auth/kyc/details')
}

/** Current Smile ID / KYC status for the authenticated borrower. */
export function getKycStatus() {
  return api.get('/api/auth/kyc/status')
}

/** Staff or own-user KYC status. */
export function getKycStatusForUser(userId) {
  return api.get(`/api/auth/kyc/status/${userId}`)
}

/** Legacy Persona SDK config — kept for environments that still expose it. */
export function getPersonaConfig() {
  return api.get('/api/auth/kyc/persona-config')
}

/**
 * Start Smile ID document verification (Rwanda).
 * POST /api/auth/kyc/start?country=&idType=
 * multipart: selfie, liveness[], document, documentBack?
 *
 * Smile ID Partner ID / API key stay on authentication-service — never in the browser.
 */
export function startKycVerification({
  country = 'RW',
  idType = 'IDENTITY_CARD',
  selfie,
  liveness = [],
  document,
  documentBack,
}) {
  const form = new FormData()
  if (selfie) form.append('selfie', selfie, selfie.name)
  const frames = Array.isArray(liveness) ? liveness : [liveness]
  frames.filter(Boolean).forEach((file) => {
    form.append('liveness', file, file.name)
  })
  if (document) form.append('document', document, document.name)
  if (documentBack) form.append('documentBack', documentBack, documentBack.name)

  return api.post(`/api/auth/kyc/start${toQuery({ country, idType })}`, form)
}
