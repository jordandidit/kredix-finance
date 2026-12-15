/**
 * Governance evidence form rules (pure — safe for Node tests).
 *
 * The server stays the authority: it rejects evidence that does not match the referral or the
 * required approval authority. These rules only stop the form from inviting a wrong save.
 */

export const GOVERNANCE_AUTHORITY_LEVELS = [
  { value: 'MANAGING_DIRECTOR', rank: 1, label: 'Managing director' },
  { value: 'CREDIT_COMMITTEE', rank: 2, label: 'Credit committee' },
]

export const GOVERNANCE_DECISIONS = [
  { value: 'APPROVED', label: 'Approved' },
  { value: 'APPROVED_WITH_CONDITIONS', label: 'Approved with conditions' },
  { value: 'DECLINED', label: 'Declined' },
]

/** Minimum note length when the recorded decision goes against the officer's recommendation. */
export const OVERRULE_NOTES_MIN = 20

const authorityRank = new Map(GOVERNANCE_AUTHORITY_LEVELS.map(({ value, rank }) => [value, rank]))

export function authorityLabel(value) {
  return GOVERNANCE_AUTHORITY_LEVELS.find((item) => item.value === value)?.label || ''
}

export function decisionLabel(value) {
  return GOVERNANCE_DECISIONS.find((item) => item.value === value)?.label || ''
}

/** The authority level the server says this loan needs, when it is known and valid. */
export function requiredAuthorityOf(approvalAuthority) {
  const value = String(approvalAuthority?.requiredAuthority || '').toUpperCase()
  return authorityRank.has(value) ? value : null
}

/**
 * Direction of the recommendation the committee is deciding on: 'DECLINE', 'APPROVAL' or null.
 * Prefers the referral (what was actually referred) over the latest review.
 */
export function referredRecommendation({ committeeReferral = null, creditReview = null } = {}) {
  const raw = String(
    committeeReferral?.recommendation ||
      committeeReferral?.recommendationType ||
      creditReview?.recommendation ||
      creditReview?.decision ||
      '',
  ).toUpperCase()
  if (!raw) return null
  if (raw.includes('DECLIN') || raw.includes('REJECT')) return 'DECLINE'
  if (raw.includes('APPROV')) return 'APPROVAL'
  return null
}

/** A decline referral accepts only DECLINED evidence (server rule POSITIVE_RECOMMENDATION_REQUIRED). */
export function allowedDecisions(recommendation) {
  if (recommendation === 'DECLINE') return GOVERNANCE_DECISIONS.filter((item) => item.value === 'DECLINED')
  return [...GOVERNANCE_DECISIONS]
}

/** Nothing is pre-selected except the authority the server requires, when known. */
export function initialGovernanceForm({ approvalAuthority = null } = {}) {
  return {
    authorityLevel: requiredAuthorityOf(approvalAuthority) || '',
    decision: '',
    decisionReference: '',
    meetingReference: '',
    decisionDate: '',
    notes: '',
    evidenceDocumentId: '',
  }
}

function isOverrule(decision, recommendation) {
  if (!decision || !recommendation) return false
  if (recommendation === 'APPROVAL') return decision === 'DECLINED'
  if (recommendation === 'DECLINE') return decision !== 'DECLINED'
  return false
}

function todayIso(now) {
  const date = now instanceof Date ? now : new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/**
 * @returns {{ valid: boolean, errors: Record<string, string>, overrule: boolean }}
 */
export function validateGovernanceForm(
  form,
  { approvalAuthority = null, recommendation = null, now = new Date() } = {},
) {
  const errors = {}
  const authority = String(form?.authorityLevel || '')
  const decision = String(form?.decision || '')
  const required = requiredAuthorityOf(approvalAuthority)

  if (!authority) errors.authorityLevel = 'Choose the authority that made this decision.'
  else if (!authorityRank.has(authority)) errors.authorityLevel = 'Choose a valid authority level.'
  else if (decision === 'APPROVED' || decision === 'APPROVED_WITH_CONDITIONS') {
    if (required && authorityRank.get(authority) < authorityRank.get(required)) {
      errors.authorityLevel = `Approval requires at least the ${authorityLabel(required).toLowerCase()}.`
    }
  }

  const allowed = allowedDecisions(recommendation).map((item) => item.value)
  if (!decision) errors.decision = 'Choose the decision that was made.'
  else if (!allowed.includes(decision)) {
    errors.decision = 'This file was referred with a decline recommendation, so only a decline can be recorded.'
  }

  if (!String(form?.decisionReference || '').trim()) {
    errors.decisionReference = 'Enter the decision reference.'
  }

  const date = String(form?.decisionDate || '')
  if (!date) errors.decisionDate = 'Enter the date the decision was made.'
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) errors.decisionDate = 'Enter a valid date.'
  else if (date > todayIso(now)) errors.decisionDate = 'The decision date cannot be in the future.'

  const overrule = isOverrule(decision, recommendation)
  if (overrule && String(form?.notes || '').trim().length < OVERRULE_NOTES_MIN) {
    errors.notes = `This decision differs from the officer's recommendation. Explain why (at least ${OVERRULE_NOTES_MIN} characters).`
  }

  return { valid: Object.keys(errors).length === 0, errors, overrule }
}

/** One sentence for the confirmation dialog. */
export function governanceSummary(form) {
  const authority = authorityLabel(form?.authorityLevel) || 'Unknown authority'
  const decision = (decisionLabel(form?.decision) || 'No decision').toLowerCase()
  const parts = [`${authority}: ${decision}`]
  if (form?.decisionDate) parts.push(`on ${form.decisionDate}`)
  const ref = String(form?.decisionReference || '').trim()
  return `${parts.join(' ')}${ref ? `, reference ${ref}` : ''}.`
}

/** Request body — same shape the panel sent before (GovernanceDecisionRequest). */
export function buildGovernancePayload(form) {
  return {
    authorityLevel: form.authorityLevel,
    decision: form.decision,
    decisionReference: String(form.decisionReference || '').trim(),
    meetingReference: String(form.meetingReference || '').trim() || undefined,
    decisionDate: form.decisionDate || undefined,
    notes: String(form.notes || '').trim() || undefined,
    evidenceDocumentId: String(form.evidenceDocumentId || '').trim() || undefined,
  }
}
