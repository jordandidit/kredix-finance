import { useEffect, useState } from 'react'
import { messageFromError } from '../../api/errors'
import { deleteDraftDocument, listDraftDocuments } from '../../services/draftService'
import { documentFieldKey, documentLabel } from '../../utils/documentLabels'
import ConfirmDialog from '../portal/ConfirmDialog'
import { Alert } from '../portal/ui'

/** Files already on the server draft. Submitting keeps a saved file over a new one, so replacing means removing first. */
export default function SavedDraftDocuments({ draftId, onItems, onRemoved, disabled = false, t }) {
  const [items, setItems] = useState([])
  const [error, setError] = useState('')
  const updateItems = rows => {
    const items = Array.isArray(rows) ? rows : rows?.content ?? rows?.documents ?? []
    setItems(items)
    onItems(items)
  }
  const [busy, setBusy] = useState(false)
  const [toRemove, setToRemove] = useState(null)

  useEffect(() => {
    if (!draftId) return undefined
    let cancelled = false
    listDraftDocuments(draftId)
      .then((rows) => {
        if (!cancelled) updateItems(rows)
      })
      .catch((err) => {
        if (!cancelled) setError(messageFromError(err, t('savedDocs.loadFailed')))
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftId])

  const label = (type) => {
    const known = documentFieldKey(type)
    return known ? t(`docs.${known}`) : documentLabel(type)
  }

  const remove = async () => {
    const doc = toRemove
    setToRemove(null)
    setBusy(true)
    setError('')
    try {
      await deleteDraftDocument(draftId, doc.id)
      updateItems(items.filter(item => item.id !== doc.id))
    } catch (err) {
      setError(messageFromError(err, t('savedDocs.removeFailed')))
      // It may have been removed anyway, so show what the server really has.
      try {
        const rows = await listDraftDocuments(draftId)
        updateItems(rows)
      } catch {
        /* keep the current list */
      }
    } finally {
      await onRemoved()
      setBusy(false)
    }
  }

  if (!items.length && !error) return null

  return (
    <div className="mb-6 rounded-[16px] border border-[#E4E9E6] bg-white p-4">
      <p className="text-[15px] font-semibold">{t('savedDocs.title')}</p>
      <p className="mt-1 text-[13.5px] text-[#68736C]">{t('savedDocs.hint')}</p>
      {error ? (
        <div className="mt-3">
          <Alert>{error}</Alert>
        </div>
      ) : null}
      <ul className="mt-3 divide-y divide-[#E4E9E6]">
        {items.map((doc) => (
          <li key={doc.id} className="flex items-center justify-between gap-3 py-2">
            <div className="min-w-0">
              <p className="text-[14px] font-medium">{label(doc.documentType)}</p>
              <p className="truncate text-[12.5px] text-[#68736C]">{doc.originalFileName}</p>
            </div>
            <button
              type="button"
              className="shrink-0 text-[13px] font-semibold text-[#B42318] disabled:opacity-50"
              disabled={disabled || busy}
              onClick={() => setToRemove(doc)}
            >
              {t('remove')}
            </button>
          </li>
        ))}
      </ul>
      {toRemove ? (
        <ConfirmDialog
          title={t('savedDocs.confirmTitle')}
          confirmLabel={t('remove')}
          cancelLabel={t('savedDocs.cancel')}
          onConfirm={remove}
          onCancel={() => setToRemove(null)}
        >
          {label(toRemove.documentType)}: {toRemove.originalFileName}
        </ConfirmDialog>
      ) : null}
    </div>
  )
}
