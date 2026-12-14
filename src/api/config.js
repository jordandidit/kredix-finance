/** Public gateway. Prefer VITE_API_BASE_URL; this default keeps Vercel/local working without the Vite proxy. */
const DEFAULT_API_BASE_URL = 'https://api.kredixfinance.com'

export function getApiBaseUrl() {
  const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {}
  const fromEnv = String(env.VITE_API_BASE_URL || '').trim()
  return (fromEnv || DEFAULT_API_BASE_URL).replace(/\/$/, '')
}

export function apiUrl(path) {
  const normalized = path.startsWith('/') ? path : `/${path}`
  return `${getApiBaseUrl()}${normalized}`
}
