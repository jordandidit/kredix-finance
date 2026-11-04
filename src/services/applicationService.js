import { ApiError, UNCERTAIN_MUTATION_MESSAGE, isUncertainMutationError } from '../api/errors.js'
import {
  collectDocumentUploads,
  mapApplicationToApplyRequest,
} from './applicationMapper.js'
import {
  createApplicationDraft,
  deleteApplicationDraft,
  getCurrentApplicationDraft,
  listDraftDocuments,
  submitApplicationDraft,
  updateApplicationDraft,
  uploadDraftDocument,
  getApplicationDraft,
} from './draftService.js'
import { mapFormToDraftUpdate } from './draftMapper.js'
import { applyForLoan, uploadLoanDocument } from './lendingService.js'

export class DraftConflictError extends Error {
  constructor({ serverDraft, localValues, currentVersion }) {
    super('This application was updated in another tab or session.')
    this.name = 'DraftConflictError'
    this.code = 'DRAFT_VERSION_CONFLICT'
    this.status = 409
    this.serverDraft = serverDraft
    this.localValues = localValues
    this.currentVersion = currentVersion
  }
}

function currentVersionFrom(error) {
  return error?.details?.currentVersion ?? error?.details?.data?.currentVersion ?? error?.currentVersion
}

function asUncertain(error, stage) {
  if (isUncertainMutationError(error)) {
    error.stage = error.stage || stage
    return error
  }
  if (error?.code === 'TIMEOUT' || error?.code === 'NETWORK' || error?.code === 'OFFLINE') {
    return new ApiError({
      message: UNCERTAIN_MUTATION_MESSAGE,
      code: 'UNCERTAIN_MUTATION',
      kind: 'uncertain',
      status: 0,
      details: { stage, cause: error?.code },
    })
  }
  return null
}

function isDraftCapabilityMissing(error) {
  return error?.status === 405
}

function isPatchBlockedError(error) {
  if (!error) return false
  if (error.status === 403 || error.code === 'ACCESS_DENIED') return true
  // Some gateways/proxies reject PATCH oddly; treat method-not-allowed as blocked too.
  if (error.status === 405) return true
  return false
}

/**
 * Persist form sections to the server draft (PATCH).
 * On 409 → conflict UI (or overwrite when requested).
 * On 403/blocked PATCH → GET draft for a fresh version and retry once; still failing → throw.
 */
export async function syncApplicationDraft(values, draft, { overwrite = false } = {}) {
  if (!draft?.id) throw new Error('No application draft to sync.')

  const attempt = async (target) => {
    const payload = mapFormToDraftUpdate(values, target.version)
    return updateApplicationDraft(target.id, payload)
  }

  try {
    return await attempt(draft)
  } catch (error) {
    const currentVersion = currentVersionFrom(error)
    if (error?.status === 409 && currentVersion != null) {
      if (overwrite) {
        return attempt({ id: draft.id, version: currentVersion })
      }
      let serverDraft = null
      try {
        serverDraft = await getApplicationDraft(draft.id)
      } catch {
        serverDraft = { id: draft.id, version: currentVersion }
      }
      throw new DraftConflictError({
        serverDraft,
        localValues: values,
        currentVersion,
      })
    }

    if (isPatchBlockedError(error)) {
      // Reload version/state, then one more PATCH. Doc: wrong id → 404, not 403 —
      // but in practice some environments block PATCH while GET/POST still work.
      try {
        const fresh = await getApplicationDraft(draft.id)
        if (fresh?.id) {
          return await attempt(fresh)
        }
      } catch (getError) {
        if (getError?.status === 404) {
          const created = await createApplicationDraft()
          if (created?.id) return await attempt(created)
        }
        // Keep original PATCH error if GET also fails.
      }
    }

    throw error
  }
}

async function submitViaLegacyApply(values) {
  const payload = mapApplicationToApplyRequest(values)
  const loan = await applyForLoan(payload)
  const uploads = collectDocumentUploads(values)
  const failedUploads = []

  for (const item of uploads) {
    try {
      await uploadLoanDocument(loan.id, item.documentType, item.file)
    } catch (uploadError) {
      failedUploads.push({
        key: item.key,
        documentType: item.documentType,
        fileName: item.file.name,
        message: uploadError?.message || 'Upload failed',
      })
    }
  }

  return {
    success: true,
    loanId: loan.id,
    applicationReference: loan.reference,
    status: loan.status,
    assessmentOutcome: loan.assessmentOutcome,
    documentSummary: loan.documentSummary,
    failedUploads,
    via: 'legacy-apply',
  }
}

