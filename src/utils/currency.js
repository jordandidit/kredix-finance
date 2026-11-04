export function parseAmount(value) {
  if (value === '' || value == null) return ''
  const n = Number(String(value).replace(/[^\d.]/g, ''))
  return Number.isFinite(n) ? n : ''
}

export function formatAmountInput(value) {
  if (value === '' || value == null) return ''
  const n = typeof value === 'number' ? value : parseAmount(value)
  if (n === '') return ''
  return Math.round(n).toLocaleString('en-US')
}

export function formatRwfDisplay(value) {
  const n = typeof value === 'number' ? value : parseAmount(value)
  if (n === '' || !Number.isFinite(n)) return 'RWF 0'
  return `RWF ${Math.round(n).toLocaleString('en-US')}`
}

export function toNumber(value) {
  const n = typeof value === 'number' ? value : parseAmount(value)
  return Number.isFinite(n) ? n : 0
}
