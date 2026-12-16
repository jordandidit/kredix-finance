export function toQuery(params = {}) {
  const search = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '' || value === false) return
    if (key === 'referredToCommittee' && value !== true && value !== 'true') return
    search.set(key, String(value))
  })
  const query = search.toString()
  return query ? `?${query}` : ''
}

export function pageContent(page) {
  if (Array.isArray(page)) return page
  return page?.content || []
}

export function pageMeta(page) {
  return {
    totalElements: page?.totalElements ?? (Array.isArray(page) ? page.length : 0),
    totalPages: page?.totalPages ?? 1,
    number: page?.number ?? 0,
    size: page?.size ?? (Array.isArray(page) ? page.length : 20),
  }
}
