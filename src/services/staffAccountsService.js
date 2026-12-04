import { api } from '../api/http'

const base = '/api/auth/users/portal/privileged'

export const STAFF_ROLE_OPTIONS = [
  { value: 'LOAN_OFFICER', label: 'Loan officer', who: 'Reviews applications, verifies documents, appraises security, recommends' },
  { value: 'MANAGING_DIRECTOR', label: 'Managing director', who: 'Refers to committee, confirms guarantees, disburses' },
  { value: 'CREDIT_COMMITTEE', label: 'Credit committee', who: 'Records committee evidence, approves or rejects' },
  { value: 'ACCOUNTANT', label: 'Accountant', who: 'Records bank repayments with a payment proof, views all loans and their financials' },
  { value: 'SUPPORT_AGENT', label: 'Support agent', who: 'Tier 1 support' },
  { value: 'PLATFORM_ADMIN', label: 'Platform admin', who: 'Platform / marketplace admin' },
  { value: 'TRUST_ADMIN', label: 'Trust admin', who: 'Users, roles, staff accounts, disputes, freezes, audit' },
]

export const STAFF_ROLE_LABELS = Object.fromEntries(STAFF_ROLE_OPTIONS.map((role) => [role.value, role.label]))

export const REASON_CODE_OPTIONS = [
  { value: 'NEW_HIRE', label: 'New hire' },
  { value: 'ROLE_CHANGE', label: 'Role change' },
  { value: 'COVER', label: 'Temporary cover' },
]

function text(value) {
  const next = String(value ?? '').trim()
  return next || null
}

/** POST /provision — create a staff account, or add a role to an existing staff member. */
export function provisionStaffAccount({ email, targetRole, reasonCode, reasonDetail, ticketReference, validUntil }) {
  return api.post(`${base}/provision`, {
    email: String(email || '').trim().toLowerCase(),
    targetRole,
    reasonCode: String(reasonCode || '').trim(),
    reasonDetail: text(reasonDetail),
    ticketReference: text(ticketReference),
    validUntil: validUntil ? new Date(validUntil).toISOString() : null,
  })
}

export function getStaffDashboard() {
  return api.get(`${base}/dashboard`)
}

export function resendStaffInvite(userId) {
  return api.post(`${base}/invites/resend/${encodeURIComponent(userId)}`)
}

export function revokeStaffRole(userId, role, reason) {
  return api.post(`${base}/revoke/${encodeURIComponent(userId)}/${encodeURIComponent(role)}`, {
    reason: String(reason || '').trim(),
  })
}

/** DELETE /staff/{userId} — closes the account for good and removes every role. The server refuses your own account. */
export function deleteStaffAccount(userId, reason) {
  return api.delete(`${base}/staff/${encodeURIComponent(userId)}`, {
    body: { reason: String(reason || '').trim() },
  })
}

/** Dashboard rows are one per role; group them into one entry per person. */
export function groupStaffRows(rows) {
  const people = new Map()
  for (const row of Array.isArray(rows) ? rows : []) {
    const key = row.userId || row.email
    if (!key) continue
    if (!people.has(key)) people.set(key, { userId: row.userId, email: row.email, roles: [] })
    people.get(key).roles.push(row)
  }
  return [...people.values()].sort((a, b) => String(a.email).localeCompare(String(b.email)))
}
