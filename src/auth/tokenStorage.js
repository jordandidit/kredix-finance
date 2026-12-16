/**
 * Session tokens live in sessionStorage (not localStorage).
 *
 * This is a frontend mitigation only: tokens remain readable to same-origin
 * JavaScript (XSS). HttpOnly Secure SameSite cookies / a BFF are required to
 * remove that residual risk — see docs/SECURITY-AND-PRIVACY-RISKS.md.
 *
 * sessionStorage clears when the browser session ends, which reduces leftover
 * credentials on shared staff PCs compared with localStorage.
 */

const JWT_KEY = 'kredix.auth.jwt'
const REFRESH_KEY = 'kredix.auth.refresh'
const LEGACY_KEYS = [JWT_KEY, REFRESH_KEY]

let memoryJwt = null
let memoryRefresh = null

function store() {
  try {
    if (typeof sessionStorage !== 'undefined') return sessionStorage
  } catch {
    /* private mode */
  }
  return null
}

function persistentStore() {
  try {
    if (typeof localStorage !== 'undefined') return localStorage
  } catch {
    return null
  }
  return null
}

function read(key) {
  const session = store()
  if (session) {
    const value = session.getItem(key)
    if (value) return value
  }
  const persistent = persistentStore()
  if (!persistent) return null
  const legacy = persistent.getItem(key)
  if (!legacy) return null
  // Migrate off localStorage once, then drop the durable copy.
  try {
    store()?.setItem(key, legacy)
  } catch {
    /* ignore */
  }
  persistent.removeItem(key)
  return legacy
}

export function getJwt() {
  return memoryJwt || read(JWT_KEY)
}

export function getRefreshToken() {
  return memoryRefresh || read(REFRESH_KEY)
}

export function setTokens({ jwtToken, refreshToken } = {}) {
  if (jwtToken) {
    memoryJwt = jwtToken
    try {
      store()?.setItem(JWT_KEY, jwtToken)
    } catch {
      /* ignore */
    }
  }
  if (refreshToken) {
    memoryRefresh = refreshToken
    try {
      store()?.setItem(REFRESH_KEY, refreshToken)
    } catch {
      /* ignore */
    }
  }
  const persistent = persistentStore()
  if (persistent) {
    for (const key of LEGACY_KEYS) persistent.removeItem(key)
  }
}

export function clearTokens() {
  memoryJwt = null
  memoryRefresh = null
  try {
    store()?.removeItem(JWT_KEY)
    store()?.removeItem(REFRESH_KEY)
    const session = store()
    if (session) {
      for (const key of Object.keys(session)) {
        if (key.startsWith('appraisal-draft:')) session.removeItem(key)
      }
    }
  } catch {
    /* ignore */
  }
  const persistent = persistentStore()
  if (persistent) {
    for (const key of LEGACY_KEYS) persistent.removeItem(key)
  }
}
