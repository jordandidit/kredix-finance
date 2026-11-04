import { ROLES } from '../constants/lending'

const STAFF_ROLE_PRIORITY = [ROLES.TRUST_ADMIN, ROLES.ADMIN, ROLES.CREDIT_OFFICER, ROLES.USER]

function list(value) {
  return Array.isArray(value) ? value : []
}

function unique(values) {
  return [...new Set(values.filter(Boolean))]
}

/** Prefer staff roles (TRUST_ADMIN) over plain USER when both are present. */
export function sortRoleNames(roleNames) {
  return unique(roleNames).sort((a, b) => {
    const ai = STAFF_ROLE_PRIORITY.indexOf(a)
    const bi = STAFF_ROLE_PRIORITY.indexOf(b)
    const aRank = ai === -1 ? STAFF_ROLE_PRIORITY.length : ai
    const bRank = bi === -1 ? STAFF_ROLE_PRIORITY.length : bi
    return aRank - bRank
  })
}

export function stripRolePrefix(name) {
  return String(name || '').replace(/^ROLE_/, '')
}

export function roleNamesFromRoles(roles) {
  return unique(
    list(roles)
      .map((role) => (typeof role === 'string' ? role : role?.name))
      .map(stripRolePrefix),
  )
}

export function permissionsFromRoles(roles) {
  const fromNested = list(roles).flatMap((role) => {
    if (!role || typeof role === 'string') return []
    return list(role.permissions).map((permission) =>
      typeof permission === 'string' ? permission : permission?.name,
    )
  })
  return unique(fromNested)
}

export function permissionsFromAuthorities(authorities) {
  return unique(list(authorities).map((item) => String(item || '').replace(/^ROLE_/, '')))
}

const STAFF_ROLES = new Set([ROLES.CREDIT_OFFICER, ROLES.TRUST_ADMIN, ROLES.ADMIN])

/**
 * Only promote staff role markers from Spring authorities.
 * Do not treat a generic ROLE_USER authority as a borrower/client role —
 * that must come from the account's assigned roles / roleNames.
 */
export function roleNamesFromAuthorities(authorities) {
  return unique(
    list(authorities)
      .map((item) => stripRolePrefix(item))
      .filter((name) => STAFF_ROLES.has(name)),
  )
}

/**
 * Normalize sign-in / current-user payloads into a consistent user shape.
 * Sign-in returns nested `roles` + flat `authorities`; current-user may return `roleNames`.
 */
export function normalizeUserProfile(source = {}, extras = {}) {
  const roleNames = sortRoleNames(
    [
      ...list(source.roleNames),
      ...roleNamesFromRoles(source.roles),
      ...roleNamesFromAuthorities(source.authorities),
      ...list(extras.roleNames),
      ...roleNamesFromAuthorities(extras.authorities),
    ].map(stripRolePrefix),
  )

  const permissions = unique([
    ...list(source.permissions).map((item) => (typeof item === 'string' ? item : item?.name)),
    ...permissionsFromRoles(source.roles),
    ...permissionsFromAuthorities(source.authorities),
    ...list(extras.permissions),
  ].map(stripRolePrefix))

  const roles = list(source.roles).length ? source.roles : extras.roles || source.roles
  const trustAdminRole = list(roles).find(
    (role) => role && typeof role === 'object' && stripRolePrefix(role.name) === ROLES.TRUST_ADMIN,
  )

  return {
    ...source,
    id: source.id || source.userId || extras.id || extras.userId || null,
    userId: source.userId || source.id || extras.userId || extras.id || null,
    roleNames,
    permissions,
    roles,
    primaryRoleId:
      trustAdminRole?.id ||
      list(roles).find((role) => role?.name && stripRolePrefix(role.name) === roleNames[0])?.id ||
      null,
    primaryRoleName: roleNames[0] || null,
    accountStatus: source.accountStatus || extras.accountStatus || null,
    kycVerified: Boolean(source.kycVerified ?? extras.kycVerified),
  }
}

/** Build auth profile fields from the AuthenticationResponse `data` object. */
export function profileFromSession(session = {}) {
  return normalizeUserProfile({
    id: session.userId,
    userId: session.userId,
    roles: session.roles,
    authorities: session.authorities,
    accountStatus: session.accountStatus,
    kycVerified: false,
  })
}

/**
 * /users/me is the source of truth for roles. A stale login session must not
 * resurrect a deleted USER/client role onto a staff-only account.
 */
export function mergeSessionIntoUser(user, session) {
  if (!user) return session ? profileFromSession(session) : normalizeUserProfile({})
  if (!session) return normalizeUserProfile(user)

  const live = normalizeUserProfile(user)
  const fromSession = profileFromSession(session)
  const hasLiveRoles = live.roleNames.length > 0 || list(live.roles).length > 0

  return normalizeUserProfile({
    ...fromSession,
    ...live,
    id: live.id || fromSession.id,
    userId: live.userId || fromSession.userId,
    roles: hasLiveRoles ? live.roles : fromSession.roles,
    roleNames: hasLiveRoles ? live.roleNames : fromSession.roleNames,
    permissions: live.permissions.length ? live.permissions : fromSession.permissions,
    authorities: live.authorities || fromSession.authorities,
    accountStatus: live.accountStatus || fromSession.accountStatus,
  })
}
