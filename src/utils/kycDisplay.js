import { isTechnicalDisplayText } from '../api/errors.js'

const SKIP_KEY =
  /(^(id|uuid|raw|json|signature|hash|url|href|path|endpoint|trace|payload|timestamp|token|code)$)|jobid|partnerid|partnerparam|smile|didit|apikey|callback|webhook|correlation|requestid|stack|exception|verificationurl/i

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
  UNDER_REVIEW: "We're reviewing your documents",
  IN_REVIEW: "We're reviewing your documents",
  FAILED: 'Verification unsuccessful',
  REJECTED: 'Verification unsuccessful',
  DECLINED: 'Verification unsuccessful',
  EXPIRED: 'Verification expired',
  NOT_STARTED: 'Not verified yet',
}

const VERIFIED_STATUSES = new Set(['VERIFIED', 'APPROVED', 'PASSED', 'SUCCESS', 'COMPLETE', 'COMPLETED'])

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

export function normalizeKycStatus(payload) {
  if (!payload) return 'NOT_STARTED'
  if (typeof payload === 'string') return String(payload).toUpperCase() || 'NOT_STARTED'
  const raw =
    payload.status ||
    payload.kycStatus ||
    payload.verificationStatus ||
    payload.state ||
    payload.result ||
    ''
  return String(raw || 'NOT_STARTED').toUpperCase()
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
  return VERIFIED_STATUSES.has(normalizeKycStatus(payload))
}

export function kycStatusHeadline(payload) {
  if (!payload) return null
  if (typeof payload === 'string') {
    if (isTechnicalDisplayText(payload)) return null
    const key = payload.toUpperCase()
    return STATUS_HEADLINES[key] || humanLabel(payload)
  }
  const key = normalizeKycStatus(payload)
  if (STATUS_HEADLINES[key]) return STATUS_HEADLINES[key]
  if (isTechnicalDisplayText(key)) return null
  return humanLabel(key)
}

/** Borrower-facing copy when status is FAILED (by Didit resultCode). */
export function kycFailureMessage(resultCode) {
  switch (String(resultCode || '').toUpperCase()) {
    case 'DECLINED':
      return "We couldn't verify your identity. Please try again with a clear photo of a valid ID."
    case 'ABANDONED':
      return "Your verification wasn't finished. Start again when you're ready."
    case 'EXPIRED':
      return 'Your verification link expired. Start again.'
    case 'KYC_EXPIRED':
      return 'Your ID document has expired. Verify again with a valid document.'
    case 'PROVIDER_ERROR':
    default:
      return 'Verification is temporarily unavailable. Please try again.'
  }
}

export function kycActionLabel(status) {
  const key = String(status || '').toUpperCase()
  if (key === 'PENDING') return 'Continue verification'
  if (key === 'FAILED') return 'Try again'
  return 'Verify my ID'
}

function nameKey(value) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim().split(/\s+/).sort().join(' ')
}

export function resolveKycView({ user, status, details, profile }) {
  const data = { ...status, ...details }
  const persona = data.persona || {}
  const fullName = String(data.personaVerifiedName || persona.verifiedName || data.verifiedName || '').trim()
  const dateOfBirth = String(data.personaVerifiedDateOfBirth || data.personaVerifiedDob ||
    persona.verifiedDateOfBirth || persona.verifiedDob || data.verifiedDateOfBirth || data.verifiedDob || data.dateOfBirth || '').slice(0, 10)
  const nationalId = data.personaVerifiedIdNumber || data.personaVerifiedNationalId || persona.verifiedIdNumber ||
    data.verifiedIdNumber || data.verifiedNationalId || data.nationalIdOrPassport || data.nationalId
  const account = { ...user, ...profile }
  const first = account.firstname || account.firstName
  const last = account.lastname || account.lastName
  const name = first && last ? [first, last].join(' ') : account.fullName || account.name
  const dates = [user?.dateOfBirth, user?.dob, user?.birthDate, profile?.dateOfBirth, profile?.dob, profile?.birthDate]
  const wrongName = fullName && name && nameKey(fullName) !== nameKey(name)
  const wrongDate = dateOfBirth && dates.some(dob => dob && dateOfBirth !== String(dob).slice(0, 10))
  const verified = user?.kycVerified || kycVerifiedFromPayload(status) || kycVerifiedFromPayload(details)
  const codes = [status, details, user?.kycStatus].map(normalizeKycStatus)
  function view(state, title, body, tone, action) {
    const fields = state === 'verified' ? {
      fullName,
      dateOfBirth: /^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth) ? dateOfBirth : '',
      nationalId,
    } : {}
    const prefill = Object.fromEntries(Object.entries(fields).filter(([, value]) => value && !/[*•]/.test(value)))
    return { state, title, body, tone, action, prefill, dateOfBirth,
      maskedName: fullName ? fullName.split(/\s+/)[0] + ' •••' : '' }
  }
  if (wrongName || wrongDate) {
    const field = wrongName ? 'name' : 'date of birth'
    return view('mismatch', 'We need to recheck your identity',
      "The " + field + " on your ID doesn't match your account. Contact Kredix before applying.", 'warning', 'contact')
  }
  if (codes.some(code => ['FAILED', 'EXPIRED', 'REJECTED', 'DECLINED'].includes(code))) {
    return verified
      ? view('failed', 'We need to recheck your identity', 'Contact Kredix before applying.', 'warning', 'contact')
      : view('failed', 'Verification unsuccessful', 'Try again with a valid ID.', 'warning', 'retry')
  }
  if (codes.some(code => ['PENDING', 'PROCESSING', 'IN_PROGRESS', 'UNDER_REVIEW', 'IN_REVIEW'].includes(code))) {
    return view('in_progress', 'Verification in progress', 'We are checking your identity.', 'info',
      codes.includes('PENDING') ? 'continue' : 'refresh')
  }
  if (verified) return view('verified', 'Verified', 'You can continue to a financing application.', 'success', 'apply')
  return view('not_started', 'Not verified yet', 'Start a secure identity check.', 'info', 'start')
}
