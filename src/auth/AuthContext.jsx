import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { onAuthExpired } from '../api/http'
import { getCurrentUser, signIn, verifyOtp, sessionNeedsActivationOtp } from '../services/authService'
import { clearTokens, getJwt, setTokens } from './tokenStorage'
import { mergeSessionIntoUser, normalizeUserProfile, profileFromSession } from './normalizeUser'
import { displayName, homePathFor, isBorrowerUser, isStaffUser } from './roles'

const AuthContext = createContext(null)
const SESSION_KEY = 'kredix.auth.session.v1'

function sessionStore() {
  try {
    if (typeof sessionStorage !== 'undefined') return sessionStorage
  } catch {
    return null
  }
  return null
}

function applySession(auth) {
  if (!auth) return
  setTokens({ jwtToken: auth.jwtToken, refreshToken: auth.refreshToken })
  try {
    const payload = JSON.stringify({
      userId: auth.userId,
      roles: auth.roles,
      authorities: auth.authorities,
      accountStatus: auth.accountStatus,
    })
    sessionStore()?.setItem(SESSION_KEY, payload)
    try {
      localStorage.removeItem(SESSION_KEY)
    } catch {
      /* ignore */
    }
  } catch {
    /* ignore quota / private mode */
  }
}

function syncStoredSessionFromUser(user) {
  if (!user) return
  try {
    const existing = readStoredSession() || {}
    const roles =
      Array.isArray(user.roles) && user.roles.length
        ? user.roles
        : (user.roleNames || []).map((name) => ({ name }))
    const payload = JSON.stringify({
      userId: user.id || user.userId || existing.userId,
      roles,
      authorities: Array.isArray(user.authorities) ? user.authorities : [],
      accountStatus: user.accountStatus || existing.accountStatus,
    })
    sessionStore()?.setItem(SESSION_KEY, payload)
    try {
      localStorage.removeItem(SESSION_KEY)
    } catch {
      /* ignore */
    }
  } catch {
    /* ignore */
  }
}

function readStoredSession() {
  try {
    const raw = sessionStore()?.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function clearStoredSession() {
  try {
    sessionStore()?.removeItem(SESSION_KEY)
    localStorage.removeItem(SESSION_KEY)
  } catch {
    /* ignore */
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(Boolean(getJwt()))
  const [error, setError] = useState('')

  const refreshUser = useCallback(async () => {
    if (!getJwt()) {
      setUser(null)
      setLoading(false)
      return null
    }
    try {
      const current = await getCurrentUser()
      const merged = mergeSessionIntoUser(normalizeUserProfile(current), readStoredSession())
      syncStoredSessionFromUser(merged)
      setUser(merged)
      setError('')
      return merged
    } catch (err) {
      if (err?.status === 401) {
        clearTokens()
        clearStoredSession()
        setUser(null)
      }
      throw err
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshUser().catch(() => {
      setLoading(false)
    })
    return onAuthExpired(() => {
      clearStoredSession()
      setUser(null)
      setLoading(false)
    })
  }, [refreshUser])

  const completeAuth = useCallback(
    async (session) => {
      applySession(session)
      setLoading(true)
      try {
        const current = await refreshUser()
        if (current) return current
      } catch (err) {
        if (err?.status === 401) {
          setLoading(false)
          return null
        }
      }
      const fallback = profileFromSession(session)
      setUser(fallback)
      setLoading(false)
      return fallback
    },
    [refreshUser],
  )

  const login = useCallback(
    async ({ emailOrPhoneNumber, password }) => {
      setError('')
      const session = await signIn({
        emailOrPhoneNumber,
        password,
        mfaCode: null,
        captchaToken: null,
      })
      if (sessionNeedsActivationOtp(session)) {
        return { session, user: null, needsOtp: true }
      }
      const current = await completeAuth(session)
      return { session, user: current, needsOtp: false }
    },
    [completeAuth],
  )

  const activateWithOtp = useCallback(
    async ({ emailOrPhoneNumber, otp }) => {
      const result = await verifyOtp({ emailOrPhoneNumber, otp })
      if (result?.session?.jwtToken) {
        const current = await completeAuth(result.session)
        return { result, user: current }
      }
      return { result, user: null }
    },
    [completeAuth],
  )

  const logout = useCallback(() => {
    clearTokens()
    clearStoredSession()
    setUser(null)
    setError('')
  }, [])

  const applyLocalProfile = useCallback((patch = {}) => {
    setUser((current) => {
      if (!current) return normalizeUserProfile(patch)
      return normalizeUserProfile({ ...current, ...patch })
    })
  }, [])

  const value = useMemo(
    () => ({
      user,
      loading,
      error,
      isAuthenticated: Boolean(user),
      isStaff: isStaffUser(user),
      isBorrower: isBorrowerUser(user),
      displayName: displayName(user),
      homePath: homePathFor(user),
      login,
      logout,
      activateWithOtp,
      refreshUser,
      completeAuth,
      applyLocalProfile,
    }),
    [user, loading, error, login, logout, activateWithOtp, refreshUser, completeAuth, applyLocalProfile],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
