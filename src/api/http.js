import { apiUrl, getApiBaseUrl } from './config.js'
import { ApiError, networkErrorFrom } from './errors.js'
import { clearTokens, getJwt, getRefreshToken, setTokens } from '../auth/tokenStorage.js'

const AUTH_EXPIRED = 'kredix:auth-expired'
const DEFAULT_GET_TIMEOUT_MS = 30_000
const DEFAULT_MUTATION_TIMEOUT_MS = 45_000

let refreshInFlight = null

function emitAuthExpired() {
  clearTokens()
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AUTH_EXPIRED))
  }
}

export function onAuthExpired(handler) {
  if (typeof window === 'undefined') return () => {}
  window.addEventListener(AUTH_EXPIRED, handler)
  return () => window.removeEventListener(AUTH_EXPIRED, handler)
}

function parseJsonSafe(text) {
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

function isNgrokInterstitial(text) {
  if (!text || typeof text !== 'string') return false
  return (
    text.includes('ERR_NGROK') ||
    (text.includes('ngrok-free') || (text.includes('ngrok.com') && text.includes('You are about to visit')))
  )
}

function errorFromBody(body, status, fallback) {
  const message =
    body?.message ||
    (typeof body?.error === 'string' ? body.error : null) ||
    (body?.data && typeof body.data === 'object'
      ? Object.values(body.data).filter((v) => typeof v === 'string').join(' ')
      : null) ||
    fallback
  const code = body?.code || body?.errorCode || (status === 403 ? 'ACCESS_DENIED' : null)
  return new ApiError({
    message,
    code,
    status,
    kind: 'http',
    details: body?.data ?? body ?? null,
  })
}

function defaultHeaders({ auth = true } = {}) {
  const headers = { Accept: 'application/json' }
  const base = getApiBaseUrl()
  // Free ngrok serves an HTML interstitial unless this header is present.
  if (!base || base.includes('ngrok')) {
    headers['ngrok-skip-browser-warning'] = 'true'
  }
  if (auth) {
    const jwt = getJwt()
    if (jwt) headers.Authorization = `Bearer ${jwt}`
  }
  return headers
}

/**
 * Backend contract (KREDIX-API-ENDPOINTS.md): refreshToken is a **query** param.
 * Do not invent a JSON body. Tokens must never be logged. Backend/ops should
 * move this to an HttpOnly cookie or POST body — see SECURITY-AND-PRIVACY-RISKS.
 */
/** Refresh JWT (e.g. after KYC verifies so `kycVerified` is present in the token). */
export async function refreshAccessToken() {
  const refreshToken = getRefreshToken()
  if (!refreshToken) {
    emitAuthExpired()
    throw new ApiError({ message: 'Session expired. Please sign in again.', code: 'SESSION_EXPIRED', status: 401 })
  }

  const response = await fetch(
    apiUrl(`/api/auth/open/refresh-token?refreshToken=${encodeURIComponent(refreshToken)}`),
    {
      method: 'POST',
      headers: defaultHeaders({ auth: false }),
    },
  )
  const text = await response.text()
  if (isNgrokInterstitial(text)) {
    throw new ApiError({
      message: 'The connection is temporarily unavailable. Please refresh and try again.',
      code: 'NGROK_INTERSTITIAL',
      status: response.status || 502,
    })
  }
  const body = parseJsonSafe(text)

  if (!response.ok) {
    emitAuthExpired()
    throw errorFromBody(body, response.status, 'Session expired. Please sign in again.')
  }

  const data = body?.data && typeof body.data === 'object' ? body.data : body
  const jwtToken = data?.jwtToken || data?.accessToken
  if (!jwtToken) {
    emitAuthExpired()
    throw new ApiError({ message: 'Session expired. Please sign in again.', code: 'SESSION_EXPIRED', status: 401 })
  }

  setTokens({ jwtToken, refreshToken: data.refreshToken || refreshToken })
  return jwtToken
}

function unwrap(body, { unwrapData }) {
  if (!body || typeof body !== 'object') return body
  if ('success' in body && (body.success === false || body.success === 'false')) {
    throw errorFromBody(body, body.status || 400, body.message || 'Request failed')
  }
  if (unwrapData && 'success' in body && 'data' in body) return body.data
  return body
}

/**
 * Lending-service returns 403 (not 401) when the access token was revoked but still
 * looks signed to the gateway — see KREDIX-BORROWER-LOAN-ENDPOINTS.md §1 Cause A.
 * Treat that 403 like a session refresh once, then retry.
 */
function isLendingApiPath(path) {
  return String(path || '').startsWith('/api/lending/')
}

async function refreshAndRetry(path, options) {
  if (!refreshInFlight) {
    refreshInFlight = refreshAccessToken().finally(() => {
      refreshInFlight = null
    })
  }
  await refreshInFlight
  return apiRequest(path, { ...options, retryOn401: false })
}

function mergeAbortSignal(timeoutMs, externalSignal) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort()
    else {
      externalSignal.addEventListener(
        'abort',
        () => {
          controller.abort()
        },
        { once: true },
      )
    }
  }
  return { signal: controller.signal, cancelTimer: () => clearTimeout(timer) }
}

