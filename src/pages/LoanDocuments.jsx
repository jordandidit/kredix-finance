import { loanStatusLabel } from '../utils/displayLabels'
import { borrowerDocumentGroups } from '../utils/documentLabels'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { messageFromError } from '../api/errors'
import { DOCUMENT_TYPE_LABELS, UPLOADABLE_DOCUMENT_TYPE_LABELS } from '../constants/lending'
import {
  getLoanAssessment,
  getMyLoan,
  listLoanDocuments,
  openLoanDocument,
  uploadLoanDocument,
} from '../services/lendingService'
import { formatDateTime } from '../utils/money'
import LoanSubnav from '../components/portal/LoanSubnav'
import BorrowerInformationRequests from '../components/portal/BorrowerInformationRequests'
import {
  Alert,
  Card,
  DocumentStatusBadge,
  StatusBadge,
  Field,
  LoadingScreen,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  inputClass,
} from '../components/portal/ui'

const ALLOWED = ['application/pdf', 'image/jpeg', 'image/png', 'image/gif']
const ACCEPT =
  '.pdf,.jpg,.jpeg,.png,.gif,application/pdf,image/jpeg,image/png,image/gif'

const DOC_TYPE_KEYS = Object.keys(UPLOADABLE_DOCUMENT_TYPE_LABELS)

/** Pull document type enums from assessment reason strings like "Missing required document: PROOF_OF_INCOME". */
function typesFromAssessmentReasons(reasons) {
  if (!Array.isArray(reasons)) return []
  const found = []
  for (const reason of reasons) {
    const text = String(reason || '')
    for (const type of DOC_TYPE_KEYS) {
      if (text.includes(type) && !found.includes(type)) found.push(type)
    }
  }
  return found
}

function validateFile(file) {
  if (!file) return 'Choose a file to upload.'
  if (file.size > 10 * 1024 * 1024) return 'This file exceeds the maximum size of 10 MB.'
  if (file.type && !ALLOWED.includes(file.type)) {
    return 'Please upload a PDF, JPG, PNG or GIF file.'
  }
  return null
}

export default function LoanDocuments() {
  const { loanId } = useParams()
  return <LoanView key={loanId} loanId={loanId} />
}

