/**
 * Staff/borrower copy for lending readiness / approval blocker codes.
 * Keep codes exact — backend sends these strings.
 */
const LENDING_BLOCKER_LABELS = {
  CREDIT_RECOMMENDATION_STALE: 'The officer must submit a new recommendation.',
  LEASING_ASSET_QUOTATION_REQUIRED: 'Asset quotation must be uploaded and verified.',
  LEASING_ASSET_QUOTATION: 'Asset quotation must be uploaded and verified.',
  UNVERIFIED_REQUIRED_DOCUMENTS: 'Required documents must be verified by staff.',
}

function blockerCode(value) {
  if (value == null || value === '') return ''
  if (typeof value === 'object') {
    return String(value.code || value.reason || value.message || '').trim()
  }
  return String(value).trim()
}

export function lendingBlockerLabel(value) {
  const code = blockerCode(value)
  if (!code) return ''
  if (LENDING_BLOCKER_LABELS[code]) return LENDING_BLOCKER_LABELS[code]
  if (typeof value === 'object' && typeof value.message === 'string' && value.message.trim()) {
    return value.message.trim()
  }
  return ''
}
