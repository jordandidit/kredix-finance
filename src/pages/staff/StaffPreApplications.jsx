import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom'
import { messageFromError } from '../../api/errors'
import { useAuth } from '../../auth/AuthContext'
import { canDefer, canUploadStaffLoanDocument, canViewAllLoans } from '../../auth/roles'
import {
  DOCUMENT_RECEIVED_VIA,
  DOCUMENT_RECEIVED_VIA_LABELS,
} from '../../constants/lending'
import {
  closeAdminPreApplication,
  followUpAdminPreApplication,
  getAdminPreApplication,
  listAdminPreApplications,
  uploadAdminPreApplicationDocument,
} from '../../services/preApplicationService'
import { listAdminLoans } from '../../services/adminLendingService'
import { matchPreAppToApplication, preAppAccountId } from '../../utils/preAppMatch'
import { searchQueryFrom } from '../../utils/staffSearch'
import { nameFromObject } from '../../utils/borrower'
import {
  buildDocumentChecklist,
  documentHint,
  documentLabel,
  documentTypeOptionGroups,
  requiredDocumentTypesFor,
} from '../../utils/documentLabels'
import { loanReference, productLabel } from '../../utils/displayLabels'
import { formatDateTime, formatMoney } from '../../utils/money'
import ConfirmDialog from '../../components/portal/ConfirmDialog'
import {
  Alert,
  Card,
  DefinitionList,
  DestructiveButton,
  EmptyState,
  Field,
  LoadingScreen,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  inputClass,
  textareaClass,
} from '../../components/portal/ui'

const STATUS_LABELS = {
  RECEIVED: 'Waiting for them to finish applying',
  CLAIMED: 'They started an account',
  CLOSED: 'Closed',
}

const STATUS_COPY = {
  verified: { label: 'On file / verified', className: 'bg-[#E9F8EF] text-[#0F6B4F]' },
  uploaded: { label: 'On file', className: 'bg-[#E8F1FF] text-[#1849A9]' },
  rejected: { label: 'Needs re-upload', className: 'bg-[#FDECEC] text-[#B42318]' },
  missing: { label: 'Missing', className: 'bg-[#FFF4D6] text-[#7A5B00]' },
}

function pick(source, ...keys) {
  if (!source || typeof source !== 'object') return null
  for (const key of keys) {
    const parts = String(key).split('.')
    let current = source
    for (const part of parts) {
      if (current == null) break
      current = current[part]
    }
    if (current != null && current !== '') return current
  }
  return null
}

function preAppFacts(detail) {
  if (!detail) return []
  const currency = pick(detail, 'currency') || 'RWF'
  const amount = pick(detail, 'requestedAmount', 'amount', 'loanRequest.requestedAmount')
  const tenure = pick(detail, 'requestedTenureMonths', 'tenureMonths', 'loanRequest.requestedTenureMonths')
  const income = pick(detail, 'monthlyIncome', 'income.monthlyIncome', 'employment.monthlyIncome')
  const product = pick(detail, 'productType', 'loanType', 'loanRequest.productType')
  return [
    { label: 'Name', value: nameFromObject(detail) || pick(detail, 'fullName', 'name') },
    { label: 'Phone', value: pick(detail, 'phoneNumber', 'phone', 'primaryPhone') },
    { label: 'Email', value: pick(detail, 'email') },
    { label: 'National ID', value: pick(detail, 'nationalId', 'idNumber', 'nationalIdNumber') },
    { label: 'Reference', value: pick(detail, 'reference', 'applicationNumber', 'preApplicationNumber', 'id') },
    { label: 'Product', value: product ? productLabel(product) : null },
    { label: 'Amount they asked for', value: amount != null ? formatMoney(amount, currency) : null },
    { label: 'How long they want it', value: tenure != null ? `${tenure} months` : null },
    { label: 'What the money is for', value: pick(detail, 'purpose', 'purposeDetail', 'loanUse') },
    { label: 'Work situation', value: pick(detail, 'employmentStatus', 'employment.status') },
    { label: 'Monthly income they stated', value: income != null ? formatMoney(income, currency) : null },
    { label: 'Country', value: pick(detail, 'countryCode', 'country') },
    { label: 'Received', value: pick(detail, 'createdAt', 'submittedAt') ? formatDateTime(pick(detail, 'createdAt', 'submittedAt')) : null },
    { label: 'Closed', value: detail.closedAt ? formatDateTime(detail.closedAt) : null },
    { label: 'Reason closed', value: detail.closedReason },
    { label: 'Status', value: STATUS_LABELS[detail.status] || detail.status },
  ].filter((row) => row.value != null && row.value !== '')
}

