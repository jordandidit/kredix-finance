import { useMemo, useState } from 'react'
import {
  DOCUMENT_RECEIVED_VIA,
  DOCUMENT_RECEIVED_VIA_LABELS,
  DOCUMENT_TYPE_LABELS,
  LOAN_DOCUMENT_ORIGIN_LABELS,
} from '../../../constants/lending'
import {
  Alert,
  Card,
  DocumentStatusBadge,
  Field,
  PrimaryButton,
  SecondaryButton,
  inputClass,
} from '../../portal/ui'

function actionButtonClass(tone, disabled) {
  const base = 'text-[13px] font-semibold transition-opacity'
  if (disabled) return `${base} cursor-not-allowed text-[#9AA59E] opacity-60`
  if (tone === 'danger') return `${base} text-[#B42318] hover:opacity-80`
  if (tone === 'muted') return `${base} text-[#5C6B64] hover:text-[#073D2D]`
  return `${base} text-[#0F6B4F] hover:opacity-80`
}

function DocumentActions({ doc, canPatch, busy, viewingId, onView, onVerify, onReject }) {
  const status = doc.status
  const isBusy = Boolean(busy)
  const isViewing = viewingId === doc.id
  const canVerify = canPatch && status !== 'VERIFIED'
  const canReject = canPatch && status !== 'REJECTED'

  return (
    <div className="flex flex-wrap items-center gap-2">
      <DocumentStatusBadge value={status} />
      <button
        type="button"
        className={actionButtonClass('muted', isBusy || isViewing)}
        disabled={isBusy || isViewing}
        onClick={() => onView(doc)}
      >
        {isViewing ? 'Opening…' : 'View'}
      </button>
      {canPatch ? (
        <>
          <button
            type="button"
            className={actionButtonClass('default', isBusy || !canVerify)}
            disabled={isBusy || !canVerify}
            title={status === 'VERIFIED' ? 'Already verified' : 'Mark as verified'}
            onClick={() => onVerify(doc)}
          >
            {status === 'VERIFIED' ? 'Verified' : 'Verify'}
          </button>
          <button
            type="button"
            className={actionButtonClass('danger', isBusy || !canReject)}
            disabled={isBusy || !canReject}
            title={status === 'REJECTED' ? 'Already rejected' : 'Mark as rejected'}
            onClick={() => onReject(doc)}
          >
            {status === 'REJECTED' ? 'Rejected' : 'Reject'}
          </button>
        </>
      ) : null}
    </div>
  )
}

