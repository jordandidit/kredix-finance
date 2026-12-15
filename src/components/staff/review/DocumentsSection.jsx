import { enumLabel } from '../../../utils/displayLabels.js'
import ConfirmDialog from '../../portal/ConfirmDialog'
import { duplicateWarnings, findDuplicateDocuments, scoringPromptHref, requestVerification } from '../../../utils/documentIntegrity.js'
import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Upload } from 'lucide-react'
import {
  DOCUMENT_RECEIVED_VIA,
  DOCUMENT_RECEIVED_VIA_LABELS,
  LOAN_DOCUMENT_ORIGIN_LABELS,
  isStaffOnlyDocumentType,
} from '../../../constants/lending'
import {
  buildDocumentChecklist,
  documentTypeOptionGroups,
  documentHint,
  documentLabel,
} from '../../../utils/documentLabels'
import {
  Alert,
  Card,
  DocumentStatusBadge,
  Field,
  PrimaryButton,
  SecondaryButton,
  inputClass,
} from '../../portal/ui'
import { ActionFeedback } from './ActionFeedback'

const STATUS_COPY = {
  verified: { label: 'Verified', className: 'bg-[#E9F8EF] text-[#0F6B4F]' },
  uploaded: { label: 'Pending review', className: 'bg-[#E8F1FF] text-[#1849A9]' },
  rejected: { label: 'Needs re-upload', className: 'bg-[#FDECEC] text-[#B42318]' },
  missing: { label: 'Missing', className: 'bg-[#FFF4D6] text-[#7A5B00]' },
}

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
  // Payment proofs come from the staff member who recorded the repayment and are not reviewed.
  const reviewable = canPatch && !isStaffOnlyDocumentType(doc.documentType)
  const canVerify = reviewable && status !== 'VERIFIED'
  const canReject = reviewable && status !== 'REJECTED'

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
      {reviewable ? (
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
  scoringHref = null,
  scoringCompleted,
}) {
  const summary = loan.documentSummary || {}
  // Application evidence only: payment proofs are listed but stay out of the checklist and review.
  const reviewableDocuments = useMemo(
    () => documents.filter((doc) => !isStaffOnlyDocumentType(doc.documentType)),
    [documents],
  )
  const missing = Array.isArray(summary.missing) ? summary.missing : []
  const requiredTypes = missing.length
    ? [
        ...new Set([
          ...missing,
          ...reviewableDocuments.map((d) => d.documentType).filter(Boolean),
        ]),
      ]
    : summary.requiredTypes || undefined
  const checklist = useMemo(
    () => buildDocumentChecklist(requiredTypes, reviewableDocuments),
    [requiredTypes, reviewableDocuments],
  )
  const unverified = useMemo(
    () => reviewableDocuments.filter((doc) => String(doc.status || '').toUpperCase() !== 'VERIFIED'),
    [reviewableDocuments],
  )
  const allRequiredOk = checklist.every((row) => row.status === 'verified' || row.status === 'uploaded')
  const allVerified =
    checklist.length > 0 &&
    checklist.every((row) => row.status === 'verified') &&
    unverified.length === 0

  const [viewingId, setViewingId] = useState(null)
  const [viewError, setViewError] = useState('')
  const [docType, setDocType] = useState('NATIONAL_ID_OR_PASSPORT')
  const [receivedVia, setReceivedVia] = useState('IN_PERSON')
  const [queue, setQueue] = useState([])
  const [uploadProgress, setUploadProgress] = useState('')
  const [selectedIds, setSelectedIds] = useState(() => new Set())
  const [fileDragOver, setFileDragOver] = useState(false)
  const fileInputRef = useRef(null)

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

  const [confirmation, setConfirmation] = useState(null)
  const warnings = duplicateWarnings(findDuplicateDocuments(documents), documentLabel)
  const handleBulkVerify = async () => {
    if (!selectedDocs.length || !onVerifyMany) return
    const ok = await onVerifyMany(selectedDocs)
    if (ok !== false) setSelectedIds(new Set())
  }

  const addFiles = (fileList) => {
    const next = Array.from(fileList || [])
    if (!next.length) return
    setQueue((current) => [
      ...current,
      ...next.map((file) => ({
        id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        documentType: docType,
      })),
    ])
  }

  const removeQueued = (id) => setQueue((current) => current.filter((item) => item.id !== id))

  const submitQueue = async () => {
    if (!queue.length || !onUpload) return
    setUploadProgress(`Uploading 0 of ${queue.length}…`)
    let done = 0
    try {
      for (const item of queue) {
        await onUpload({
          documentType: item.documentType,
          receivedVia,
          file: item.file,
        })
        done += 1
        setUploadProgress(`Uploading ${done} of ${queue.length}…`)
      }
      setQueue([])
      setUploadProgress('')
    } catch {
      setUploadProgress(done ? `Stopped after ${done} of ${queue.length}. Fix and retry remaining.` : '')
    }
  }

  return (
    <div id="officer-documents" className="scroll-mt-24 space-y-4">
      {warnings.size > 0 && (
        <Alert tone="warning">{warnings.size} attachments may be duplicates across document types. Compare them before verifying.</Alert>
      )}
      {confirmation && (
        <ConfirmDialog
          title="Verify possible duplicates?"
          confirmLabel="Verify anyway"
          onCancel={() => setConfirmation(null)}
          onConfirm={() => {
            setConfirmation(null)
            confirmation.verify()
          }}
        >
          {confirmation.flagged.map(doc => (
            <p key={doc.id}>{documentLabel(doc.documentType)}: {warnings.get(doc)}</p>
          ))}
        </ConfirmDialog>
      )}
      <Card>
        <h2 className="text-[16px] font-semibold">Document checklist</h2>
        <p className="mt-1 text-[13.5px] text-[#68736C]">
          Required items are marked automatically from what is already on file. Confirm verification —
          you do not need to tick missing types by hand.
        </p>
        <ul className="mt-4 space-y-2">
          {checklist.map((row) => {
            const tone = STATUS_COPY[row.status] || STATUS_COPY.missing
            return (
              <li
                key={row.type}
                className="flex flex-wrap items-start justify-between gap-2 rounded-[12px] border border-[#E4E9E6] px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-[14px] font-medium text-[#111814]">{row.label}</p>
                  {row.hint ? <p className="mt-0.5 text-[12.5px] text-[#68736C]">{row.hint}</p> : null}
                </div>
                <span className={`inline-flex rounded-full px-2.5 py-1 text-[12px] font-semibold ${tone.className}`}>
                  {tone.label}
                </span>
              </li>
            )
          })}
        </ul>
        <p className="mt-3 text-[13px] text-[#68736C]">
          {summary.providedCount ?? documents.length} provided · {summary.requiredCount ?? checklist.length}{' '}
          required
          {allRequiredOk ? ' · All required types present' : ' · Package incomplete'}
          {unverified.length ? ` · ${unverified.length} not verified yet` : ''}
        </p>
        {missing.length ? (
          <div className="mt-3">
            <Alert tone="warning">
              Still missing: {missing.map((type) => documentLabel(type)).join(', ')}
            </Alert>
          </div>
        ) : null}
        {canPatch && !missing.length && unverified.length ? (
          <div className="mt-3">
            <Alert tone="warning">
              Files are uploaded but not verified yet. Select them below and verify together before
              approval.
            </Alert>
          </div>
        ) : null}
        {allVerified ? (
          <div className="mt-3">
            <Alert tone="success">
              All required documents verified.
              {scoringPromptHref(scoringHref, scoringCompleted) ? (
                <div className="mt-3">
                  <Link to={scoringHref} className="font-semibold text-[#0F6B4F] underline-offset-2 hover:underline">
                    Run credit scoring
                  </Link>
                </div>
              ) : null}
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

      <div id="officer-documents-list" className="scroll-mt-24">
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
                onClick={() => requestVerification(selectedDocs, warnings, handleBulkVerify, setConfirmation)}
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
        <ActionFeedback action="doc-bulk" />
        <ActionFeedback action="doc" />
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
                      aria-label={`Select ${documentLabel(doc.documentType)}`}
                      onChange={() => toggleOne(doc.id)}
                    />
                  ) : null}
                  <div className="min-w-0">
                    <p className="font-medium">{documentLabel(doc.documentType)}</p>
                    {warnings.has(doc) && <p className="text-sm text-[#7A5B00]">{warnings.get(doc)}</p>}
                    {documentHint(doc.documentType) ? (
                      <p className="text-[12px] text-[#9AA59E]">{documentHint(doc.documentType)}</p>
                    ) : null}
                    <p className="truncate text-[13px] text-[#68736C]">{doc.originalFileName || '—'}</p>
                    {doc.origin === 'STAFF_EXTERNAL' ? (
                      <p className="text-[12px] text-[#0F6B4F]">
                        {LOAN_DOCUMENT_ORIGIN_LABELS.STAFF_EXTERNAL}
                        {doc.receivedVia
                          ? ` · ${DOCUMENT_RECEIVED_VIA_LABELS[doc.receivedVia] || enumLabel(doc.receivedVia)}`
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
                  onVerify={() => requestVerification([doc], warnings, () => onVerify(doc), setConfirmation)}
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
      </div>

      {canUpload && onUpload ? (
        <Card>
          <h2 className="text-[16px] font-semibold">Upload for the borrower</h2>
          <p className="mt-1 text-[13.5px] text-[#68736C]">
            Add one or more files, then submit them together. Scans from WhatsApp or email are fine.
          </p>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <Field label="Document type" hint={documentHint(docType)} required>
              <select className={inputClass} value={docType} onChange={(event) => setDocType(event.target.value)}>
                {documentTypeOptionGroups().map((group) => (
                  <optgroup key={group.label} label={group.label}>
                    {group.options.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </Field>
            <Field label="Received via" required>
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
              <p className="mb-1.5 text-[14px] font-medium text-[#111814]">
                Choose files to upload
                <span className="ml-0.5 font-semibold text-[#B42318]" aria-hidden="true">
                  *
                </span>
              </p>
              <button
                type="button"
                disabled={Boolean(busy) || Boolean(uploadProgress)}
                onClick={() => fileInputRef.current?.click()}
                onDragEnter={(event) => {
                  event.preventDefault()
                  setFileDragOver(true)
                }}
                onDragOver={(event) => {
                  event.preventDefault()
                  setFileDragOver(true)
                }}
                onDragLeave={() => setFileDragOver(false)}
                onDrop={(event) => {
                  event.preventDefault()
                  setFileDragOver(false)
                  addFiles(event.dataTransfer.files)
                }}
                className={`flex min-h-[132px] w-full flex-col items-center justify-center rounded-[14px] border-2 border-dashed px-4 py-6 text-center transition-colors ${
                  fileDragOver
                    ? 'border-[#0F6B4F] bg-[#E9F8EF]'
                    : 'border-[#C5CDC8] bg-[#FAFBFA] hover:border-[#0F6B4F]/55 hover:bg-[#F3F8F5]'
                } disabled:cursor-not-allowed disabled:opacity-60`}
              >
                <span className="inline-flex size-11 items-center justify-center rounded-full bg-[#E9F8EF] text-[#0F6B4F]">
                  <Upload className="size-5" aria-hidden />
                </span>
                <span className="mt-3 text-[15px] font-semibold text-[#073D2D]">
                  {queue.length
                    ? `Add more files · ${queue.length} ready`
                    : 'Drop files here or click to browse'}
                </span>
                <span className="mt-1 max-w-[420px] text-[13px] leading-relaxed text-[#68736C]">
                  PDF, JPG, JPEG, PNG, or GIF. You can select multiple files.
                </span>
                <span className="mt-4 inline-flex min-h-10 items-center rounded-[12px] border border-[#DDE4DF] bg-white px-4 text-[13.5px] font-semibold text-[#073D2D]">
                  Browse files
                </span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.jpg,.jpeg,.png,.gif"
                className="sr-only"
                onChange={(event) => {
                  addFiles(event.target.files)
                  event.target.value = ''
                }}
              />
            </div>
          </div>
          {queue.length ? (
            <ul className="mt-3 divide-y divide-[#E4E9E6] rounded-[12px] border border-[#E4E9E6]">
              {queue.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 px-3 py-2 text-[13.5px]">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[#111814]">{item.file.name}</p>
                    <p className="text-[12px] text-[#68736C]">{documentLabel(item.documentType)}</p>
                  </div>
                  <button
                    type="button"
                    className="shrink-0 text-[13px] font-semibold text-[#B42318]"
                    onClick={() => removeQueued(item.id)}
                    disabled={Boolean(busy) || Boolean(uploadProgress)}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {uploadProgress ? <p className="mt-3 text-[13px] text-[#0F6B4F]">{uploadProgress}</p> : null}
          <PrimaryButton
            className="mt-4"
            disabled={Boolean(busy) || Boolean(uploadProgress) || !queue.length}
            onClick={submitQueue}
          >
            {uploadProgress
              ? uploadProgress
              : queue.length
                ? `Upload ${queue.length} file${queue.length === 1 ? '' : 's'}`
                : 'Upload documents'}
          </PrimaryButton>
          <ActionFeedback action="upload-doc" />
        </Card>
      ) : null}
    </div>
  )
}
