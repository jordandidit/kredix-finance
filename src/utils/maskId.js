export function maskId(value) {
  const id = String(value ?? '').trim()
  if (!id) return '—'
  return id.length <= 4 ? '••••' : `•••• ${id.slice(-4)}`
}
