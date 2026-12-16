import { lendingBlockerLabel } from '../utils/lendingBlockers.js'

export function isTechnicalDisplayText(text) {
  if (!text || typeof text !== 'string') return false
  return (
    /\/api\//i.test(text) ||
    /\b(GET|POST|PUT|PATCH|DELETE)\s+\//i.test(text) ||
    /https?:\/\//i.test(text) ||
    /\b(RATIOS_|ERR_|SQL|Exception|NullPointer|authentication-service|lending-service|swagger|ngrok)\b/i.test(
      text,
    ) ||
    /Request failed \(\d+\)/i.test(text) ||
    /Unexpected non-JSON/i.test(text) ||
    /\b[A-Z]{3,}_[A-Z0-9_]{3,}\b/.test(text)
  )
}

function sanitizeMessage(text, fallback) {
  if (!text || typeof text !== 'string') return fallback
  const trimmed = text.trim()
  if (!trimmed || isTechnicalDisplayText(trimmed)) return fallback
  return trimmed
}

export function humanizeIdentifier(value) {
  const text = String(value || '').trim()
  if (!text) return ''
  if (/\/api\/|\b(GET|POST|PUT|PATCH|DELETE)\b/i.test(text) || /https?:\/\//i.test(text)) return ''
  return text
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

export class ApiError extends Error {
  constructor({ message, code, status, details, kind } = {}) {
    super(message || 'Request failed')
    this.name = 'ApiError'
    this.code = code || null
    this.status = status || 0
    this.details = details ?? null
    this.kind = kind || null
  }
}

export const UNCERTAIN_MUTATION_MESSAGE =
  'We could not confirm this action. Check the current record before trying again — do not submit twice.'

export function isUncertainMutationError(error) {
  if (!error) return false
  return (
    error.kind === 'uncertain' ||
    error.code === 'UNCERTAIN_MUTATION' ||
    (error.code === 'TIMEOUT' && error.kind === 'uncertain')
  )
}

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

export function isMutatingMethod(method) {
  return MUTATING_METHODS.has(String(method || 'GET').toUpperCase())
}

export function networkErrorFrom(error, { method = 'GET' } = {}) {
  const mutating = isMutatingMethod(method)
  const aborted = error?.name === 'AbortError'
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false
  if (offline) {
    return new ApiError({
      message: 'You appear to be offline. Check your connection, then try again.',
      code: 'OFFLINE',
      kind: mutating ? 'uncertain' : 'offline',
      status: 0,
    })
  }
  if (aborted) {
    if (mutating) {
      return new ApiError({
        message: UNCERTAIN_MUTATION_MESSAGE,
        code: 'UNCERTAIN_MUTATION',
        kind: 'uncertain',
        status: 0,
      })
    }
    return new ApiError({
      message: 'The request timed out. Please try again.',
      code: 'TIMEOUT',
      kind: 'timeout',
      status: 0,
    })
  }
  if (mutating) {
    return new ApiError({
      message: UNCERTAIN_MUTATION_MESSAGE,
      code: 'UNCERTAIN_MUTATION',
      kind: 'uncertain',
      status: 0,
    })
  }
  return new ApiError({
    message: 'The connection failed. Please try again.',
    code: 'NETWORK',
    kind: 'network',
    status: 0,
  })
}

export function messageFromError(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback
  if (typeof error === 'string') return sanitizeMessage(error, fallback)
  if (error.message) return sanitizeMessage(error.message, fallback)
  return fallback
}

/** Extract `blockers` from API error bodies (409 approval/disbursement readiness). */
export function blockersFromError(error) {
  const body = error?.details
  if (!body || typeof body !== 'object') return []
  const raw = body.blockers ?? body.data?.blockers
  if (!Array.isArray(raw)) return []
  return raw
    .map((item) => {
      if (typeof item === 'string') return item
      if (item && typeof item === 'object') return item.code || item.message || null
      return null
    })
    .filter(Boolean)
}

export function requiredAuthorityFromError(error) {
  const body = error?.details
  if (!body || typeof body !== 'object') return null
  return body.requiredAuthority ?? body.data?.requiredAuthority ?? null
}

/** True when apply was blocked because KYC is required (enforcement on). */
export function isKycRequiredError(error) {
  if (!error) return false
  if (error.status !== 409 && error.code !== 'INVALID_STATE') return false
  const text = [error.message, error.code, JSON.stringify(error.details || {})]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
  return /kyc|verif|identity|unverified/.test(text) || error.code === 'INVALID_STATE'
}

/**
 * Status-aware message. Prefer backend `message`; append blockers when present.
 */
export function userMessageFromError(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback
  const status = error.status
  const blockers = blockersFromError(error)
  const requiredAuthority = requiredAuthorityFromError(error)
  let base = messageFromError(error, fallback)

  if (isUncertainMutationError(error)) {
    return sanitizeMessage(error.message, UNCERTAIN_MUTATION_MESSAGE)
  }
  if (error.code === 'OFFLINE' || error.kind === 'offline') {
    return 'You appear to be offline. Check your connection, then try again.'
  }
  if (error.code === 'TIMEOUT' || error.kind === 'timeout') {
    return messageFromError(error, 'The request timed out. Please try again.')
  }
  if (status === 401) base = messageFromError(error, 'Your session expired. Please sign in again.')
  else if (status === 403) {
    if (error.code === 'INSUFFICIENT_APPROVAL_AUTHORITY' || error.code === 'GOVERNANCE_DECISION_REQUIRED') {
      base = messageFromError(
        error,
        error.code === 'GOVERNANCE_DECISION_REQUIRED'
          ? 'A governance decision record is required before approval.'
          : 'You do not have sufficient approval authority.',
      )
      const authorityLabel = humanizeIdentifier(requiredAuthority)
      if (authorityLabel) base = `${base} Required level: ${authorityLabel}.`
    } else {
      base = messageFromError(error, 'You do not have access to this action.')
    }
  } else if (status === 404) base = messageFromError(error, 'This record is not available.')
  else if (status === 409) {
    if (error.code === 'APPRAISAL_CHECKLIST_INCOMPLETE') {
      base = messageFromError(error, 'Complete the appraisal checklist before recommending this loan.')
    } else if (error.code === 'UNRESOLVED_APPROVAL_POLICY') {
      base = 'The approval policy has no board approval path. Contact operations to resolve the required authority.'
    } else if (error.code === 'AUTHORITY_LEVEL_INSUFFICIENT') {
      base = 'The selected authority cannot approve this amount. Record a decision from the required authority or higher.'
    } else if (error.code === 'REFERRAL_REQUIRED') {
      base = 'The managing director must refer this file to the committee before you can record a decision.'
    } else if (error.code === 'APPROVAL_AUTHORITY_NOT_CONFIGURED') {
      base = messageFromError(
        error,
        'Approval authority rules are not configured yet. Contact operations.',
      )
    } else if (error.code === 'AGREEMENT_VERSION_MISMATCH') {
      base = messageFromError(
        error,
        'The agreement changed. Reload the offer, review the current terms, then accept again.',
      )
    } else {
      base = messageFromError(error, 'This action is not allowed in the current state.')
    }
  }   else if (status === 400) base = messageFromError(error, 'Please check the details and try again.')
  else if (status === 500 || status === 502 || status === 503) {
    base = messageFromError(
      error,
      'Something went wrong on the server while submitting. Please try again in a moment. If it keeps failing, contact support and mention draft submit.',
    )
  }
  else if (status === 413) base = messageFromError(error, 'File is too large (max 10 MB).')
  else if (status === 429) base = messageFromError(error, 'Too many attempts. Please try again shortly.')

  if (blockers.length) {
    const readable = blockers
      .map((item) => lendingBlockerLabel(item) || humanizeIdentifier(item))
      .filter(Boolean)
    if (readable.length) return `${base}\n\n• ${readable.join('\n• ')}`
  }
  return sanitizeMessage(base, fallback)
}
