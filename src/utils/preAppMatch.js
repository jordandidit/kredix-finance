/**
 * Finds the full application a pre-app turned into. Pure: safe for Node tests.
 *
 * 1. A link the API gives (loan id or reference on the pre-app, or the pre-app id on a loan).
 * 2. Otherwise: same borrower account, same product and same requested amount.
 */
const LINK_KEYS = ['loanId', 'applicationId', 'linkedLoanId', 'submittedLoanId', 'convertedLoanId']
const REFERENCE_KEYS = ['loanReference', 'applicationReference', 'linkedLoanReference']
const PRE_APP_KEYS_ON_LOAN = ['preApplicationId', 'sourcePreApplicationId']

function text(value) {
  const next = String(value ?? '').trim()
  return next || null
}

function amount(value) {
  if (value == null || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

function preAppId(preApp) {
  return text(preApp?.id ?? preApp?.preApplicationId)
}

function preAppUserId(preApp) {
  return text(preApp?.userId ?? preApp?.claimedByUserId ?? preApp?.borrowerUserId ?? preApp?.claimedBy)
}

function loanUserId(loan) {
  return text(loan?.userId ?? loan?.borrowerUserId ?? loan?.user?.id)
}

function productOf(value) {
  return text(value?.productType ?? value?.loanType ?? value?.loanRequest?.productType)?.toUpperCase() || null
}

function requestedOf(value) {
  return amount(value?.requestedAmount ?? value?.amount ?? value?.loanRequest?.requestedAmount)
}

const CLOSED_LOAN_STATUSES = new Set(['CANCELLED'])

/**
 * @returns {{ loan: object, how: 'link'|'details' } | null}
 */
export function matchPreAppToApplication(preApp, loans = []) {
  if (!preApp || !Array.isArray(loans) || !loans.length) return null
  const id = preAppId(preApp)

  for (const key of LINK_KEYS) {
    const linked = text(preApp[key])
    if (linked) {
      const loan = loans.find((item) => text(item?.id) === linked)
      if (loan) return { loan, how: 'link' }
    }
  }
  for (const key of REFERENCE_KEYS) {
    const ref = text(preApp[key])
    if (ref) {
      const loan = loans.find((item) => text(item?.reference) === ref)
      if (loan) return { loan, how: 'link' }
    }
  }
  if (id) {
    const loan = loans.find((item) => PRE_APP_KEYS_ON_LOAN.some((key) => text(item?.[key]) === id))
    if (loan) return { loan, how: 'link' }
  }

  const userId = preAppUserId(preApp)
  const product = productOf(preApp)
  const requested = requestedOf(preApp)
  if (!userId || !product || requested == null) return null
  const candidates = loans.filter(
    (loan) =>
      loanUserId(loan) === userId &&
      productOf(loan) === product &&
      requestedOf(loan) === requested &&
      !CLOSED_LOAN_STATUSES.has(String(loan?.status ?? '').toUpperCase()),
  )
  if (!candidates.length) return null
  // Newest first, in case they applied twice.
  candidates.sort((a, b) => (Date.parse(b?.createdAt ?? '') || 0) - (Date.parse(a?.createdAt ?? '') || 0))
  return { loan: candidates[0], how: 'details' }
}

/** The account to look up applications for, or null when the pre-app has no account yet. */
export function preAppAccountId(preApp) {
  return preAppUserId(preApp)
}
