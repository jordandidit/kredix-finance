import { APPLICATION_DRAFT_EXPIRY_MS, APPLICATION_DRAFT_KEY } from './applicationConfig.js'

/**
 * Browser draft pointer only — never persist application field values here.
 * Server drafts (`/api/lending/application-drafts`) are authoritative.
 * Privacy trade-off: a refresh while offline cannot restore unsynced answers.
 */

function draftOwnerKey(userId) {
  const id = String(userId || '').trim()
  return id || null
}

function storageKeyFor(userId) {
  const id = draftOwnerKey(userId)
  if (!id) return null
  return `${APPLICATION_DRAFT_KEY}:${id}`
}

function store() {
  try {
    if (typeof sessionStorage !== 'undefined') return sessionStorage
  } catch {
    return null
  }
  return null
}

function persistentStore() {
  try {
    if (typeof localStorage !== 'undefined') return localStorage
  } catch {
    return null
  }
  return null
}

function withoutValues(parsed) {
  if (!parsed || typeof parsed !== 'object') return parsed
  return {
    userId: parsed.userId || null,
    savedAt: parsed.savedAt || Date.now(),
    lang: parsed.lang === 'rw' ? 'rw' : 'en',
    step: Number.isInteger(parsed.step) ? parsed.step : 0,
    serverDraftId: parsed.serverDraftId || null,
  }
}

/** Remove the unscoped legacy key. Convert any full-form payloads to pointers. */
export function clearLegacySharedDraft() {
  const persistent = persistentStore()
  const session = store()
  try {
    persistent?.removeItem(APPLICATION_DRAFT_KEY)
    session?.removeItem(APPLICATION_DRAFT_KEY)
  } catch {
    /* ignore */
  }
  try {
    const prefix = `${APPLICATION_DRAFT_KEY}:`
    for (const storage of [persistent, session]) {
      if (!storage) continue
      const keys = []
      for (let i = 0; i < storage.length; i += 1) {
        const key = storage.key(i)
        if (key && key.startsWith(prefix)) keys.push(key)
      }
      for (const key of keys) {
        const raw = storage.getItem(key)
        if (!raw) continue
        try {
          const parsed = JSON.parse(raw)
          if (!parsed?.values) continue
          const pointer = JSON.stringify(withoutValues(parsed))
          storage.removeItem(key)
          session?.setItem(key, pointer)
        } catch {
          storage.removeItem(key)
        }
      }
    }
  } catch {
    /* ignore */
  }
}

function pointerFromParsed(parsed, userId) {
  if (!parsed || typeof parsed !== 'object') return null
  if (parsed.userId && draftOwnerKey(parsed.userId) !== draftOwnerKey(userId)) return null
  if (!parsed.savedAt || Date.now() - parsed.savedAt > APPLICATION_DRAFT_EXPIRY_MS) return null
  return {
    lang: parsed.lang === 'rw' ? 'rw' : 'en',
    step: Number.isInteger(parsed.step) ? parsed.step : 0,
    serverDraftId: parsed.serverDraftId || null,
  }
}

export function loadDraft(userId) {
  clearLegacySharedDraft()
  const key = storageKeyFor(userId)
  if (!key) return null

  try {
    const session = store()
    const persistent = persistentStore()
    const raw = session?.getItem(key) || persistent?.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    persistent?.removeItem(key)
    if (parsed?.values) {
      const pointer = pointerFromParsed(parsed, userId)
      if (pointer) {
        saveDraft({ userId, ...pointer })
        return pointer
      }
      session?.removeItem(key)
      return null
    }
    const pointer = pointerFromParsed(parsed, userId)
    if (!pointer) {
      session?.removeItem(key)
      persistent?.removeItem(key)
      return null
    }
    persistent?.removeItem(key)
    return pointer
  } catch {
    return null
  }
}

export function saveDraft({ userId, lang, step, serverDraftId }) {
  const key = storageKeyFor(userId)
  if (!key) return

  try {
    clearLegacySharedDraft()
    persistentStore()?.removeItem(key)
    store()?.setItem(
      key,
      JSON.stringify({
        userId: draftOwnerKey(userId),
        savedAt: Date.now(),
        lang: lang === 'rw' ? 'rw' : 'en',
        step: Number.isInteger(step) ? step : 0,
        serverDraftId: serverDraftId || null,
      }),
    )
  } catch {
    /* quota / private mode */
  }
}

export function clearDraft(userId) {
  try {
    clearLegacySharedDraft()
    const key = storageKeyFor(userId)
    if (key) {
      store()?.removeItem(key)
      persistentStore()?.removeItem(key)
    }
  } catch {
    /* ignore */
  }
}
