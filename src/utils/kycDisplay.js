import { isTechnicalDisplayText } from '../api/errors'

const SKIP_KEY =
  /(^(id|uuid|raw|json|signature|hash|url|href|path|endpoint|trace|payload|timestamp|token|code)$)|jobid|partnerid|partnerparam|smile|apikey|callback|webhook|correlation|requestid|stack|exception/i

const SKIP_OBJECT_KEY = /^(actions|partnerparams|imagelinks|raw|payload|headers|debug|trace|links)$/i

const STATUS_HEADLINES = {
  VERIFIED: 'Verified',
  APPROVED: 'Verified',
  PASSED: 'Verified',
  SUCCESS: 'Verified',
  COMPLETE: 'Verified',
  COMPLETED: 'Verified',
  PENDING: 'Verification in progress',
  PROCESSING: 'Verification in progress',
  IN_PROGRESS: 'Verification in progress',
  FAILED: 'Verification unsuccessful',
  REJECTED: 'Verification unsuccessful',
  EXPIRED: 'Verification expired',
  NOT_STARTED: 'Not verified yet',
}

function compactKey(key) {
  return String(key || '').replace(/[._\s-]/g, '')
}

function isSkippedKey(key) {
  return SKIP_KEY.test(key) || SKIP_KEY.test(compactKey(key)) || SKIP_OBJECT_KEY.test(compactKey(key))
}

function isSkippedValue(value) {
  if (value == null) return true
  if (typeof value !== 'string') return false
  const text = value.trim()
  if (!text) return true
  if (/^https?:\/\//i.test(text)) return true
  return isTechnicalDisplayText(text)
}

function humanLabel(key) {
  return String(key || '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[._-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
    .trim()
}

/** Flatten KYC payload objects for DefinitionList. Skips technical identifiers. */
export function flattenKycFields(value, prefix = '') {
  if (value == null) return []
  if (typeof value !== 'object') {
    if (isSkippedValue(value)) return []
    return [{ label: humanLabel(prefix) || 'Value', value: String(value) }]
  }
  if (Array.isArray(value)) {
    if (!value.length) return []
    const readable = value
      .map((item) => (typeof item === 'object' ? null : String(item)))
      .filter((item) => item && !isSkippedValue(item))
    if (!readable.length) return []
    return [{ label: humanLabel(prefix) || 'Items', value: readable.join(', '), wide: true }]
  }

  const entries = []
  for (const [key, nested] of Object.entries(value)) {
    if (isSkippedKey(key) || nested == null) continue
    const label = prefix ? `${prefix} ${key}` : key
    if (typeof nested === 'object') {
      if (SKIP_OBJECT_KEY.test(compactKey(key))) continue
      entries.push(...flattenKycFields(nested, label))
    } else if (typeof nested === 'boolean') {
      entries.push({ label: humanLabel(label), value: nested ? 'Yes' : 'No' })
    } else if (!isSkippedValue(nested)) {
      entries.push({ label: humanLabel(label), value: String(nested) })
    }
  }
  return entries
}

export function kycVerifiedFromPayload(payload, userVerified = false) {
  if (userVerified) return true
  if (!payload || typeof payload !== 'object') return false
  if (payload.verified === true || payload.kycVerified === true) return true
  const status = String(
    payload.status || payload.kycStatus || payload.verificationStatus || payload.state || '',
  ).toUpperCase()
  return ['VERIFIED', 'APPROVED', 'PASSED', 'SUCCESS', 'COMPLETE', 'COMPLETED'].includes(status)
}

export function kycStatusHeadline(payload) {
  if (!payload) return null
  if (typeof payload === 'string') {
    if (isTechnicalDisplayText(payload)) return null
    return STATUS_HEADLINES[payload.toUpperCase()] || humanLabel(payload)
  }
  const raw =
    payload.status ||
    payload.kycStatus ||
    payload.verificationStatus ||
    payload.state ||
    payload.result ||
    null
  if (!raw) return null
  const key = String(raw).toUpperCase()
  if (STATUS_HEADLINES[key]) return STATUS_HEADLINES[key]
  if (isTechnicalDisplayText(String(raw))) return null
  return humanLabel(raw)
}