function documentsFromDetail(detail) {
  if (!detail) return []
  const raw =
    detail.documents ||
    detail.uploadedDocuments ||
    detail.draftDocuments ||
    detail.documentList ||
    []
  return Array.isArray(raw) ? raw : []
}

const DOCUMENT_TYPE_GROUPS = documentTypeOptionGroups()

function composeAskMessage(missingRows, extra, name) {
  const greeting = name && name !== 'Applicant' ? `Hello ${name.split(' ')[0]},` : 'Hello,'
  const lines = missingRows.map((row) => `• ${row.label}${row.hint ? ` — ${row.hint}` : ''}`)
  const extraLine = extra.trim()
  return [
    greeting,
    '',
    'Thank you for starting a Kredix application. To continue, we still need:',
    '',
    ...lines,
    extraLine ? `• ${extraLine}` : null,
    '',
    'Reply to this email or finish the steps in your Kredix account. We will pick up from there.',
    '',
    'Kredix',
  ]
    .filter((line) => line != null)
    .join('\n')
}

function matchesQuery(item, query) {
  const q = String(query || '').trim().toLowerCase()
  if (!q) return true
  const haystack = [
    nameFromObject(item),
    item.fullName,
    item.name,
    item.email,
    item.phoneNumber,
    item.phone,
    item.primaryPhone,
    item.nationalId,
    item.idNumber,
    item.reference,
    item.applicationNumber,
    item.preApplicationNumber,
    item.id,
    item.preApplicationId,
    item.status,
    STATUS_LABELS[item.status],
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
  return haystack.includes(q)
}

function useDebouncedValue(value, delayMs = 250) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs)
    return () => window.clearTimeout(timer)
  }, [value, delayMs])
  return debounced
}

