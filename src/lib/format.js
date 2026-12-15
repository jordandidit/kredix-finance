export { formatMoney, formatDate, formatDateTime } from '../utils/money.js'

let rwfFormatter = null

try {
  rwfFormatter = new Intl.NumberFormat('en-RW', {
    style: 'currency',
    currency: 'RWF',
    maximumFractionDigits: 0,
  })
} catch {
  rwfFormatter = null
}

/**
 * Formats a number as Rwandan francs, e.g. "RWF 25,000,000".
 * Falls back to a manual format when Intl output is inconsistent.
 */
export function formatRWF(value) {
  const amount = Number.isFinite(value) ? Math.round(value) : 0

  if (rwfFormatter) {
    const formatted = rwfFormatter.format(amount)
    if (/^RWF\s?[\d,]+$/.test(formatted)) {
      return formatted.replace(/^RWF\s?/, 'RWF ')
    }
  }

  return `RWF ${amount.toLocaleString('en-US')}`
}

/** Compact currency, e.g. "RWF 8.5M". */
export function formatRWFCompact(value) {
  const amount = Number.isFinite(value) ? value : 0
  if (amount >= 1_000_000_000) return `RWF ${(amount / 1_000_000_000).toFixed(1)}B`
  if (amount >= 1_000_000) return `RWF ${(amount / 1_000_000).toFixed(amount % 1_000_000 === 0 ? 0 : 1)}M`
  if (amount >= 1_000) return `RWF ${Math.round(amount / 1_000)}K`
  return `RWF ${amount}`
}
