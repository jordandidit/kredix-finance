import { parseAmount } from './currency.js'

/**
 * Guarantor confirmation (backend dependency 6).
 * Two ways a confirmation can arrive:
 *  - GUARANTOR_EMAIL: the guarantor used the emailed link and email code themselves.
 *  - OFFICER_RECORDED: a loan officer recorded it (no email, no response, or in person).
 * No SMS is used anywhere in this flow.
 */
export const GUARANTOR_CONFIRMATION_STATUS_LABELS = {
  PENDING: 'Invitation sent',
  VERIFIED: 'Email verified',
  CONFIRMED: 'Confirmed',
  DECLINED: 'Declined',
  EXPIRED: 'Invitation expired',
  CANCELLED: 'Cancelled',
  RECONFIRMATION_REQUIRED: 'Needs to confirm again',
}

export const CONFIRMATION_SOURCE_LABELS = {
  GUARANTOR_EMAIL: 'by the guarantor (email link)',
  OFFICER_RECORDED: 'recorded by an officer',
}

export const OFFICER_METHODS = [
  { value: 'IN_PERSON', label: 'In person at Kredix' },
  { value: 'FIELD_VISIT', label: 'Field visit' },
  { value: 'PHONE_CALL', label: 'Phone call' },
  { value: 'EMAIL_REPLY', label: 'Email reply' },
]

export const OFFICER_OUTCOMES = [
  { value: 'CONFIRMED', label: 'Guarantor confirmed' },
  { value: 'DECLINED', label: 'Guarantor declined' },
]

export function guarantorStatusLabel(status, source) {
  const label = GUARANTOR_CONFIRMATION_STATUS_LABELS[status]
  if (!label) return 'Not invited yet'
  const by = CONFIRMATION_SOURCE_LABELS[source]
  return by && ['CONFIRMED', 'DECLINED'].includes(status) ? `${label} · ${by}` : label
}

export function emptyOfficerRecord() {
  return {
    outcome: '',
    method: '',
    evidenceNotes: '',
    evidenceDocumentId: '',
    declarationByGuarantor: false,
    monthlyIncome: '',
    monthlyObligations: '',
    guaranteesOthers: '',
    installmentsGuaranteedForOthers: '',
  }
}

const isAmount = value => {
  const n = parseAmount(value)
  return n !== '' && n >= 0
}

/** Field errors for the officer form. Finances are needed only when the guarantor confirmed. */
export function officerRecordErrors(form) {
  const errors = {}
  if (!OFFICER_OUTCOMES.some(o => o.value === form.outcome)) errors.outcome = 'Choose the outcome.'
  if (!OFFICER_METHODS.some(m => m.value === form.method)) errors.method = 'Choose how you confirmed it.'
  if (String(form.evidenceNotes || '').trim().length < 10) {
    errors.evidenceNotes = 'Describe the evidence: who you spoke to, when, and what was checked.'
  }
  if (form.outcome === 'CONFIRMED') {
    if (form.declarationByGuarantor !== true) {
      errors.declarationByGuarantor = 'The guarantor must accept the declaration themselves.'
    }
    if (!isAmount(form.monthlyIncome)) errors.monthlyIncome = 'Enter the guarantor’s monthly income.'
    if (!isAmount(form.monthlyObligations)) errors.monthlyObligations = 'Enter the guarantor’s monthly obligations (0 if none).'
    if (!['yes', 'no'].includes(form.guaranteesOthers)) errors.guaranteesOthers = 'Answer whether they guarantee other loans.'
    if (form.guaranteesOthers === 'yes' && !isAmount(form.installmentsGuaranteedForOthers)) {
      errors.installmentsGuaranteedForOthers = 'Enter the monthly instalments they already guarantee.'
    }
  }
  return errors
}

/** Payload proposal for backend dependency 6. The server adds the officer ID and the time. */
export function buildOfficerGuarantorRecord(form) {
  const record = {
    outcome: form.outcome,
    source: 'OFFICER_RECORDED',
    method: form.method,
    evidenceNotes: String(form.evidenceNotes).trim(),
    ...(String(form.evidenceDocumentId || '').trim() && { evidenceDocumentId: String(form.evidenceDocumentId).trim() }),
  }
  if (form.outcome !== 'CONFIRMED') return record
  const guarantees = form.guaranteesOthers === 'yes'
  return {
    ...record,
    declarationAcceptedByGuarantor: true,
    finances: {
      monthlyIncome: parseAmount(form.monthlyIncome),
      monthlyObligations: parseAmount(form.monthlyObligations),
      guaranteesOthers: guarantees,
      ...(guarantees && { installmentsGuaranteedForOthers: parseAmount(form.installmentsGuaranteedForOthers) }),
    },
  }
}

/**
 * The guarantor must confirm again when the approved terms are heavier than what they agreed to.
 * Confirmation is required before the approval decision; this catches later changes.
 */
export function reconfirmationNeeded(agreed = {}, approved = {}) {
  return ['amount', 'tenureMonths', 'installment'].some(key => {
    const before = Number(agreed[key])
    const after = Number(approved[key])
    return Number.isFinite(before) && Number.isFinite(after) && after > before
  })
}
