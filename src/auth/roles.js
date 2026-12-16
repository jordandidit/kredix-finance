import { PERMISSIONS, ROLES } from '../constants/lending.js'

function list(value) {
  return Array.isArray(value) ? value : []
}

export function roleNamesOf(user) {
  const names = list(user?.roleNames)
  if (names.length) return names
  return list(user?.roles)
    .map((role) => (typeof role === 'string' ? role : role?.name))
    .filter(Boolean)
}

export function permissionsOf(user) {
  const direct = list(user?.permissions).map((item) => (typeof item === 'string' ? item : item?.name))
  const fromRoles = list(user?.roles).flatMap((role) => {
    if (!role || typeof role === 'string') return []
    return list(role.permissions).map((permission) =>
      typeof permission === 'string' ? permission : permission?.name,
    )
  })
  const fromAuthorities = list(user?.authorities).map((item) => String(item || '').replace(/^ROLE_/, ''))
  return [...new Set([...direct, ...fromRoles, ...fromAuthorities].filter(Boolean))]
}

export function hasRole(user, role) {
  const names = roleNamesOf(user)
  return names.includes(role) || names.includes(`ROLE_${role}`)
}

export function hasPermission(user, permission) {
  const permissions = permissionsOf(user)
  const names = roleNamesOf(user)
  return (
    permissions.includes(permission) ||
    names.includes(permission) ||
    names.includes(`ROLE_${permission}`)
  )
}

/** Gate UI on authorities (permissions), not role names — roles are reconfigurable. */
export function isStaffUser(user) {
  return (
    canReviewKycIdentity(user) ||
    hasPermission(user, PERMISSIONS.VIEW_ALL_LOANS) ||
    hasPermission(user, PERMISSIONS.VIEW_LOAN_FINANCIALS) ||
    hasPermission(user, PERMISSIONS.RECOMMEND_LOAN) ||
    hasPermission(user, PERMISSIONS.APPROVE_LOAN) ||
    hasPermission(user, PERMISSIONS.DISBURSE_LOAN) ||
    hasPermission(user, PERMISSIONS.RECORD_BANK_REPAYMENT) ||
    hasRole(user, ROLES.LOAN_OFFICER) ||
    hasRole(user, ROLES.MANAGING_DIRECTOR) ||
    hasRole(user, ROLES.CREDIT_COMMITTEE) ||
    hasRole(user, ROLES.ACCOUNTANT) ||
    hasRole(user, ROLES.CREDIT_OFFICER) ||
    hasRole(user, ROLES.TRUST_ADMIN) ||
    hasRole(user, ROLES.ADMIN)
  )
}

export function isTrustAdmin(user) {
  return hasRole(user, ROLES.TRUST_ADMIN) || hasRole(user, ROLES.ADMIN)
}

export function isLoanOfficer(user) {
  return hasRole(user, ROLES.LOAN_OFFICER) || hasRole(user, ROLES.CREDIT_OFFICER)
}

export function isManagingDirector(user) {
  return hasRole(user, ROLES.MANAGING_DIRECTOR)
}

/** @deprecated Prefer isLoanOfficer — CREDIT_OFFICER seed may only have VIEW_USERS. */
export function isCreditOfficer(user) {
  return isLoanOfficer(user)
}

/**
 * Borrower portal access: explicit USER/client role, or any non-staff account.
 * Staff-only accounts stay in the operations console.
 */
export function isBorrowerUser(user) {
  if (hasRole(user, ROLES.USER)) return true
  if (isStaffUser(user)) return false
  return Boolean(user)
}

export function canRecommend(user) {
  return hasPermission(user, PERMISSIONS.RECOMMEND_LOAN)
}

/** Manual CRB / collateral / guarantor / RATIOS — APPRAISE_LOAN_SECURITY only. */
export function canRecordCrb(user) {
  return hasPermission(user, PERMISSIONS.APPRAISE_LOAN_SECURITY)
}

export function canAppraiseSecurity(user) {
  return hasPermission(user, PERMISSIONS.APPRAISE_LOAN_SECURITY)
}

export function canDefer(user) {
  return hasPermission(user, PERMISSIONS.DEFER_LOAN)
}

export function canApprove(user) {
  return hasPermission(user, PERMISSIONS.APPROVE_LOAN)
}

export function canReject(user) {
  return hasPermission(user, PERMISSIONS.REJECT_LOAN)
}

export function canDisburse(user) {
  return hasPermission(user, PERMISSIONS.DISBURSE_LOAN)
}

/** Document verify/reject — VERIFY_LOAN_DOCUMENT (not APPROVE_LOAN). */
export function canPatchDocuments(user) {
  return hasPermission(user, PERMISSIONS.VERIFY_LOAN_DOCUMENT)
}

