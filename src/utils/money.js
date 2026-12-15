// Treat offset-free server timestamps as UTC, independent of the device zone.
export function kigaliInput(value) {
  return typeof value === 'string' && /^\d{4}-\d\d-\d\dT[\d:.]+$/.test(value) ? value + 'Z' : value
}

export function formatMoney(value, currency = 'RWF') {
  if (value === null || value === undefined || value === '') return '—'
  const amount = Number(value)
  if (!Number.isFinite(amount)) return '—'
  const fractionDigits = Number.isInteger(amount) ? 0 : 2
  return `${currency} ${amount.toLocaleString('en-US', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: 2,
  })}`
}

export function formatDate(value) {
  if (!value) return '—'
  const date = new Date(kigaliInput(value))
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleDateString('en-GB', { timeZone: 'Africa/Kigali', day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatDateTime(value) {
  if (!value) return '—'
  const date = new Date(kigaliInput(value))
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleString('en-GB', {
    timeZone: 'Africa/Kigali',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatPercent(value) {
  if (value === null || value === undefined || value === '') return '—'
  const amount = Number(value)
  if (!Number.isFinite(amount)) return '—'
  return `${amount}%`
}
