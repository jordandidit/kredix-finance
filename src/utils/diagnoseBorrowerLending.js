import { getCurrentUser } from '../services/authService'
import { createApplicationDraft } from '../services/draftService'
import { stripRolePrefix } from '../auth/normalizeUser'

function permissionNames(user) {
  const fromPermissions = Array.isArray(user?.permissions)
    ? user.permissions.map((item) => (typeof item === 'string' ? item : item?.name))
    : []
  const fromAuthorities = Array.isArray(user?.authorities)
    ? user.authorities.map((item) => String(item || ''))
    : []
  const fromRoles = Array.isArray(user?.roles)
    ? user.roles.flatMap((role) => {
        if (!role || typeof role === 'string') return []
        return Array.isArray(role.permissions)
          ? role.permissions.map((p) => (typeof p === 'string' ? p : p?.name))
          : []
      })
    : []
  return [...new Set([...fromPermissions, ...fromAuthorities, ...fromRoles].map(stripRolePrefix).filter(Boolean))]
}

/**
 * 30-second diagnosis from KREDIX-BORROWER-LOAN-ENDPOINTS.md §1.
 * Call with the same session the failing lending request used.
 */
export async function diagnoseBorrowerLending() {
  const out = {
    currentUserOk: false,
    hasApplyLoan: false,
    draftCreateOk: false,
    roleNames: [],
    permissions: [],
    draftId: null,
    summary: '',
  }

  try {
    const me = await getCurrentUser()
    out.currentUserOk = true
    out.roleNames = Array.isArray(me?.roleNames)
      ? me.roleNames.map(stripRolePrefix)
      : []
    out.permissions = permissionNames(me)
    out.hasApplyLoan = out.permissions.includes('APPLY_LOAN')
  } catch (error) {
    out.summary = `current-user failed (${error?.status || 'network'}): ${
      error?.message || 'Sign in again — token may be revoked or expired.'
    }`
    return out
  }

  if (!out.hasApplyLoan) {
    out.summary = `Signed in, but this account has no APPLY_LOAN permission (roles: ${
      out.roleNames.join(', ') || 'none'
    }). Use a USER/borrower account, or fix the USER role permissions in auth-service.`
    return out
  }

  try {
    const draft = await createApplicationDraft()
    out.draftCreateOk = Boolean(draft?.id)
    out.draftId = draft?.id || null
    if (!out.draftCreateOk) {
      out.summary =
        'APPLY_LOAN is present, but POST /application-drafts returned no draft id. Check the response shape / gateway unwrap.'
      return out
    }
    out.summary = `Auth OK (APPLY_LOAN). Active draft ${out.draftId}. If PATCH still fails, check lending-service → auth-service connectivity (doc Cause C).`
  } catch (error) {
    out.summary = `POST /application-drafts failed (${error?.status || 'network'}): ${
      error?.message || 'Lending could not authorize this borrower.'
    }`
  }

  return out
}

export function formatLendingFailure(error, diagnosis) {
  const parts = []
  if (error?.status) parts.push(`HTTP ${error.status}`)
  if (error?.code) parts.push(String(error.code))
  if (error?.message) parts.push(error.message)
  const head = parts.join(' · ') || 'Request failed'
  if (diagnosis?.summary) return `${head}\n\n${diagnosis.summary}`
  return head
}