/** Staff acting for borrower (uploads + info-request staff-response). */
export function canUploadStaffLoanDocument(user) {
  return hasPermission(user, PERMISSIONS.UPLOAD_STAFF_LOAN_DOCUMENT)
}

/** Create conditions / record governance — APPROVE_LOAN. */
export function canCreateConditions(user) {
  return canApprove(user)
}

export function canRecordGovernance(user) {
  return hasPermission(user, PERMISSIONS.RECORD_COMMITTEE_EVIDENCE)
}

/** Satisfy / waive / reopen ordinary conditions — APPROVE_LOAN (MD only confirms guarantees). */
export function canUpdateConditions(user) {
  return canApprove(user)
}

export function canReferToCommittee(user) {
  return hasPermission(user, PERMISSIONS.REFER_LOAN_TO_COMMITTEE)
}

export function canConfirmGuarantee(user) {
  return hasPermission(user, PERMISSIONS.CONFIRM_GUARANTEE_EXECUTION)
}

export function canViewAllLoans(user) {
  return hasPermission(user, PERMISSIONS.VIEW_ALL_LOANS)
}

export function canViewAuditLog(user) {
  return hasPermission(user, PERMISSIONS.VIEW_LOGS)
}

export function canReviewKycIdentity(user) {
  return hasPermission(user, PERMISSIONS.REVIEW_KYC_IDENTITY)
}

export function canViewRoles(user) {
  return hasPermission(user, PERMISSIONS.VIEW_ROLES)
}

export function canViewLoanFinancials(user) {
  return hasPermission(user, PERMISSIONS.VIEW_LOAN_FINANCIALS)
}

export function canApplyLoan(user) {
  if (!user) return false
  if (isStaffUser(user) && !isBorrowerUser(user)) return false
  return (
    hasPermission(user, PERMISSIONS.APPLY_LOAN) ||
    hasRole(user, ROLES.USER) ||
    isBorrowerUser(user)
  )
}

export function canViewOwnLoans(user) {
  if (!user) return false
  return (
    hasPermission(user, PERMISSIONS.VIEW_OWN_LOANS) ||
    hasRole(user, ROLES.USER) ||
    isBorrowerUser(user)
  )
}

export function canUploadLoanDocument(user) {
  return hasPermission(user, PERMISSIONS.UPLOAD_LOAN_DOCUMENT) || canViewOwnLoans(user)
}

export function canAcceptLoan(user) {
  return hasPermission(user, PERMISSIONS.ACCEPT_LOAN) || canViewOwnLoans(user)
}

export function canDeclineLoan(user) {
  return hasPermission(user, PERMISSIONS.DECLINE_LOAN) || canViewOwnLoans(user)
}

export function canRepayLoan(user) {
  return hasPermission(user, PERMISSIONS.REPAY_LOAN) || canViewOwnLoans(user)
}

export function canRecordRepayment(user) {
  return hasPermission(user, PERMISSIONS.RECORD_BANK_REPAYMENT)
}

export function displayName(user) {
  const full = [user?.firstname, user?.lastname].filter(Boolean).join(' ').trim()
  return full || user?.username || user?.email || 'Account'
}

export function homePathFor(user) {
  if (!user) return '/login'
  if (isStaffUser(user)) return '/staff/dashboard'
  return '/loans'
}

/** Same-origin relative path only. Reject protocol-relative and absolute URLs. */
export function sanitizeReturnPath(next) {
  if (!next || typeof next !== 'string') return null
  const trimmed = next.trim()
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) return null
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) return null
  try {
    const url = new URL(trimmed, 'https://kredix.local')
    if (url.origin !== 'https://kredix.local') return null
    const path = `${url.pathname}${url.search}${url.hash}`
    if (!path.startsWith('/') || path.startsWith('//')) return null
    return path
  } catch {
    return null
  }
}

function isBorrowerReturnPath(path) {
  return (
    path === '/loans' ||
    path.startsWith('/loans/') ||
    path === '/apply' ||
    path.startsWith('/apply') ||
    path === '/kyc' ||
    path.startsWith('/kyc') ||
    path === '/profile' ||
    path.startsWith('/profile') ||
    path === '/claim' ||
    path.startsWith('/claim') ||
    path.startsWith('/reset-password')
  )
}

function isStaffReturnPath(path) {
  return path === '/staff' || path.startsWith('/staff/')
}

/** Honor ?next= only when the destination matches the account's portal. */
export function postLoginPathFor(user, next) {
  const path = sanitizeReturnPath(next)
  if (!path) return homePathFor(user)
  if (isStaffUser(user) && isStaffReturnPath(path)) return path
  if (isStaffUser(user) && (path === '/profile' || path.startsWith('/profile'))) return '/staff/profile'
  if (isBorrowerUser(user) && isBorrowerReturnPath(path) && !isStaffReturnPath(path)) return path
  return homePathFor(user)
}
