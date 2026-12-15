/**
 * Officer recommendation rationale rules (pure — safe for Node tests).
 *
 * RecommendLoanRequest has no reason-category field, so the chosen categories are written
 * at the start of the existing `notes` text. The request shape does not change.
 */
import { DECLINE_REASON_OPTIONS } from '../constants/declineReasons.js'

/** Same minimum the decision brief uses to flag a weak rationale. */
export const JUSTIFICATION_MIN = 40

const DECLINE_VALUES = new Set(DECLINE_REASON_OPTIONS.map((option) => option.value))

export function reasonLabel(value) {
  return DECLINE_REASON_OPTIONS.find((option) => option.value === value)?.label || value
}

function isDecline(recommendation) {
  return String(recommendation || '').toUpperCase().includes('DECLIN')
}

/**
 * @param {{ recommendation: string, reasonCategories?: string[], notes?: string }} form
 * @returns {{ valid: boolean, errors: Record<string, string> }}
 */
export function validateRecommendationRationale(form) {
  const errors = {}
  const categories = Array.isArray(form?.reasonCategories)
    ? form.reasonCategories.filter((value) => DECLINE_VALUES.has(value))
    : []
  if (isDecline(form?.recommendation) && categories.length === 0) {
    errors.reasonCategories = 'Choose at least one reason for recommending decline.'
  }
  const justification = String(form?.notes || '').trim()
  if (justification.length < JUSTIFICATION_MIN) {
    errors.notes = `Explain your recommendation for the MD and committee (at least ${JUSTIFICATION_MIN} characters).`
  }
  return { valid: Object.keys(errors).length === 0, errors }
}

/** Notes text sent to the API: "Reasons: A, B. <justification>". */
export function composeRecommendationNotes(form) {
  const justification = String(form?.notes || '').trim()
  if (!isDecline(form?.recommendation)) return justification
  const categories = Array.isArray(form?.reasonCategories)
    ? form.reasonCategories.filter((value) => DECLINE_VALUES.has(value))
    : []
  if (!categories.length) return justification
  return `Reasons: ${categories.map(reasonLabel).join(', ')}. ${justification}`.trim()
}

/** Non-blocking warning when the appraisal checklist is not finished. */
export function checklistWarning(checklist) {
  if (!checklist?.available || checklist.complete) return null
  return `The appraisal checklist has ${checklist.answered} of ${checklist.total} answers saved. Answer all editable rows in sections 1 to 7, including S7_02, before submitting.`
}