export default function StaffPreApplications() {
  const { user } = useAuth()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const openParam = searchParams.get('open')
  const [items, setItems] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [detail, setDetail] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState(() => searchQueryFrom(searchParams, location.state))
  const [linkedApplication, setLinkedApplication] = useState(null)
  const debouncedSearch = useDebouncedValue(search, 250)
  const [docType, setDocType] = useState('NATIONAL_ID_OR_PASSPORT')
  const [receivedVia, setReceivedVia] = useState('IN_PERSON')
  const [queue, setQueue] = useState([])
  const [uploadProgress, setUploadProgress] = useState('')
  const [extraAsk, setExtraAsk] = useState('')
  const [closeReason, setCloseReason] = useState('')
  const [confirmClose, setConfirmClose] = useState(false)
  const [includeMissingInAsk, setIncludeMissingInAsk] = useState(true)

  const facts = useMemo(() => preAppFacts(detail), [detail])
  const displayName = detail ? nameFromObject(detail) || detail.email || 'Applicant' : ''
  const docs = useMemo(() => documentsFromDetail(detail), [detail])
  const checklist = useMemo(() => {
    if (!detail) return []
    return buildDocumentChecklist(requiredDocumentTypesFor(detail, docs), docs)
  }, [detail, docs])
  const missingRows = useMemo(
    () => checklist.filter((row) => row.status === 'missing' || row.status === 'rejected'),
    [checklist],
  )
  const claimMissing = detail?.status === 'RECEIVED'
  const askPreview = useMemo(() => {
    const rows = []
    if (claimMissing) {
      rows.push({
        label: 'Finish signing up',
        hint: 'Open the email we sent and create their password.',
      })
    }
    if (includeMissingInAsk) rows.push(...missingRows)
    return composeAskMessage(rows, extraAsk, displayName)
  }, [claimMissing, includeMissingInAsk, missingRows, extraAsk, displayName])

  const filteredItems = useMemo(
    () => items.filter((item) => matchesQuery(item, debouncedSearch)),
    [items, debouncedSearch],
  )

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const result = await listAdminPreApplications({
        status: status || undefined,
        page: 0,
        limit: 100,
      })
      const list = Array.isArray(result) ? result : result?.content || result?.data || []
      // No status filter returns closed ones too; they are only shown when asked for.
      setItems(status ? list : list.filter((item) => item.status !== 'CLOSED'))
    } catch (err) {
      setItems([])
      setError(messageFromError(err, 'Could not load started applications.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status])

  // Deep link from the global search: /staff/pre-applications?open=<id>
  useEffect(() => {
    if (openParam && openParam !== selectedId) openDetail(openParam)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openParam])

  const openDetail = async (id) => {
    setSelectedId(id)
    setDetail(null)
    setMessage('')
    setError('')
    setExtraAsk('')
    setCloseReason('')
    setConfirmClose(false)
    setQueue([])
    setUploadProgress('')
    setIncludeMissingInAsk(true)
    setLinkedApplication(null)
    try {
      const next = await getAdminPreApplication(id)
      setDetail(next)
      const accountId = preAppAccountId(next)
      if (accountId) {
        // Read-only: has this person already submitted the full application?
        try {
          const loans = await listAdminLoans({ userId: accountId, page: 0, limit: 20, sortBy: 'createdAt', order: 'desc' })
          const match = matchPreAppToApplication(next, Array.isArray(loans) ? loans : loans?.content || [])
          setLinkedApplication(match)
        } catch {
          setLinkedApplication(null)
        }
      }
    } catch (err) {
      setError(messageFromError(err, 'Could not open this started application.'))
    }
  }

  const run = async (fn, okMessage) => {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await fn()
      await load()
      if (selectedId) await openDetail(selectedId)
      setMessage(okMessage)
    } catch (err) {
      setError(messageFromError(err, 'That action did not go through. Try again.'))
    } finally {
      setBusy(false)
    }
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

  if (!canViewAllLoans(user)) return <Navigate to="/staff/dashboard" replace />

  return (
    <div>
      <PageHeader
        title="Pre-apps"
        description="People who started but have not submitted a full application yet. See what they already told us, then ask only for what is still missing."
      />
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

      <div className="mb-4 flex flex-wrap items-end gap-3 max-sm:[&>label:first-child]:w-full">
        <Field label="Search">
          <input
            className={inputClass}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Name, phone, email, ID, or reference"
          />
        </Field>
        <Field label="Show">
          <select className={inputClass} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Everyone still in progress</option>
            <option value="RECEIVED">Waiting to finish signing up</option>
            <option value="CLAIMED">They have an account</option>
            <option value="CLOSED">Closed</option>
          </select>
        </Field>
        <SecondaryButton type="button" onClick={load} disabled={loading}>
          Refresh
        </SecondaryButton>
      </div>

      {loading ? (
        <LoadingScreen label="Loading started applications" />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.15fr]">
          <Card>
            {!filteredItems.length ? (
              <EmptyState
                title={items.length ? 'No matches' : 'No started applications'}
                body={
                  items.length
                    ? 'Try another name, phone, ID, or reference.'
                    : 'When someone fills in Apply for loan on the website, they appear here.'
                }
              />
            ) : (
              <ul className="divide-y divide-[#E4E9E6]">
                {filteredItems.map((item) => {
                  const id = item.id || item.preApplicationId
                  const active = id === selectedId
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        className={`flex w-full flex-col gap-1 px-2 py-3 text-left ${
                          active ? 'bg-[#E9F8EF]' : 'hover:bg-[#F7F9F8]'
                        }`}
                        onClick={() => openDetail(id)}
                      >
                        <span className="text-[14.5px] font-semibold text-[#073D2D]">
                          {nameFromObject(item) || item.email || 'Applicant'}
                        </span>
                        <span className="text-[13px] text-[#68736C]">
                          {STATUS_LABELS[item.status] || item.status || '—'}
                          {item.requestedAmount != null
                            ? ` · ${formatMoney(item.requestedAmount, item.currency || 'RWF')}`
                            : ''}
                          {item.productType ? ` · ${productLabel(item.productType)}` : ''}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>

          <Card>
            {!detail ? (
              <p className="text-[14.5px] leading-relaxed text-[#68736C]">
                Choose a person from the list to see what they already shared and ask for anything still
                missing.
              </p>
            ) : (
              <div className="space-y-5">
                <div>
                  <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#68736C]">
                    What they already told us
                  </p>
                  <p className="mt-1 text-[18px] font-semibold tracking-[-0.03em]">{displayName}</p>
                </div>
                {linkedApplication ? (
                  <div className="rounded-[14px] border border-[#CDEAD9] bg-[#E9F8EF] px-4 py-3 text-[13.5px] text-[#0F6B4F]">
                    <p className="font-semibold">
                      Application submitted:{' '}
                      <Link to={`/staff/applications/${linkedApplication.loan.id}`} className="underline">
                        open {loanReference(linkedApplication.loan)}
                      </Link>
                    </p>
                    <p className="mt-1">
                      {linkedApplication.how === 'link'
                        ? 'Documents and follow-up now happen on the application.'
                        : 'Matched on the same account, product and amount. Documents and follow-up now happen on the application.'}
                    </p>
                  </div>
                ) : null}
                <DefinitionList items={facts} />

                <div className="rounded-[14px] border border-[#E4E9E6] bg-[#FAFBFA] p-4">
                  <p className="text-[14.5px] font-semibold text-[#111814]">Document status</p>
                  <p className="mt-1 text-[13px] leading-relaxed text-[#68736C]">
                    Missing items are detected automatically from required types and files already
                    attached. Confirm before emailing them.
                  </p>
                  {claimMissing ? (
                    <p className="mt-3 rounded-[10px] border border-[#FFF4D6] bg-[#FFF8E8] px-3 py-2 text-[13px] text-[#7A5B00]">
                      They still need to finish signing up before a full document package can be attached.
                    </p>
                  ) : null}
                  <ul className="mt-3 space-y-2">
                    {checklist.map((row) => {
                      const tone = STATUS_COPY[row.status] || STATUS_COPY.missing
                      return (
                        <li
                          key={row.type}
                          className="flex flex-wrap items-start justify-between gap-2 rounded-[12px] border border-[#E4E9E6] bg-white px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="text-[13.5px] font-medium text-[#111814]">{row.label}</p>
                            {row.hint ? <p className="mt-0.5 text-[12px] text-[#68736C]">{row.hint}</p> : null}
                          </div>
                          <span className={`inline-flex rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${tone.className}`}>
                            {tone.label}
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                </div>

                {canDefer(user) && detail.status !== 'CLOSED' ? (
                  <div className="space-y-3 rounded-[14px] border border-[#E4E9E6] bg-[#FAFBFA] p-4">
                    <div>
                      <p className="text-[14.5px] font-semibold text-[#111814]">Ask for what is missing</p>
                      <p className="mt-1 text-[13px] leading-relaxed text-[#68736C]">
                        The email draft is pre-filled from automatically detected gaps. Add a note if
                        needed, then send.
                      </p>
                    </div>
                    <label className="flex items-start gap-2.5 text-[13.5px] text-[#3D4A44]">
                      <input
                        type="checkbox"
                        className="mt-1 size-4 rounded border-[#C5CDC8] text-[#0F6B4F] focus:ring-[#0F6B4F]"
                        checked={includeMissingInAsk}
                        onChange={(e) => setIncludeMissingInAsk(e.target.checked)}
                      />
                      <span>Include automatically detected missing documents in the email</span>
                    </label>
                    <Field label="Add a note (optional)">
                      <textarea
                        className={textareaClass}
                        rows={3}
                        value={extraAsk}
                        onChange={(e) => setExtraAsk(e.target.value)}
                        placeholder="Any extra detail they should send"
                        disabled={busy}
                      />
                    </Field>
                    {(claimMissing || (includeMissingInAsk && missingRows.length) || extraAsk.trim()) ? (
                      <div className="rounded-[12px] border border-[#E4E9E6] bg-white px-3 py-2.5">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#68736C]">
                          Email they will receive
                        </p>
                        <pre className="mt-1.5 whitespace-pre-wrap font-sans text-[12.5px] leading-relaxed text-[#3D4A44]">
                          {askPreview}
                        </pre>
                      </div>
                    ) : (
                      <p className="text-[13px] text-[#0F6B4F]">Nothing looks missing from the checklist.</p>
                    )}
                    {linkedApplication ? (
                      <p className="text-[13px] text-[#68736C]">
                        They already submitted the full application, so ask for anything missing from the
                        application instead.
                      </p>
                    ) : null}
                    <PrimaryButton
                      type="button"
                      disabled={
                        busy ||
                        Boolean(linkedApplication) ||
                        (!claimMissing && !(includeMissingInAsk && missingRows.length) && !extraAsk.trim())
                      }
                      onClick={() =>
                        run(async () => {
                          await followUpAdminPreApplication(detail.id || selectedId, {
                            message: askPreview,
                          })
                          setExtraAsk('')
                        }, 'We emailed them what is still missing.')
                      }
                    >
                      Send request
                    </PrimaryButton>
                  </div>
                ) : null}

                {canUploadStaffLoanDocument(user) ? (
                  <div className="rounded-[14px] border border-[#E4E9E6] bg-[#FAFBFA] p-4">
                    <p className="text-[14px] font-semibold text-[#111814]">Attach files they already sent you</p>
                    <p className="mt-1 text-[13px] text-[#68736C]">
                      Select multiple files, then upload them together once they have an account.
                    </p>
                    {detail.status === 'CLAIMED' && detail.draftId ? (
                      <div className="mt-3 space-y-3">
                        <Field label="Document type" hint={documentHint(docType)} required>
                          <select
                            className={inputClass}
                            value={docType}
                            onChange={(e) => setDocType(e.target.value)}
                            required
                          >
                            {DOCUMENT_TYPE_GROUPS.map((group) => (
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
                        <Field label="How did you receive this?" required>
                          <select
                            className={inputClass}
                            value={receivedVia}
                            onChange={(e) => setReceivedVia(e.target.value)}
                            required
                          >
                            {DOCUMENT_RECEIVED_VIA.map((value) => (
                              <option key={value} value={value}>
                                {DOCUMENT_RECEIVED_VIA_LABELS[value]}
                              </option>
                            ))}
                          </select>
                        </Field>
                        <Field label="Files" required>
                          <input
                            type="file"
                            multiple
                            accept=".pdf,.jpg,.jpeg,.png,.gif"
                            required={!queue.length}
                            onChange={(e) => {
                              addFiles(e.target.files)
                              e.target.value = ''
                            }}
                          />
                        </Field>
                        {queue.length ? (
                          <ul className="divide-y divide-[#E4E9E6] rounded-[12px] border border-[#E4E9E6] bg-white">
                            {queue.map((item) => (
                              <li key={item.id} className="flex items-center justify-between gap-3 px-3 py-2 text-[13px]">
                                <div className="min-w-0">
                                  <p className="truncate font-medium">{item.file.name}</p>
                                  <p className="text-[#68736C]">{documentLabel(item.documentType)}</p>
                                </div>
                                <button
                                  type="button"
                                  className="font-semibold text-[#B42318]"
                                  disabled={busy || Boolean(uploadProgress)}
                                  onClick={() => setQueue((current) => current.filter((row) => row.id !== item.id))}
                                >
                                  Remove
                                </button>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        {uploadProgress ? <p className="text-[13px] text-[#0F6B4F]">{uploadProgress}</p> : null}
                        <PrimaryButton
                          type="button"
                          disabled={busy || Boolean(uploadProgress) || !queue.length}
                          onClick={() =>
                            run(async () => {
                              setUploadProgress(`Uploading 0 of ${queue.length}…`)
                              let done = 0
                              for (const item of queue) {
                                await uploadAdminPreApplicationDocument(detail.id || selectedId, {
                                  documentType: item.documentType,
                                  receivedVia,
                                  file: item.file,
                                })
                                done += 1
                                setUploadProgress(`Uploading ${done} of ${queue.length}…`)
                              }
                              setQueue([])
                              setUploadProgress('')
                            }, 'Files added to their application.')
                          }
                        >
                          {queue.length
                            ? `Upload ${queue.length} file${queue.length === 1 ? '' : 's'}`
                            : 'Upload files'}
                        </PrimaryButton>
                      </div>
                    ) : (
                      <p className="mt-3 text-[13.5px] text-[#7A5B00]">
                        {detail.status === 'RECEIVED'
                          ? 'They still need to open the email and finish signing up before you can attach files here.'
                          : 'Files cannot be attached in this state.'}
                      </p>
                    )}
                  </div>
                ) : null}

                {canDefer(user) && detail.status !== 'CLOSED' ? (
                  <div className="space-y-3 rounded-[14px] border border-[#F0C7C3] p-4">
                    <p className="text-[14px] font-semibold text-[#B42318]">Close this pre-app</p>
                    <p className="text-[13px] text-[#68736C]">
                      For spam, duplicates or people who are not eligible. This cannot be undone. They are not emailed.
                    </p>
                    <Field label="Reason" required>
                      <textarea
                        className={textareaClass}
                        rows={2}
                        maxLength={4000}
                        value={closeReason}
                        onChange={(e) => setCloseReason(e.target.value)}
                        disabled={busy}
                      />
                    </Field>
                    <DestructiveButton disabled={busy || !closeReason.trim()} onClick={() => setConfirmClose(true)}>
                      Close pre-app
                    </DestructiveButton>
                  </div>
                ) : null}
                {confirmClose ? (
                  <ConfirmDialog
                    title="Close this pre-app?"
                    confirmLabel="Yes, close it"
                    onCancel={() => setConfirmClose(false)}
                    onConfirm={() => {
                      setConfirmClose(false)
                      run(() => closeAdminPreApplication(detail.id || selectedId, closeReason), 'Pre-app closed.')
                    }}
                  >
                    {claimMissing
                      ? 'Their emailed link will stop working.'
                      : 'They already have an account, so an application they started stays open.'}
                  </ConfirmDialog>
                ) : null}

                {detail.draftId ? (
                  <p className="text-[13px] text-[#68736C]">
                    Once they submit the full form, the file moves to{' '}
                    <Link to="/staff/applications" className="font-semibold text-[#0F6B4F]">
                      Applications
                    </Link>
                    .
                  </p>
                ) : null}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  )
}
