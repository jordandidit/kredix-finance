/** GET /api/lending/banks response -> select options. The bank name is the stored value. */
export function bankOptionsFromApi(payload) {
  const rows = [payload, payload?.banks, payload?.content].find(Array.isArray) || []
  return rows
    .map((row) => (typeof row === 'string' ? row : row?.name))
    .filter(Boolean)
    .map((name) => ({ value: name, label: name }))
}

/** Keeps a previously saved bank selectable when it is not in the list (older free-text entries). */
export function withCurrentBank(options, current) {
  const name = String(current || '').trim()
  if (!name || options.some((option) => option.value === current)) return options
  return [{ value: current, label: name }, ...options]
}