export default function DocumentsSection({
  loan,
  documents,
  canPatch,
  canUpload = false,
  busy,
  onVerify,
  onVerifyMany,
  onReject,
  onView,
  onUpload,
}) {
  const summary = loan.documentSummary || {}
  const missing = Array.isArray(summary.missing) ? summary.missing : []
  const unverified = useMemo(
    () => documents.filter((doc) => String(doc.status || '').toUpperCase() !== 'VERIFIED'),
    [documents],
  )
  const [viewingId, setViewingId] = useState(null)
  const [viewError, setViewError] = useState('')
  const [docType, setDocType] = useState('NATIONAL_ID_OR_PASSPORT')
  const [receivedVia, setReceivedVia] = useState('IN_PERSON')
  const [file, setFile] = useState(null)
  const [selectedIds, setSelectedIds] = useState(() => new Set())

  const selectableIds = useMemo(() => new Set(unverified.map((doc) => doc.id).filter(Boolean)), [unverified])
  const selectedDocs = useMemo(
    () => documents.filter((doc) => selectedIds.has(doc.id) && selectableIds.has(doc.id)),
    [documents, selectedIds, selectableIds],
  )
  const allSelectableSelected =
    selectableIds.size > 0 && [...selectableIds].every((id) => selectedIds.has(id))

  const toggleOne = (id) => {
    if (!selectableIds.has(id)) return
    setSelectedIds((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleAllSelectable = () => {
    setSelectedIds((current) => {
      if (allSelectableSelected) return new Set()
      return new Set(selectableIds)
    })
  }

  const handleView = async (doc) => {
    setViewError('')
    setViewingId(doc.id)
    try {
      await onView(doc)
    } catch (err) {
      setViewError(err?.message || 'Could not open this document.')
    } finally {
      setViewingId(null)
    }
  }

  const handleBulkVerify = async () => {
    if (!selectedDocs.length || !onVerifyMany) return
    const ok = await onVerifyMany(selectedDocs)
    if (ok !== false) setSelectedIds(new Set())
  }

  return (
    <div className="space-y-4">
      <Card>
        <h2 className="text-[16px] font-semibold">Document summary</h2>
        <p className="mt-1 text-[13.5px] text-[#68736C]">
          {summary.providedCount ?? documents.length} provided · {summary.requiredCount ?? '—'} required
          {summary.complete === true ? ' · All required types uploaded' : ''}
          {summary.complete === false ? ' · Package incomplete' : ''}
          {unverified.length ? ` · ${unverified.length} not verified yet` : ''}
        </p>
        {missing.length ? (
          <div className="mt-3">
            <Alert tone="warning">
              Missing required types:{' '}
              {missing.map((type) => DOCUMENT_TYPE_LABELS[type] || type).join(', ')}
            </Alert>
          </div>
        ) : null}
        {!missing.length && unverified.length ? (
          <div className="mt-3">
            <Alert tone="warning">
              Uploaded is not enough for approval. A loan officer must <strong>Verify</strong> required
              documents (select several below to verify at once). Until then the server returns UNVERIFIED
              REQUIRED DOCUMENTS.
            </Alert>
          </div>
        ) : null}
        {!canPatch && unverified.length ? (
          <div className="mt-3">
            <Alert tone="info">
              Your role cannot verify documents. Ask a loan officer to open Documents and verify each file.
            </Alert>
          </div>
        ) : null}
      </Card>

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold">Uploaded documents</h2>
            {canPatch && unverified.length ? (
              <p className="mt-1 text-[13px] text-[#68736C]">
                Select unverified files, then verify them together.
              </p>
            ) : null}
          </div>
          {canPatch && unverified.length ? (
            <div className="flex flex-wrap items-center gap-2">
              <SecondaryButton type="button" disabled={Boolean(busy)} onClick={toggleAllSelectable}>
                {allSelectableSelected ? 'Clear selection' : `Select all unverified (${unverified.length})`}
              </SecondaryButton>
              <PrimaryButton
                type="button"
                disabled={Boolean(busy) || selectedDocs.length === 0}
                onClick={handleBulkVerify}
              >
                {busy === 'doc-bulk'
                  ? 'Verifying…'
                  : selectedDocs.length
                    ? `Verify selected (${selectedDocs.length})`
                    : 'Verify selected'}
              </PrimaryButton>
            </div>
          ) : null}
        </div>
        {viewError ? (
          <div className="mt-3">
            <Alert>{viewError}</Alert>
          </div>
        ) : null}
        {canPatch && selectedDocs.length ? (
          <p className="mt-3 text-[13px] font-medium text-[#0F6B4F]">
            {selectedDocs.length} selected for verification
          </p>
        ) : null}
        <ul className="mt-4 divide-y divide-[#E4E9E6]">
          {documents.map((doc) => {
            const canSelect = canPatch && selectableIds.has(doc.id)
            const checked = selectedIds.has(doc.id)
            return (
              <li key={doc.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  {canPatch ? (
                    <input
                      type="checkbox"
                      className="mt-1 size-4 shrink-0 rounded border-[#C5CDC8] text-[#0F6B4F] focus:ring-[#0F6B4F]"
                      checked={checked}
                      disabled={!canSelect || Boolean(busy)}
                      aria-label={`Select ${DOCUMENT_TYPE_LABELS[doc.documentType] || doc.documentType}`}
                      onChange={() => toggleOne(doc.id)}
                    />
                  ) : null}
                  <div className="min-w-0">
                    <p className="font-medium">{DOCUMENT_TYPE_LABELS[doc.documentType] || doc.documentType}</p>
                    <p className="truncate text-[13px] text-[#68736C]">{doc.originalFileName || '—'}</p>
                    {doc.origin === 'STAFF_EXTERNAL' ? (
                      <p className="text-[12px] text-[#0F6B4F]">
                        {LOAN_DOCUMENT_ORIGIN_LABELS.STAFF_EXTERNAL}
                        {doc.receivedVia
                          ? ` · ${DOCUMENT_RECEIVED_VIA_LABELS[doc.receivedVia] || doc.receivedVia}`
                          : ''}
                      </p>
                    ) : doc.contentType ? (
                      <p className="text-[12px] text-[#9AA59E]">{doc.contentType}</p>
                    ) : null}
                  </div>
                </div>
                <DocumentActions
                  doc={doc}
                  canPatch={canPatch}
                  busy={busy}
                  viewingId={viewingId}
                  onView={handleView}
                  onVerify={onVerify}
                  onReject={onReject}
                />
              </li>
            )
          })}
        </ul>
        {documents.length === 0 ? (
          <p className="mt-3 text-[14.5px] text-[#68736C]">No documents uploaded.</p>
        ) : null}
      </Card>

      {canUpload && onUpload ? (
        <Card>
          <h2 className="text-[16px] font-semibold">Upload for the borrower</h2>
          <p className="mt-1 text-[13.5px] text-[#68736C]">
            Scans, WhatsApp or email copies the applicant handed over. They will see these on their
            documents page.
          </p>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <Field label="Document type">
              <select className={inputClass} value={docType} onChange={(event) => setDocType(event.target.value)}>
                {Object.entries(DOCUMENT_TYPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Received via">
              <select
                className={inputClass}
                value={receivedVia}
                onChange={(event) => setReceivedVia(event.target.value)}
              >
                {DOCUMENT_RECEIVED_VIA.map((value) => (
                  <option key={value} value={value}>
                    {DOCUMENT_RECEIVED_VIA_LABELS[value]}
                  </option>
                ))}
              </select>
            </Field>
            <div className="md:col-span-2">
              <Field label="File">
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.gif"
                  onChange={(event) => setFile(event.target.files?.[0] || null)}
                />
              </Field>
            </div>
          </div>
          <PrimaryButton
            className="mt-4"
            disabled={Boolean(busy) || !file}
            onClick={async () => {
              await onUpload({ documentType: docType, receivedVia, file })
              setFile(null)
            }}
          >
            {busy === 'upload-doc' ? 'Uploading…' : 'Upload document'}
          </PrimaryButton>
        </Card>
      ) : null}
    </div>
  )
}
