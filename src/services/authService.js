import { api } from '../api/http'
import { toQuery } from '../api/query'

export function buildRegisterBody({ firstname, lastname, phoneNumber, countryCode, email, password, optedIn }) {
  return {
    firstname: String(firstname || '').trim(),
    lastname: String(lastname || '').trim(),
    phoneNumber: String(phoneNumber || '').trim(),
    countryCode: String(countryCode || 'RW').trim().toUpperCase(),
    email: String(email || '').trim(),
    password: String(password || ''),
    optedIn: Boolean(optedIn),
  }
}

export function registerUser(values) {
  return api.post('/api/auth/open/register', buildRegisterBody(values), { auth: false })
}

export function signIn(payload) {
  return api.post('/api/auth/open/signin', payload, { auth: false })
}

export function refreshSession(refreshToken) {
  return api.post(`/api/auth/open/refresh-token${toQuery({ refreshToken })}`, undefined, { auth: false })
}

export function resendActivationOtp(emailOrPhoneNumber) {
  return api.post(
    '/api/auth/open/resend-activation-otp',
    { emailOrPhoneNumber: String(emailOrPhoneNumber || '').trim() },
    { auth: false },
  )
}

export function isActivationOtpRequired(error) {
  const text = [error?.message, error?.code, error?.details?.message, error?.details?.code]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
  if (!text) return false
  return (
    /\botp\b/.test(text) ||
    /activat/.test(text) ||
    /not (yet )?verif/.test(text) ||
    /pending.?verif/.test(text) ||
    /unverified/.test(text) ||
    /not used/.test(text) ||
    (/expired/.test(text) && /otp|code|activat/.test(text))
  )
}

export function sessionNeedsActivationOtp(session) {
  if (!session || typeof session !== 'object') return false
  if (session.jwtToken) return false
  if (session.requiresAdditionalVerification) return true
  const status = String(session.accountStatus || '').toUpperCase()
  return Boolean(status) && !['ACTIVE', 'ENABLED'].includes(status)
}

/**
 * POST /api/auth/open/activate-privileged-invite (public).
 * Invite email tokens are activation tokens — not password-reset tokens.
 * Pass password + confirmPassword here to activate and set the first password in one step.
 * MFA is optional; send mfaCode: null when the invite is not MFA-gated.
 * Do not reuse this token with /users/reset-password-by-token (that expects a forgot-password link).
 */
export function activatePrivilegedInvite({ token, password, confirmPassword, mfaCode = null } = {}) {
  const body = {
    token: String(token || '').trim(),
    password: password != null && password !== '' ? String(password) : null,
    confirmPassword:
      password != null && password !== '' ? String(confirmPassword || password) : null,
    mfaCode: mfaCode != null && String(mfaCode).trim() ? String(mfaCode).trim() : null,
  }
  return api.post('/api/auth/open/activate-privileged-invite', body, { auth: false })
}

export function verifyOtp(payload) {
  return api.post('/api/auth/users/verify-otp', payload, { auth: false })
}

/** POST /api/auth/users/forgot-password (public). */
export function requestPasswordReset(emailOrPhoneNumber) {
  return api.post(
    '/api/auth/users/forgot-password',
    { emailOrPhoneNumber: String(emailOrPhoneNumber || '').trim() },
    { auth: false },
  )
}

/** POST /api/auth/users/reset-password (public) — OTP / code flow. */
export function confirmPasswordReset({ emailOrPhoneNumber, otp, newPassword, confirmPassword }) {
  const password = String(newPassword || '')
  return api.post(
    '/api/auth/users/reset-password',
    {
      emailOrPhoneNumber: String(emailOrPhoneNumber || '').trim(),
      otp: String(otp || '').trim(),
      newPassword: password,
      confirmPassword: String(confirmPassword || password),
    },
    { auth: false },
  )
}

/** POST /api/auth/users/reset-password-by-token (public) — email link token. */
export function resetPasswordByToken({ token, newPassword, confirmPassword }) {
  const password = String(newPassword || '')
  return api.post(
    '/api/auth/users/reset-password-by-token',
    {
      token: String(token || '').trim(),
      newPassword: password,
      confirmPassword: String(confirmPassword || password),
    },
    { auth: false },
  )
}

/** PUT /api/auth/users/change-password */
export function changePassword(payload) {
  return api.put('/api/auth/users/change-password', payload)
}

/** POST /api/auth/users/change-current-password */
export function changeCurrentPassword(payload) {
  return api.post('/api/auth/users/change-current-password', payload)
}

export async function getCurrentUser(options = {}) {
  const result = await api.get('/api/auth/users/current-user', { unwrapData: false, ...options })
  if (result?.data && typeof result.data === 'object' && (result.data.id || result.data.roleNames)) {
    return result.data
  }
  return result
}

/**
 * Lean user profile by id — available to any authenticated JWT (not VIEW_USERS-gated).
 * Used to fill borrower names on admin loan lists when lending omits firstName/lastName.
 */
export async function getUserInfoById(userId) {
  if (!userId) throw new Error('User id is required.')
  const result = await api.get(`/api/auth/users/user-info/by-id/${encodeURIComponent(userId)}`, {
    unwrapData: false,
  })
  if (result?.data && typeof result.data === 'object') return result.data
  return result
}

export function buildProfileUpdateBody(values = {}) {
  const text = (value) => {
    const next = String(value ?? '').trim()
    return next || null
  }
  return {
    firstname: text(values.firstname),
    lastname: text(values.lastname),
    email: text(values.email),
    phoneNumber: text(values.phoneNumber),
    tinNumber: text(values.tinNumber),
    gender: text(values.gender)?.toUpperCase() || null,
    province: text(values.province),
    district: text(values.district),
    sector: text(values.sector),
    locationDescription: text(values.locationDescription),
  }
}

/**
 * Update the signed-in user's profile.
 * Primary: PUT /api/auth/users/update/{userId} (UpdateUserDTO + gateway).
 */
export async function updateCurrentUserProfile(userId, values) {
  const body = buildProfileUpdateBody(values)
  const id = userId
  if (!id) throw new Error('User id is required to update the profile.')

  const attempts = [
    () => api.put(`/api/auth/users/update/${id}`, body),
    () => api.put(`/api/auth/users/${id}`, body),
    () => api.patch('/api/auth/users/current-user', body),
  ]

  let lastError = null
  for (const attempt of attempts) {
    try {
      return await attempt()
    } catch (error) {
      lastError = error
      if (![404, 405].includes(error?.status)) throw error
    }
  }
  throw lastError || new Error('Profile update is not available.')
}
