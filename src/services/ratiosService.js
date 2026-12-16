import { api } from '../api/http'

/**
 * RATIOS 5 Cs staff pilot. Full appraisal calls require APPRAISE_LOAN_SECURITY.
 * Scores, grade, installment and collateral values are computed by the server only.
 */
const base = (loanId) => `/api/lending/admin/loans/${loanId}/ratios`

export function getRatiosSummary(loanId) {
  return api.get(`${base(loanId)}/summary`)
}

export function getRatiosAppraisal(loanId) {
  return api.get(base(loanId))
}

/** Call only when no inputs are saved yet and the loan is editable. Stores nothing. */
export function getRatiosPrefill(loanId) {
  return api.get(`${base(loanId)}/prefill`)
}

/** Body: `{ version, inputs }` — version is null on the first save. */
export function saveRatiosInputs(loanId, { version, inputs }) {
  return api.put(`${base(loanId)}/inputs`, { version: version ?? null, inputs })
}

export function evaluateRatios(loanId) {
  return api.post(`${base(loanId)}/evaluate`)
}

/** Stored results, newest first. */
export function listRatiosResults(loanId) {
  return api.get(`${base(loanId)}/results`)
}

/**
 * Read-only alternative amount/tenure suggestions (KREDIX-TERM-SUGGEST-01).
 * Requires APPRAISE_LOAN_SECURITY. Safe to call on the decision screen.
 */
export function getRatiosTermSuggestions(loanId) {
  return api.get(`${base(loanId)}/term-suggestions`)
}
