/**
 * Staff global search: grouping results across record types, and keeping
 * personal identifiers out of URLs. Pure: safe for Node tests.
 */
import { borrowerDisplayName, nameFromObject } from './borrower.js'
import { isDisbursed } from './portfolioSummary.js'

export const SEARCH_MIN_LENGTH = 2
export const SEARCH_GROUP_LIMIT = 5

/** Loan or pre-app references (e.g. LN-2026-0012) are safe to share in a link. */
export function looksLikeReference(query) {
  const q = String(query ?? '').trim()
  return /^[A-Za-z]{2,5}[-_/][A-Za-z0-9][A-Za-z0-9\-_/]*$/.test(q) && /\d/.test(q)
}

/**
 * True for free text that looks like a phone number, national ID or email address.
 * Those stay out of the address bar, browser history and server logs.
 */
export function looksSensitive(query) {
  const q = String(query ?? '').trim()
  if (!q) return false
  if (looksLikeReference(q)) return false
  if (q.includes('@')) return true
  const digits = q.replace(/\D/g, '')
  // Phone numbers (07…, +250…) and 16-digit national IDs.
  if (digits.length >= 6 && /^[\d\s+()./-]+$/.test(q)) return true
  return false
}

/**
 * Where a search should go. Sensitive text travels in router state instead of `?q=`.
 * @returns {{ to: string, state: object|null }}
 */
export function searchDestination(path, query) {
  const q = String(query ?? '').trim()
  if (!q) return { to: path, state: null }
  if (looksSensitive(q)) return { to: path, state: { q } }
  return { to: `${path}?q=${encodeURIComponent(q)}`, state: null }
}

/** Search text from the URL, or from router state when it was kept out of the URL. */
export function searchQueryFrom(searchParams, locationState) {
  const fromUrl = searchParams?.get?.('q')
  if (fromUrl) return fromUrl
  const fromState = locationState && typeof locationState === 'object' ? locationState.q : null
  return typeof fromState === 'string' ? fromState : ''
}

function haystack(parts) {
  return parts
    .filter((part) => part != null && part !== '')
    .join(' ')
    .toLowerCase()
}

function digitsOnly(value) {
  return String(value ?? '').replace(/\D/g, '')
}

function matches(parts, phones, query) {
  const q = String(query ?? '').trim().toLowerCase()
  if (!q) return false
  if (haystack(parts).includes(q)) return true
  const qDigits = digitsOnly(q)
  if (qDigits.length >= 6 && qDigits.length === q.replace(/[\s+()./-]/g, '').length) {
    return phones.some((phone) => {
      const d = digitsOnly(phone)
      return d && (d.includes(qDigits) || qDigits.includes(d.slice(-9)))
    })
  }
  return false
}

export function loanMatches(loan, query) {
  if (!loan) return false
  const personal = loan.application?.personal || {}
  const phones = [loan.phoneNumber, personal.primaryPhone, personal.phoneNumber]
  return matches(
    [loan.reference, loan.id, borrowerDisplayName(loan), nameFromObject(loan), loan.productType, ...phones],
    phones,
    query,
  )
}

export function preAppMatches(item, query) {
  if (!item) return false
  const phones = [item.phoneNumber, item.phone, item.primaryPhone]
  return matches(
    [
      nameFromObject(item),
      item.email,
      item.reference,
      item.applicationNumber,
      item.preApplicationNumber,
      item.id,
      ...phones,
    ],
    phones,
    query,
  )
}

/**
 * Groups search hits into Applications, Pre-apps and Loan book.
 * Disbursed loans (incl. paid) belong to the loan book; everything else is an application.
 */
export function groupSearchResults({ loans = [], preApps = [] } = {}, query, { limit = SEARCH_GROUP_LIMIT } = {}) {
  const loanHits = loans.filter((loan) => loanMatches(loan, query))
  const applications = loanHits.filter((loan) => !isDisbursed(loan))
  const book = loanHits.filter((loan) => isDisbursed(loan))
  const pre = preApps.filter((item) => item?.status !== 'CLOSED' && preAppMatches(item, query))
  const group = (id, label, items, href, allHref) => ({
    id,
    label,
    total: items.length,
    items: items.slice(0, limit).map((item) => ({ item, href: href(item) })),
    allHref,
  })
  const q = String(query ?? '').trim()
  return [
    group('applications', 'Applications', applications, (loan) => `/staff/applications/${loan.id}`,
      searchDestination('/staff/applications', q)),
    group('pre-apps', 'Pre-apps', pre, (item) => `/staff/pre-applications?open=${encodeURIComponent(item.id || item.preApplicationId)}`,
      searchDestination('/staff/pre-applications', q)),
    group('loan-book', 'Loan book', book, (loan) => `/staff/loans/${loan.id}`, searchDestination('/staff/loans', q)),
  ]
}
