import { api } from '../api/http'
import { FORM_TO_API } from '../constants/lending'
import { toQuery } from '../api/query'
import { LOAN_USE_LABELS } from '../utils/applicationConfig'

function text(value) {
  const next = String(value ?? '').trim()
  return next || null
}

function amount(value) {
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

/**
 * Guest pre-application (no account).
 * POST /api/lending/open/pre-applications → 202 + email with claim / account steps.
 *
 * Backend validates (among others): fullName, phone, purpose, monthlyIncome,
 * employmentStatus, consent — field names must match.
 */
export function buildPreApplicationBody(values = {}) {
  const productKey = values.productType || values.loanType
  const productType =
    FORM_TO_API.productType?.[productKey] ||
    (productKey && String(productKey).includes('_') ? String(productKey).toUpperCase() : null)

  const firstname = text(values.firstname)
  const lastname = text(values.lastname)
  const fullName =
    text(values.fullName) ||
    [firstname, lastname].filter(Boolean).join(' ').trim() ||
    null

  const phone = text(values.phone || values.phoneNumber)
  const purposeKey = values.purpose
  const purpose =
    text(values.purposeDetail) ||
    LOAN_USE_LABELS[purposeKey] ||
    text(purposeKey)

  const employmentStatus =
    FORM_TO_API.employmentStatus?.[values.employmentStatus] ||
    text(values.employmentStatus)?.toUpperCase() ||
    null

  const consent = values.consent ?? values.optedIn
  const monthlyIncome = amount(values.monthlyIncome)

  return {
    fullName,
    firstname,
    lastname,
    email: text(values.email),
    phone,
    phoneNumber: phone,
    countryCode: text(values.countryCode)?.toUpperCase() || 'RW',
    purpose,
    monthlyIncome,
    employmentStatus,
    consent: consent === true || consent === false ? Boolean(consent) : null,
    optedIn: Boolean(consent),
    requestedAmount: amount(values.requestedAmount ?? values.amount),
    requestedTenureMonths: amount(values.requestedTenureMonths ?? values.tenureMonths),
    productType,
  }
}

export function createPreApplication(values) {
  return api.post('/api/lending/open/pre-applications', buildPreApplicationBody(values), {
    auth: false,
    unwrapData: false,
  })
}

/** Claim after sign-up / sign-in using the token from the email link. */
export function claimPreApplication(token) {
  return api.post('/api/lending/pre-applications/claim', {
    token: String(token || '').trim(),
  })
}

export function listMyPreApplications(params = {}) {
  return api.get(`/api/lending/pre-applications${toQuery(params)}`)
}

export function listAdminPreApplications(params = {}) {
  return api.get(`/api/lending/admin/pre-applications${toQuery(params)}`)
}

export function getAdminPreApplication(id) {
  return api.get(`/api/lending/admin/pre-applications/${id}`)
}

export function followUpAdminPreApplication(id, payload = {}) {
  return api.post(`/api/lending/admin/pre-applications/${id}/follow-ups`, payload)
}

/** Final: the claim link stops working. Needs DEFER_LOAN. */
export function closeAdminPreApplication(id, reason) {
  return api.post(`/api/lending/admin/pre-applications/${id}/close`, { reason: String(reason || '').trim() })
}

/** Staff attaches a document the applicant handed over (claimed pre-apps only). */
export function uploadAdminPreApplicationDocument(id, { documentType, receivedVia, file }) {
  const form = new FormData()
  form.append('documentType', documentType)
  form.append('receivedVia', receivedVia)
  form.append('file', file)
  return api.post(`/api/lending/admin/pre-applications/${id}/documents`, form)
}
