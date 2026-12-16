/**
 * Decision brief for the MD and credit committee (pure — safe for Node tests).
 * Collects what a decision-maker needs from data the file already loads; it decides nothing.
 */

import { applicableSections } from './appraisalChecklist.js'

/** Recommendation rationale shorter than this is flagged as weak (same minimum the officer form uses). */
export const RATIONALE_MIN = 40

function list(value) {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.content)) return value.content
  if (Array.isArray(value?.items)) return value.items
  return []
}

function direction(value) {
  const raw = String(value || '').toUpperCase()
  if (!raw) return null
  if (raw.includes('DECLIN') || raw.includes('REJECT')) return 'DECLINE'
  if (raw.includes('APPROV')) return 'APPROVAL'
  return null
}

function personOf(record) {
  if (!record || typeof record !== 'object') return null
  return (
    record.reviewerName ||
    record.reviewedByName ||
    record.createdByName ||
    record.referredByName ||
    record.reviewedBy ||
    record.referredBy ||
    record.createdBy ||
    null
  )
}

function numberOrNull(value) {
  if (value === null || value === undefined || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

/** Counts only the questions that apply to this applicant: the same set the officer answers. */
export function checklistCompletion(checklist) {
  if (Number.isInteger(checklist?.answeredCount) && Number.isInteger(checklist.answerableCount)) {
    const { answeredCount: answered, answerableCount: total } = checklist
    return { available: true, answered, total, complete: answered >= total }
  }
  const all = list(checklist?.items ?? checklist)
  const hasAnswerableFlag = all.some((item) => item && typeof item === 'object' && 'answerable' in item)
  const items = hasAnswerableFlag ? applicableSections(all).items : all
  if (!items.length) return { available: false, answered: 0, total: 0, complete: false }
  const answered = items.filter((item) => Boolean(item?.currentAnswer?.answer)).length
  return { available: true, answered, total: items.length, complete: answered === items.length }
}

/**
 * @param {object} input
 * @param {object} input.loan
 * @param {object[]} [input.documents]
 * @param {object|null} [input.checklist] GET …/appraisal-checklist response
 * @param {object|null} [input.creditReview] latest CREDIT_REVIEW
 * @param {object|null} [input.committeeReferral]
 * @param {object|null} [input.assessment]
 * @param {string|null} [input.scoringSummary] only when this user could load the score
 * @param {Array<{keyUsed: string, documents: object[]}>} [input.duplicateGroups] from findDuplicateDocuments
 */
export function buildDecisionBrief({
  loan,
  documents = [],
  checklist = null,
  creditReview = null,
  committeeReferral = null,
  assessment = null,
  scoringSummary = null,
  duplicateGroups = [],
} = {}) {
  const fromLoan =
    typeof loan?.currentRecommendation === 'string'
      ? loan.currentRecommendation
      : loan?.currentRecommendation?.recommendation || loan?.currentRecommendation?.decision
  const recDirection = direction(creditReview?.recommendation || creditReview?.decision || fromLoan)
  const rationale = String(creditReview?.notes || creditReview?.comment || '').trim()

  const recommendation = {
    direction: recDirection,
    at: creditReview?.createdAt || creditReview?.reviewedAt || null,
    by: personOf(creditReview),
    rationale,
    rationaleWeak: Boolean(recDirection) && rationale.length < RATIONALE_MIN,
  }

  const referral = {
    referred: Boolean(committeeReferral),
    at: committeeReferral?.createdAt || committeeReferral?.referredAt || null,
    by: personOf(committeeReferral),
    notes: String(committeeReferral?.notes || '').trim(),
  }

  const docs = list(documents)
  const missing = list(loan?.documentSummary?.missing)
  const unverified = docs.filter((doc) => String(doc.status || '').toUpperCase() !== 'VERIFIED').length
  const groups = Array.isArray(duplicateGroups) ? duplicateGroups : []
  const duplicateFiles = [
    ...new Set(groups.flatMap((group) => group.documents.map((doc) => doc.originalFileName).filter(Boolean))),
  ]

  const crbStatus = String(assessment?.crbStatus || '').toUpperCase() || null
  const crbReference = String(assessment?.crbReference || assessment?.crbCheckReference || '').trim() || null

  const disposableIncome = numberOrNull(assessment?.disposableIncome)
  const expectedInstallment = numberOrNull(assessment?.expectedInstallment)
  const shortfall =
    disposableIncome !== null && expectedInstallment !== null && disposableIncome < expectedInstallment

  const checklistState = checklistCompletion(checklist)
  const score = scoringSummary
    ? { available: true, summary: scoringSummary }
    : { available: false, summary: null }

  const warnings = []
  if (recommendation.rationaleWeak) warnings.push("The officer's written reason is very short.")
  if (checklistState.available && !checklistState.complete) {
    warnings.push(`Appraisal checklist: ${checklistState.answered} of ${checklistState.total} answered.`)
  }
  if (groups.length) {
    const attachments = groups.reduce((sum, group) => sum + group.documents.length, 0)
    warnings.push(
      `${attachments} attachments appear to be the same file filed under more than one document type.`,
    )
  }
  if (missing.length) warnings.push(`${missing.length} required document type${missing.length === 1 ? '' : 's'} missing.`)
  if (unverified) warnings.push(`${unverified} document${unverified === 1 ? '' : 's'} not verified.`)
  if (crbStatus && crbStatus !== 'NOT_CHECKED' && !crbReference) warnings.push('CRB result has no bureau reference.')
  if (!crbStatus || crbStatus === 'NOT_CHECKED') warnings.push('CRB check not recorded.')
  if (shortfall) warnings.push('Disposable income is below the expected instalment.')

  return {
    recommendation,
    referral,
    checklist: checklistState,
    documents: { missing, unverified, duplicateGroups: groups.length, duplicateFiles },
    crb: { status: crbStatus, reference: crbReference },
    affordability: {
      disposableIncome,
      expectedInstallment,
      shortfall,
      flags: list(assessment?.reasons).map(String),
    },
    score,
    warnings,
  }
}
