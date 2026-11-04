import { api } from '../api/http.js'

/** POST /api/lending/application-drafts — create or resume (safe every time). */
export function createApplicationDraft() {
  return api.post('/api/lending/application-drafts')
}

/** GET /api/lending/application-drafts/current — 404 NO_ACTIVE_DRAFT when none. */
export function getCurrentApplicationDraft() {
  return api.get('/api/lending/application-drafts/current')
}

export function getApplicationDraft(draftId) {
  return api.get(`/api/lending/application-drafts/${draftId}`)
}

/** PATCH — send sections + version from last read. */
export function updateApplicationDraft(draftId, payload) {
  return api.patch(`/api/lending/application-drafts/${draftId}`, payload)
}

export function deleteApplicationDraft(draftId) {
  return api.delete(`/api/lending/application-drafts/${draftId}`)
}

/** POST …/submit — creates the loan; idempotent. */
export function submitApplicationDraft(draftId) {
  return api.post(`/api/lending/application-drafts/${draftId}/submit`)
}

export function uploadDraftDocument(draftId, documentType, file) {
  const form = new FormData()
  form.append('documentType', documentType)
  form.append('file', file, file.name)
  return api.post(`/api/lending/application-drafts/${draftId}/documents`, form)
}

export function listDraftDocuments(draftId) {
  return api.get(`/api/lending/application-drafts/${draftId}/documents`)
}

export function downloadDraftDocument(draftId, documentId) {
  return api.getBlob(`/api/lending/application-drafts/${draftId}/documents/${documentId}/content`)
}

export function deleteDraftDocument(draftId, documentId) {
  return api.delete(`/api/lending/application-drafts/${draftId}/documents/${documentId}`)
}

/**
 * Open Apply: POST create-or-resume (documented entry). Returns the active draft.
 */
export async function ensureApplicationDraft() {
  return createApplicationDraft()
}
