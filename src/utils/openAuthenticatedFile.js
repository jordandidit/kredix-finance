const ALLOWED_CONTENT_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/gif',
  'application/octet-stream',
])

function sanitizeFileName(name) {
  const raw = String(name || 'document').replace(/[\\/:*?"<>|]+/g, '_')
  const trimmed = raw.replace(/^\.+/, '').slice(0, 180)
  return trimmed || 'document'
}

/**
 * Open bytes from an authenticated `/content` download. Never follow
 * `downloadUrl` / `fileUrl` / `url` fallbacks — those may be untrusted.
 */
export async function openAuthenticatedBlob({ blob, contentType, fileName, fallbackType }) {
  if (!blob) throw new Error('Document is empty.')
  const type = contentType || blob.type || fallbackType || 'application/octet-stream'
  if (type && !ALLOWED_CONTENT_TYPES.has(type) && !type.startsWith('image/') && type !== 'application/pdf') {
    throw new Error('This file type cannot be opened in the browser.')
  }
  const typed =
    blob.type && blob.type !== 'application/octet-stream'
      ? blob
      : new Blob([blob], { type })
  const objectUrl = URL.createObjectURL(typed)
  try {
    const opened = window.open(objectUrl, '_blank', 'noopener,noreferrer')
    if (!opened) {
      const link = document.createElement('a')
      link.href = objectUrl
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
      link.download = sanitizeFileName(fileName)
      link.click()
    }
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000)
  }
}