/**
 * Preferred: POST draft → PATCH sections → upload → POST …/submit.
 * If PATCH is blocked (403) after GET-retry, fall back to POST /loans/apply
 * with the full application body (same createApplication path on the server).
 */
export async function submitLoanApplication(values) {
  let stage = 'ensure'
  let draftSynced = false
  let draft = null

  try {
    try {
      draft = await createApplicationDraft()
    } catch (error) {
      if (isDraftCapabilityMissing(error) || isPatchBlockedError(error)) {
        return submitViaLegacyApply(values)
      }
      if (error?.status === 404) {
        draft = await createApplicationDraft()
      } else {
        try {
          draft = await getCurrentApplicationDraft()
        } catch (currentError) {
          if (isDraftCapabilityMissing(currentError) || isPatchBlockedError(currentError)) {
            return submitViaLegacyApply(values)
          }
          if (currentError?.status !== 404) throw currentError
          throw error
        }
      }
    }

    if (!draft?.id) {
      return submitViaLegacyApply(values)
    }

    stage = 'sync'
    try {
      draft = await syncApplicationDraft(values, draft)
      draftSynced = true
    } catch (error) {
      if (error instanceof DraftConflictError) throw error
      // PATCH blocked or otherwise unusable → one-shot apply.
      if (isPatchBlockedError(error) || isDraftCapabilityMissing(error)) {
        return submitViaLegacyApply(values)
      }
      throw error
    }

    const uploads = collectDocumentUploads(values)
    const failedUploads = []
    stage = 'upload'
    // Draft document POSTs are additive. Skip types already on the draft so a
    // failed submit + retry does not double the file set (11 → 22).
    let alreadyOnDraft = new Set()
    try {
      const existing = await listDraftDocuments(draft.id)
      const rows = Array.isArray(existing)
        ? existing
        : Array.isArray(existing?.content)
          ? existing.content
          : Array.isArray(existing?.documents)
            ? existing.documents
            : []
      alreadyOnDraft = new Set(
        rows
          .map((row) => row?.documentType || row?.type || row?.document_type)
          .filter(Boolean)
          .map((type) => String(type).toUpperCase()),
      )
    } catch {
      // If listing fails, still upload — worse case is duplicates, not a hard stop.
    }

    let uploadedAny = false
    for (const item of uploads) {
      const typeKey = String(item.documentType || '').toUpperCase()
      if (typeKey && alreadyOnDraft.has(typeKey)) continue
      try {
        await uploadDraftDocument(draft.id, item.documentType, item.file)
        uploadedAny = true
        if (typeKey) alreadyOnDraft.add(typeKey)
      } catch (error) {
        const uncertain = asUncertain(error, 'upload')
        if (uncertain) throw uncertain
        // Never fall back to legacy apply after draft docs exist — that creates a second loan.
        if (uploadedAny || alreadyOnDraft.size) {
          failedUploads.push({
            key: item.key,
            documentType: item.documentType,
            fileName: item.file.name,
            message: error?.message || 'Upload failed',
          })
          continue
        }
        if (isPatchBlockedError(error) || error?.status === 403) {
          return submitViaLegacyApply(values)
        }
        failedUploads.push({
          key: item.key,
          documentType: item.documentType,
          fileName: item.file.name,
          message: error?.message || 'Upload failed',
        })
      }
    }

    stage = 'submit'
    try {
      const loan = await submitApplicationDraft(draft.id)
      return {
        success: true,
        loanId: loan?.id || loan?.loanId,
        applicationReference: loan?.reference || loan?.applicationReference,
        status: loan?.status,
        assessmentOutcome: loan?.assessmentOutcome,
        documentSummary: loan?.documentSummary,
        failedUploads,
        via: 'draft',
      }
    } catch (error) {
      // Docs may already be on the draft — do not create a second loan via legacy apply.
      throw error
    }
  } catch (error) {
    if (error instanceof DraftConflictError) throw error
    const uncertain = draftSynced ? asUncertain(error, stage) : null
    if (uncertain) {
      throw new ApiError({
        message:
          'We could not confirm submission. Open My loans to check whether the application already exists before trying again.',
        code: 'UNCERTAIN_MUTATION',
        kind: 'uncertain',
        status: 0,
        details: { stage, cause: error?.code || error?.status },
      })
    }
    if (!draftSynced && (isDraftCapabilityMissing(error) || isPatchBlockedError(error))) {
      return submitViaLegacyApply(values)
    }
    throw error
  }
}

export async function discardServerDraft(draftId) {
  if (!draftId) return
  try {
    await deleteApplicationDraft(draftId)
  } catch (error) {
    if (![403, 404, 405, 409].includes(error?.status)) throw error
  }
}
