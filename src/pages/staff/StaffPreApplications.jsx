import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { messageFromError } from '../../api/errors'
import { useAuth } from '../../auth/AuthContext'
import { canDefer, canUploadStaffLoanDocument, canViewAllLoans } from '../../auth/roles'
import {
  DOCUMENT_RECEIVED_VIA,
  DOCUMENT_RECEIVED_VIA_LABELS,
  DOCUMENT_TYPE_LABELS,
} from '../../constants/lending'
import {
  followUpAdminPreApplication,
  getAdminPreApplication,
  listAdminPreApplications,
  uploadAdminPreApplicationDocument,
} from '../../services/preApplicationService'
import { nameFromObject } from '../../utils/borrower'
import { productLabel } from '../../utils/displayLabels'
import { formatDateTime, formatMoney } from '../../utils/money'
import {
  Alert,
  Card,
  DefinitionList,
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
}

const MISSING_ITEMS = [
  {
    id: 'claim',
    label: 'Finish signing up',
    hint: 'Open the email we sent and create their password.',
  },
  {
    id: 'id',
    label: 'National ID or passport',
    hint: 'A clear photo or scan of their ID.',
  },
  {
    id: 'address',
    label: 'Home address',
    hint: 'Where they live, and how long they have been there.',
  },
  {
    id: 'employment',
    label: 'Proof of work or business',
    hint: 'Employment letter, contract, or business registration.',
  },
  {
    id: 'income',
    label: 'Proof of income',
    hint: 'Payslips or recent bank statements.',
  },
  {
    id: 'other',
    label: 'Something else',
    hint: 'Write it in the message below.',
  },
]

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
    { label: 'Product', value: product ? productLabel(product) : null },
    { label: 'Amount they asked for', value: amount != null ? formatMoney(amount, currency) : null },
    { label: 'How long they want it', value: tenure != null ? `${tenure} months` : null },
    { label: 'What the money is for', value: pick(detail, 'purpose', 'purposeDetail', 'loanUse') },
    { label: 'Work situation', value: pick(detail, 'employmentStatus', 'employment.status') },
    { label: 'Monthly income they stated', value: income != null ? formatMoney(income, currency) : null },
    { label: 'Country', value: pick(detail, 'countryCode', 'country') },
    { label: 'Received', value: pick(detail, 'createdAt', 'submittedAt') ? formatDateTime(pick(detail, 'createdAt', 'submittedAt')) : null },
    { label: 'Status', value: STATUS_LABELS[detail.status] || detail.status },
  ].filter((row) => row.value != null && row.value !== '')
}

