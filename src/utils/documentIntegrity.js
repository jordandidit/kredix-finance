export function findDuplicateDocuments(documents = []) {
  const groups = new Map()
  for (const doc of documents) {
    const hash = doc.contentHash?.trim()
    const name = doc.originalFileName?.trim()
    if (!doc.documentType || (!hash && !name)) continue
    const keyUsed = hash ? 'contentHash' : doc.fileSize != null ? 'fileSize+originalFileName' : 'originalFileName'
    const key = JSON.stringify([keyUsed, hash || name, hash ? null : doc.fileSize])
    if (!groups.has(key)) groups.set(key, { keyUsed, documents: [] })
    groups.get(key).documents.push(doc)
  }
  return [...groups.values()].filter(group => new Set(group.documents.map(doc => doc.documentType)).size > 1)
}

export function duplicateWarnings(groups, label) {
  const warnings = new Map()
  for (const { keyUsed, documents } of groups) {
    const match = keyUsed === 'contentHash' ? 'Same file' :
      keyUsed === 'originalFileName' ? 'Same file name' : 'Same file name and size'
    const types = new Set(documents.map(doc => doc.documentType))
    for (const doc of documents) {
      const others = [...types].filter(type => type !== doc.documentType).map(type => label(type))
      warnings.set(doc, `${match} also attached as ${others.join(', ')}.`)
    }
  }
  return warnings
}

// Keep the original selection together until the officer explicitly confirms it.
export function requestVerification(docs, warnings, verify, askToConfirm) {
  const flagged = docs.filter(doc => warnings.has(doc))
  if (flagged.length) return askToConfirm({ flagged, verify })
  return verify()
}

export function scoringPromptHref(scoringHref, scoringCompleted) {
  return scoringHref && scoringCompleted === false ? scoringHref : null
}
