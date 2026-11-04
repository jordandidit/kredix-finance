import { BYPASS_KYC } from '../../../constants/featureFlags'

/** Display helpers for staff review — never invent values; show gaps explicitly. */

export const NOT_PROVIDED = 'Not provided'

export function isBlank(value) {
  if (value == null) return true
  if (typeof value === 'string' && !value.trim()) return true
  if (Array.isArray(value) && value.length === 0) return true
  return false
}

export function valueOrMissing(value, formatter) {
  if (isBlank(value)) return NOT_PROVIDED
  if (typeof formatter === 'function') {
    const formatted = formatter(value)
    return isBlank(formatted) ? NOT_PROVIDED : formatted
  }
  return value
}

export function labelMap(map, value) {
  if (isBlank(value)) return NOT_PROVIDED
  return map?.[value] || value
}

export function hasObjectContent(obj) {
  if (!obj || typeof obj !== 'object') return false
  return Object.values(obj).some((v) => !isBlank(v))
}

/** Pull readable text from an assessment reason string or object. */
export function assessmentReasonText(reason) {
  if (reason == null) return ''
  if (typeof reason === 'string') return reason.trim()
  if (typeof reason === 'object') {
    return String(reason.message || reason.reason || reason.text || reason.description || '').trim()
  }
  return String(reason).trim()
}

/**
 * Strip engineering / lifecycle jargon from assessment notes shown in the UI.
 * Keeps the human meaning; drops parentheticals about flags, enforcement, and enum names.
 */
export function humanizeAssessmentReason(reason) {
  let text = assessmentReasonText(reason)
  if (!text) return ''

  text = text.replace(
    /\s*\(([^)]*(enforcement|disabled|enabled|flag|toggle|feature|backend|server|api|status\s+[A-Z0-9_]+)[^)]*)\)/gi,
    '',
  )
  text = text.replace(/\bstatus\s+[A-Z][A-Z0-9_]+\b/g, '')
  text = text.replace(/\s*[—–-]\s*(enforcement|feature)\s+\w+(\s+\w+)?$/i, '')
  text = text.replace(/\s{2,}/g, ' ').replace(/\s+([.,;:])/g, '$1').trim()

  const lower = text.toLowerCase()
  if (/kyc\b/.test(lower) && /not (completed|verified|done)/.test(lower)) {
    return 'Identity verification is still pending'
  }
  if (/guarantor\b/.test(lower) && /not (present|provided)/.test(lower)) {
    return 'No guarantor on file'
  }
  if (/collateral\b/.test(lower) && /not (present|provided)/.test(lower)) {
    return 'No collateral on file'
  }

  return text
}

/** Positive completeness notes must not appear as risk flags. */
export function isInformationalAssessmentReason(reason) {
  const text = assessmentReasonText(reason).toLowerCase()
  if (!text) return true
  return (
    /application and required documents? (are |is )?complete/.test(text) ||
    /required documents? (are |is )?complete/.test(text) ||
    /documents? (package )?(are |is )?(complete|ready)/.test(text) ||
    /package complete/.test(text) ||
    /ready for review/.test(text) ||
    /file is complete/.test(text) ||
    /meets? (the )?(minimum|requirement)/.test(text) ||
    /no (critical )?risk/.test(text) ||
    /clean record/.test(text) ||
    /\bsufficient\b/.test(text)
  )
}

function isKycAssessmentReason(reason) {
  const text = assessmentReasonText(reason).toLowerCase()
  return /identity verification|\bkyc\b/.test(text)
}

export function assessmentNotesForDisplay(reasons) {
  if (!Array.isArray(reasons)) return []
  return reasons
    .map(humanizeAssessmentReason)
    .filter((text) => text && !isInformationalAssessmentReason(text))
    .filter((text) => !(BYPASS_KYC && isKycAssessmentReason(text)))
}