function composeAskMessage(checked, extra, name) {
  const greeting = name && name !== 'Applicant' ? `Hello ${name.split(' ')[0]},` : 'Hello,'
  const lines = MISSING_ITEMS.filter((item) => checked.has(item.id) && item.id !== 'other').map(
    (item) => `• ${item.label} — ${item.hint}`,
  )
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

export default function StaffPreApplications() {
  const { user } = useAuth()
  const [items, setItems] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [detail, setDetail] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [status, setStatus] = useState('')
  const [docType, setDocType] = useState('NATIONAL_ID_OR_PASSPORT')
  const [receivedVia, setReceivedVia] = useState('IN_PERSON')
  const [file, setFile] = useState(null)
  const [checked, setChecked] = useState(() => new Set())
  const [extraAsk, setExtraAsk] = useState('')

  const facts = useMemo(() => preAppFacts(detail), [detail])
  const displayName = detail ? nameFromObject(detail) || detail.email || 'Applicant' : ''
  const askPreview = useMemo(
    () => composeAskMessage(checked, extraAsk, displayName),
    [checked, extraAsk, displayName],
  )

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const result = await listAdminPreApplications({
        status: status || undefined,
        page: 0,
        limit: 50,
      })
      const list = Array.isArray(result) ? result : result?.content || result?.data || []
      setItems(list)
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

  const openDetail = async (id) => {
    setSelectedId(id)
    setDetail(null)
    setMessage('')
    setError('')
    setChecked(new Set())
    setExtraAsk('')
    try {
      const next = await getAdminPreApplication(id)
      setDetail(next)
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
      setMessage(okMessage)
      await load()
      if (selectedId) await openDetail(selectedId)
    } catch (err) {
      setError(messageFromError(err, 'That action did not go through. Try again.'))
    } finally {
      setBusy(false)
    }
  }

  const toggleItem = (id) => {
    setChecked((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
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

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Field label="Show">
          <select className={inputClass} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Everyone still in progress</option>
            <option value="RECEIVED">Waiting to finish signing up</option>
            <option value="CLAIMED">They have an account</option>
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
            {!items.length ? (
              <EmptyState
                title="No started applications"
                description="When someone fills in Get started on the website, they appear here."
              />
            ) : (
              <ul className="divide-y divide-[#E4E9E6]">
                {items.map((item) => {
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
                Choose a person on the left to see what they already shared and ask for anything still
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
                <DefinitionList items={facts} />

                {canDefer(user) ? (
                  <div className="space-y-3 rounded-[14px] border border-[#E4E9E6] bg-[#FAFBFA] p-4">
                    <div>
                      <p className="text-[14.5px] font-semibold text-[#111814]">Ask for what is missing</p>
                      <p className="mt-1 text-[13px] leading-relaxed text-[#68736C]">
                        Tick what you still need. We email them in plain language — they have not
                        finished a full application yet, so this is a request for missing details, not
                        a formal information request on a submitted file.
                      </p>
                    </div>
                    <ul className="space-y-2">
                      {MISSING_ITEMS.map((item) => (
                        <li key={item.id}>
                          <label className="flex items-start gap-2.5 text-[13.5px] text-[#3D4A44]">
                            <input
                              type="checkbox"
                              className="mt-1 size-4 rounded border-[#C5CDC8] text-[#0F6B4F] focus:ring-[#0F6B4F]"
                              checked={checked.has(item.id)}
                              onChange={() => toggleItem(item.id)}
                            />
                            <span>
                              <span className="font-medium text-[#111814]">{item.label}</span>
                              <span className="mt-0.5 block text-[12.5px] text-[#68736C]">{item.hint}</span>
                            </span>
                          </label>
                        </li>
                      ))}
                    </ul>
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
                    {checked.size ? (
                      <div className="rounded-[12px] border border-[#E4E9E6] bg-white px-3 py-2.5">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#68736C]">
                          Email they will receive
                        </p>
                        <pre className="mt-1.5 whitespace-pre-wrap font-sans text-[12.5px] leading-relaxed text-[#3D4A44]">
                          {askPreview}
                        </pre>
                      </div>
                    ) : null}
                    <PrimaryButton
                      type="button"
                      disabled={busy || (!checked.size && !extraAsk.trim())}
                      onClick={() =>
                        run(async () => {
                          await followUpAdminPreApplication(detail.id || selectedId, {
                            message: askPreview,
                          })
                          setChecked(new Set())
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
                    <p className="text-[14px] font-semibold text-[#111814]">Attach a file they already sent you</p>
                    <p className="mt-1 text-[13px] text-[#68736C]">
                      Use this when they emailed or WhatsApp’d a document and they already have an
                      account.
                    </p>
                    {detail.status === 'CLAIMED' && detail.draftId ? (
                      <div className="mt-3 space-y-3">
                        <Field label="Document type">
                          <select
                            className={inputClass}
                            value={docType}
                            onChange={(e) => setDocType(e.target.value)}
                          >
                            {Object.entries(DOCUMENT_TYPE_LABELS).map(([value, label]) => (
                              <option key={value} value={value}>
                                {label}
                              </option>
                            ))}
                          </select>
                        </Field>
                        <Field label="How did you receive this?">
                          <select
                            className={inputClass}
                            value={receivedVia}
                            onChange={(e) => setReceivedVia(e.target.value)}
                          >
                            {DOCUMENT_RECEIVED_VIA.map((value) => (
                              <option key={value} value={value}>
                                {DOCUMENT_RECEIVED_VIA_LABELS[value]}
                              </option>
                            ))}
                          </select>
                        </Field>
                        <Field label="File">
                          <input
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png,.gif"
                            onChange={(e) => setFile(e.target.files?.[0] || null)}
                          />
                        </Field>
                        <PrimaryButton
                          type="button"
                          disabled={busy || !file}
                          onClick={() =>
                            run(async () => {
                              await uploadAdminPreApplicationDocument(detail.id || selectedId, {
                                documentType: docType,
                                receivedVia,
                                file,
                              })
                              setFile(null)
                            }, 'File added to their application.')
                          }
                        >
                          Save file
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
