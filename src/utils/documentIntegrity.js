export function findDuplicateDocuments(documents = []) {
  const groups = new Map()
  for (const doc of documents) {
    const hash = doc.contentHash?.trim().toLowerCase()
    if (!hash || !doc.documentType) continue
    if (!groups.has(hash)) groups.set(hash, { keyUsed: 'contentHash', documents: [] })
    groups.get(hash).documents.push(doc)
  }
  return [...groups.values()].filter(group => group.documents.length > 1)
}

export function duplicateWarnings(groups, label) {
  const warnings = new Map()
  for (const { documents } of groups) {
    for (const doc of documents) {
      const others = new Set(documents.filter(other => other !== doc).map(other => label(other.documentType)))
      warnings.set(doc, `Same file as ${[...others].join(', ')}.`)
    }
  }
  return warnings
}

export function scoringPromptHref(scoringHref, scoringCompleted) {
  return scoringHref && scoringCompleted === false ? scoringHref : null
}