function LoanView({ loanId }) {
  const [loan, setLoan] = useState(null)
  const [assessment, setAssessment] = useState(null)
  const [documents, setDocuments] = useState([])
  const [documentType, setDocumentType] = useState('')
  const [file, setFile] = useState(null)
  const [checklistFiles, setChecklistFiles] = useState({})
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [uploadingType, setUploadingType] = useState('')
  const [viewingId, setViewingId] = useState(null)
  const generalFileRef = useRef(null)
  const checklistInputRefs = useRef({})

  const load = async () => {
    const [loanResult, docsResult, assessmentResult] = await Promise.allSettled([
      getMyLoan(loanId),
      listLoanDocuments(loanId),
      getLoanAssessment(loanId),
    ])
    if (loanResult.status === 'fulfilled') setLoan(loanResult.value)
    if (docsResult.status === 'fulfilled') {
      setDocuments(Array.isArray(docsResult.value) ? docsResult.value : [])
    }
    if (assessmentResult.status === 'fulfilled') setAssessment(assessmentResult.value)
    else setAssessment(null)
    if (loanResult.status === 'rejected' && docsResult.status === 'rejected') {
      throw loanResult.reason
    }
  }

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    load()
      .catch((err) => {
        if (!cancelled) setError(messageFromError(err, 'Could not load documents.'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [loanId])

  const missingTypes = useMemo(() => {
    const fromSummary = Array.isArray(loan?.documentSummary?.missing)
      ? loan.documentSummary.missing
      : []
    const fromReasons = typesFromAssessmentReasons(assessment?.reasons)
    const rejectedRequired = documents
      .filter((doc) => doc.status === 'REJECTED')
      .map((doc) => doc.documentType)
      .filter((type) => fromSummary.includes(type) || fromReasons.includes(type))

    const combined = [...fromSummary, ...fromReasons, ...rejectedRequired]
    return [...new Set(combined.filter((type) => DOC_TYPE_KEYS.includes(type)))]
  }, [loan, assessment, documents])

  const groups = borrowerDocumentGroups(DOC_TYPE_KEYS, missingTypes)

  const uploadType = async (type, selectedFile) => {
    const validationError = validateFile(selectedFile)
    if (validationError) {
      setError(validationError)
      return false
    }
    setError('')
    setMessage('')
    setUploadingType(type)
    try {
      await uploadLoanDocument(loanId, type, selectedFile)
      await load()
      setMessage(`${DOCUMENT_TYPE_LABELS[type] || type} uploaded.`)
      return true
    } catch (err) {
      setError(messageFromError(err, 'Could not upload this document.'))
      return false
    } finally {
      setUploadingType('')
    }
  }

  const onChecklistAttach = async (type) => {
    const selected = checklistFiles[type]
    const ok = await uploadType(type, selected)
    if (ok) {
      setChecklistFiles((current) => {
        const next = { ...current }
        delete next[type]
        return next
      })
      const input = checklistInputRefs.current[type]
      if (input) input.value = ''
    }
  }

  const onGeneralUpload = async (event) => {
    event.preventDefault()
    setUploading(true)
    const ok = await uploadType(documentType, file)
    if (ok) {
      setDocumentType('')
      setFile(null)
      if (generalFileRef.current) generalFileRef.current.value = ''
    }
    setUploading(false)
  }

  if (loading) return <LoadingScreen label="Loading documents" />

  const busy = Boolean(uploading || uploadingType)

  return (
    <div>
      <PageHeader
        eyebrow={loan?.reference || 'Loan'}
        title="Documents"
        actions={loan && <StatusBadge value={loan.status} labels={{ [loan.status]: loanStatusLabel(loan.status, 'borrower') }} />}
        description="Upload the files requested for this application. Completeness is determined by Kredix finance."
      />
      <LoanSubnav />
      {error ? (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      ) : null}
      {message ? (
        <div className="mb-4">
          <Alert tone="success">{message}</Alert>
        </div>
      ) : null}

      <div className="mb-4">
        <BorrowerInformationRequests loanId={loanId} loanStatus={loan?.status} />
      </div>

      {missingTypes.length ? (
        <Card className="mb-4">
          <h2 className="text-[16px] font-semibold">Still needed</h2>
          <p className="mt-1 text-[13px] text-[#68736C]">
            Attach each missing file here.
          </p>
          <ul className="mt-4 divide-y divide-[#E4E9E6]">
            {missingTypes.map((type) => {
              const selected = checklistFiles[type]
              const rowBusy = uploadingType === type
              return (
                <li key={type} className="py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-[#1A2420]">
                        {DOCUMENT_TYPE_LABELS[type] || type}
                        <span className="ml-0.5 font-semibold text-[#B42318]" aria-hidden="true">
                          *
                        </span>
                      </p>
                      <p className="mt-0.5 text-[12.5px] text-[#68736C]">PDF, JPG, PNG or GIF · max 10 MB</p>
                      <input
                        ref={(node) => {
                          checklistInputRefs.current[type] = node
                        }}
                        className={`${inputClass} mt-3 max-w-md py-2.5`}
                        type="file"
                        accept={ACCEPT}
                        disabled={busy}
                        onChange={(event) => {
                          const nextFile = event.target.files?.[0] || null
                          setChecklistFiles((current) => ({ ...current, [type]: nextFile }))
                        }}
                      />
                      {selected ? (
                        <p className="mt-1 text-[12.5px] text-[#0F6B4F]">{selected.name}</p>
                      ) : null}
                    </div>
                    <PrimaryButton
                      type="button"
                      disabled={busy || !selected}
                      onClick={() => onChecklistAttach(type)}
                    >
                      {rowBusy ? 'Uploading…' : 'Attach'}
                    </PrimaryButton>
                  </div>
                </li>
              )
            })}
          </ul>
        </Card>
      ) : (
        <div className="mb-4">
          <Alert tone="success">No missing required documents reported for this loan.</Alert>
        </div>
      )}

      <Card className="mb-4">
        <h2 className="text-[16px] font-semibold">Upload another document</h2>
        <p className="mt-1 text-[13px] text-[#68736C]">
          Use this for replacements or optional types. Missing types are listed first.
        </p>
        <form className="mt-4 grid gap-4 md:grid-cols-2" onSubmit={onGeneralUpload}>
          <Field label="Document type" required>
            <select
              className={inputClass}
              required
              value={documentType}
              onChange={(event) => setDocumentType(event.target.value)}
            >
              <option value="">Choose a document type</option>
              {groups.map(group => (
                <optgroup key={group.label} label={group.label}>
                  {group.types.map(type => <option key={type} value={type}>{DOCUMENT_TYPE_LABELS[type]}</option>)}
                </optgroup>
              ))}
            </select>
          </Field>
          <Field label="File" hint="PDF, JPG, PNG or GIF · max 10 MB" required>
            <input
              ref={generalFileRef}
              className={`${inputClass} py-2.5`}
              type="file"
              accept={ACCEPT}
              onChange={(event) => setFile(event.target.files?.[0] || null)}
            />
          </Field>
          <div className="md:col-span-2">
            <PrimaryButton type="submit" disabled={busy || !documentType}>
              {uploading ? 'Uploading…' : 'Upload'}
            </PrimaryButton>
          </div>
        </form>
      </Card>

      <Card>
        <h2 className="text-[16px] font-semibold">Uploaded files</h2>
        {documents.length === 0 ? (
          <p className="mt-3 text-[14.5px] text-[#68736C]">No documents uploaded yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-[#E4E9E6]">
            {documents.map((doc) => (
              <li key={doc.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-medium">
                    {DOCUMENT_TYPE_LABELS[doc.documentType] || doc.documentType}
                  </p>
                  <p className="text-[13px] text-[#68736C]">
                    {doc.originalFileName} · {formatDateTime(doc.uploadedAt)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <DocumentStatusBadge value={doc.status} />
                  <SecondaryButton
                    type="button"
                    disabled={viewingId === doc.id}
                    onClick={async () => {
                      setError('')
                      setViewingId(doc.id)
                      try {
                        await openLoanDocument(loanId, doc)
                      } catch (err) {
                        setError(messageFromError(err, 'Could not open this document.'))
                      } finally {
                        setViewingId(null)
                      }
                    }}
                  >
                    {viewingId === doc.id ? 'Opening…' : 'View'}
                  </SecondaryButton>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
