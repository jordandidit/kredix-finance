import { enumLabel } from '../../utils/displayLabels'
import { documentLabel } from '../../utils/documentLabels'
import { useEffect, useMemo, useState } from 'react'
import { messageFromError } from '../../api/errors'
import {
  listLoanDocuments,
  listLoanInformationRequests,
  respondToInformationRequest,
} from '../../services/lendingService'
import { formatDateTime } from '../../utils/money'
import { Alert, Card, Field, PrimaryButton, inputClass, textareaClass } from './ui'

function asList(value) {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.content)) return value.content
  if (Array.isArray(value?.items)) return value.items
  if (Array.isArray(value?.requests)) return value.requests
  return []
}

function isOpenRequest(item) {
  const status = String(item?.status || item?.state || '').toUpperCase()
  return !status || ['OPEN', 'PENDING', 'AWAITING_RESPONSE', 'RETURNED'].includes(status)
}

export default function BorrowerInformationRequests({ loanId, loanStatus }) {
  const [requests, setRequests] = useState([])
  const [documents, setDocuments] = useState([])
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busyId, setBusyId] = useState('')
  const [responses, setResponses] = useState({})

  const load = async () => {
    const [reqResult, docsResult] = await Promise.allSettled([
      listLoanInformationRequests(loanId),
      listLoanDocuments(loanId),
    ])
    if (reqResult.status === 'fulfilled') setRequests(asList(reqResult.value))
    else throw reqResult.reason
    if (docsResult.status === 'fulfilled') {
      setDocuments(Array.isArray(docsResult.value) ? docsResult.value : asList(docsResult.value))
    }
  }

  useEffect(() => {
    let cancelled = false
    setError('')
    load().catch((err) => {
      if (!cancelled) setError(messageFromError(err, 'Could not load information requests.'))
    })
    return () => {
      cancelled = true
    }
  }, [loanId])

  const openRequests = useMemo(() => requests.filter(isOpenRequest), [requests])
  const show =
    loanStatus === 'AWAITING_BORROWER_INFORMATION' || openRequests.length > 0 || requests.length > 0

  if (!show && !error) return null

  const submit = async (requestId) => {
    const draft = responses[requestId] || {}
    setBusyId(requestId)
    setError('')
    setMessage('')
    try {
      await respondToInformationRequest(loanId, requestId, {
        message: String(draft.message || '').trim() || undefined,
        documentIds: Array.isArray(draft.documentIds) ? draft.documentIds : [],
      })
      setMessage('Response submitted. Kredix will review what you sent.')
      await load()
    } catch (err) {
      setError(messageFromError(err, 'Could not submit your response.'))
    } finally {
      setBusyId('')
    }
  }

  return (
    <Card>
      <h2 className="text-[16px] font-semibold">Information requested</h2>
      <p className="mt-1 text-[13.5px] text-[#68736C]">
        Upload any required files on this page first, then submit your response with those documents
        selected.
      </p>
      {error ? (
        <div className="mt-3">
          <Alert>{error}</Alert>
        </div>
      ) : null}
      {message ? (
        <div className="mt-3">
          <Alert tone="success">{message}</Alert>
        </div>
      ) : null}

      {requests.length === 0 ? (
        <p className="mt-4 text-[14.5px] text-[#68736C]">No open information requests.</p>
      ) : (
        <ul className="mt-4 space-y-4">
          {requests.map((item) => {
            const id = item.id || item.requestId
            const draft = responses[id] || { message: '', documentIds: [] }
            const open = isOpenRequest(item)
            const events = Array.isArray(item.events) ? item.events : []
            return (
              <li key={id || item.createdAt} className="rounded-[14px] border border-[#E4E9E6] p-4">
                <p className="text-[14.5px] font-semibold">
                  {item.explanation || item.notes || item.message || 'Additional information needed'}
                </p>
                <p className="mt-1 text-[12.5px] text-[#9AA59E]">
                  {enumLabel(item.status || 'OPEN')}
                  {item.createdAt ? ` · ${formatDateTime(item.createdAt)}` : ''}
                  {item.actorKind === 'STAFF' ? ' · Recorded by your loan officer' : ''}
                </p>
                {Array.isArray(item.items) && item.items.length ? (
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-[13.5px] text-[#3D4A44]">
                    {item.items.map((row, index) => (
                      <li key={row.id || index}>
                        {enumLabel(row.type)}
                        {row.documentType ? ` · ${documentLabel(row.documentType)}` : ''}
                        {row.description ? ` — ${row.description}` : ''}
                      </li>
                    ))}
                  </ul>
                ) : null}
                {events.length ? (
                  <p className="mt-2 text-[12.5px] text-[#68736C]">
                    Latest: {enumLabel(events.at(-1)?.type || events.at(-1)?.status)}
                    {events[events.length - 1]?.type === 'RESPONDED' &&
                    events[events.length - 1]?.actorKind === 'STAFF'
                      ? ' — Your loan officer submitted this for you.'
                      : events[events.length - 1]?.actorKind === 'STAFF'
                        ? ' (submitted by your loan officer)'
                        : ''}
                  </p>
                ) : null}

                {open && id ? (
                  <div className="mt-3 grid gap-3">
                    <Field label="Message (optional)">
                      <textarea
                        className={textareaClass}
                        rows={3}
                        value={draft.message}
                        onChange={(event) =>
                          setResponses((current) => ({
                            ...current,
                            [id]: { ...draft, message: event.target.value },
                          }))
                        }
                      />
                    </Field>
                    <Field label="Documents to include">
                      <select
                        className={inputClass}
                        multiple
                        value={draft.documentIds}
                        onChange={(event) => {
                          const selected = [...event.target.selectedOptions].map((opt) => opt.value)
                          setResponses((current) => ({
                            ...current,
                            [id]: { ...draft, documentIds: selected },
                          }))
                        }}
                      >
                        {documents.map((doc) => (
                          <option key={doc.id} value={doc.id}>
                            {doc.documentType} · {doc.originalFileName || doc.id}
                          </option>
                        ))}
                      </select>
                      <p className="mt-1 text-[12px] text-[#9AA59E]">
                        Hold Ctrl/Cmd to select multiple. Upload new files above first if needed.
                      </p>
                    </Field>
                    <PrimaryButton
                      type="button"
                      disabled={Boolean(busyId) || (!draft.message?.trim() && !draft.documentIds?.length)}
                      onClick={() => submit(id)}
                    >
                      {busyId === id ? 'Submitting…' : 'Submit response'}
                    </PrimaryButton>
                  </div>
                ) : null}
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