export async function apiRequest(path, options = {}) {
  const {
    method = 'GET',
    body,
    headers = {},
    auth = true,
    unwrapData = true,
    retryOn401 = true,
    responseType = 'json',
    signal,
    timeoutMs,
  } = options

  const requestHeaders = { ...defaultHeaders({ auth }), ...headers }
  if (responseType === 'blob') {
    requestHeaders.Accept = '*/*'
  }
  let payload = body

  if (body !== undefined && body !== null && !(body instanceof FormData) && typeof body === 'object') {
    if (!requestHeaders['Content-Type']) {
      requestHeaders['Content-Type'] = 'application/json'
    }
    payload = JSON.stringify(body)
  }

  if (body instanceof FormData) {
    delete requestHeaders['Content-Type']
  }

  const waitMs =
    timeoutMs ??
    (String(method).toUpperCase() === 'GET' ? DEFAULT_GET_TIMEOUT_MS : DEFAULT_MUTATION_TIMEOUT_MS)
  const { signal: abortSignal, cancelTimer } = mergeAbortSignal(waitMs, signal)

  let response
  try {
    response = await fetch(apiUrl(path), {
      method,
      headers: requestHeaders,
      body: payload,
      signal: abortSignal,
    })
  } catch (error) {
    cancelTimer()
    throw networkErrorFrom(error, { method })
  }
  cancelTimer()

  if (responseType === 'blob') {
    if (response.status === 401 && auth && retryOn401 && getRefreshToken()) {
      return refreshAndRetry(path, options)
    }
    // Lending 403 often means revoked access token (doc §1 Cause A) — refresh once.
    if (
      response.status === 403 &&
      auth &&
      retryOn401 &&
      getRefreshToken() &&
      isLendingApiPath(path)
    ) {
      return refreshAndRetry(path, options)
    }
    if (response.status === 401) {
      if (auth) emitAuthExpired()
      throw new ApiError({ message: 'Unauthorized. Please sign in again.', code: 'UNAUTHORIZED', status: 401 })
    }
    if (response.status === 403) {
      throw new ApiError({ message: 'You do not have access to this action.', code: 'ACCESS_DENIED', status: 403 })
    }
    if (!response.ok) {
      const text = await response.text()
      const parsed = parseJsonSafe(text)
      throw errorFromBody(parsed, response.status, 'Something went wrong. Please try again.')
    }
    const blob = await response.blob()
    const contentType = response.headers.get('Content-Type') || blob.type || 'application/octet-stream'
    const contentDisposition = response.headers.get('Content-Disposition') || ''
    const fileNameMatch = /filename\*?=(?:UTF-8''|")?([^\";]+)/i.exec(contentDisposition)
    const fileName = fileNameMatch ? decodeURIComponent(fileNameMatch[1].replace(/"/g, '')) : null
    return { blob, contentType, fileName }
  }

  const text = await response.text()

  if (isNgrokInterstitial(text)) {
    throw new ApiError({
      message: 'The connection is temporarily unavailable. Please refresh and try again.',
      code: 'NGROK_INTERSTITIAL',
      status: response.status || 502,
      details: text.slice(0, 160),
    })
  }

  const parsed = parseJsonSafe(text)

  if (response.status === 401 && auth && retryOn401 && getRefreshToken()) {
    return refreshAndRetry(path, options)
  }

  // Revoked-but-still-signed access tokens: gateway passes, lending returns 403.
  // Do not swallow refresh/retry errors — rethrow so the UI sees the real outcome.
  if (
    response.status === 403 &&
    auth &&
    retryOn401 &&
    getRefreshToken() &&
    isLendingApiPath(path)
  ) {
    return refreshAndRetry(path, options)
  }

  if (response.status === 401) {
    if (auth) emitAuthExpired()
    throw errorFromBody(parsed, 401, 'Unauthorized. Please sign in again.')
  }

  if (response.status === 403) {
    const revoked =
      /revok/i.test(String(parsed?.message || '')) ||
      /revok/i.test(String(parsed?.code || ''))
    throw errorFromBody(
      parsed,
      403,
      revoked
        ? 'Your session was replaced (another sign-in or refresh). Sign in again and retry.'
        : 'You do not have access to this action.',
    )
  }

  if (!response.ok) {
    if (response.status === 429) {
      throw errorFromBody(parsed, 429, 'Too many attempts. Please try again shortly.')
    }
    throw errorFromBody(parsed, response.status, 'Something went wrong. Please try again.')
  }

  if (!text) return null
  if (!parsed) {
    throw new ApiError({
      message: 'The server returned an unexpected response. Please try again.',
      code: 'INVALID_RESPONSE',
      status: response.status,
      details: text.slice(0, 200),
    })
  }
  return unwrap(parsed, { unwrapData })
}

export const api = {
  get: (path, options) => apiRequest(path, { ...options, method: 'GET' }),
  getBlob: (path, options) => apiRequest(path, { ...options, method: 'GET', responseType: 'blob' }),
  post: (path, body, options) => apiRequest(path, { ...options, method: 'POST', body }),
  patch: (path, body, options) => apiRequest(path, { ...options, method: 'PATCH', body }),
  put: (path, body, options) => apiRequest(path, { ...options, method: 'PUT', body }),
  delete: (path, options) => apiRequest(path, { ...options, method: 'DELETE' }),
}
