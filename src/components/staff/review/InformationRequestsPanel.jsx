import { useMemo, useState } from 'react'
import { DOCUMENT_TYPE_LABELS } from '../../../constants/lending'
import { documentTypeOptionGroups } from '../../../utils/documentLabels'
import { formatDateTime } from '../../../utils/money'
import {
  Alert,
  Card,
  DestructiveButton,
  Field,
  PrimaryButton,
  SecondaryButton,
  inputClass,
  textareaClass,
} from '../../portal/ui'
import ConfirmDialog from '../../portal/ConfirmDialog'
import { ActionFeedback } from './ActionFeedback'

function asList(value) {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.content)) return value.content
  if (Array.isArray(value?.items)) return value.items
  if (Array.isArray(value?.requests)) return value.requests
  return []
}

const ITEM_TYPES = [
  { value: 'DOCUMENT', label: 'A document' },
  { value: 'INFORMATION', label: 'Information or an answer' },
]

const ITEM_TYPE_LABELS = { DOCUMENT: 'Document', INFORMATION: 'Information' }

const REQUEST_STATUS_LABELS = {
  OPEN: 'Waiting for the borrower',
  PENDING: 'Waiting for the borrower',
  AWAITING_RESPONSE: 'Waiting for the borrower',
  RESPONDED: 'Borrower replied',
  RETURNED: 'Sent back for more',
  RESOLVED: 'Done',
  CANCELLED: 'Cancelled',
}

const DOCUMENT_TYPE_GROUPS = documentTypeOptionGroups()

export default function InformationRequestsPanel({
  requests,
  documents = [],
  canDefer = false,
  canStaffRespond = false,
  busy,
  onCreate,
  onStaffRespond,
  onReturn,
  onResolve,
  onCancel,
  onReload,
}) {
  const rows = asList(requests)
  const [explanation, setExplanation] = useState('')
  const [itemType, setItemType] = useState('DOCUMENT')
  const [documentType, setDocumentType] = useState('PROOF_OF_INCOME')
  const [itemDescription, setItemDescription] = useState('')
  const [actionDrafts, setActionDrafts] = useState({})
  const [cancelling, setCancelling] = useState(null)

  const openRows = useMemo(
    () =>
      rows.filter((row) => {
        const status = String(row.status || '').toUpperCase()
        return !status || ['OPEN', 'PENDING', 'AWAITING_RESPONSE', 'RETURNED', 'RESPONDED'].includes(status)
      }),
    [rows],
  )

  const create = async (event) => {
    event.preventDefault()
    if (!onCreate) return
    const items = []
    if (itemDescription.trim() || itemType === 'DOCUMENT') {
      items.push({
        type: itemType,
        documentType: itemType === 'DOCUMENT' ? documentType : undefined,
        description: itemDescription.trim() || undefined,
      })
    }
    await onCreate({
      explanation: explanation.trim(),
      items,
    })
    setExplanation('')
    setItemDescription('')
  }

  return (
    <div className="space-y-4">
      {cancelling ? (
        <ConfirmDialog
          title="Cancel this information request?"
          confirmLabel="Yes, cancel request"
          onCancel={() => setCancelling(null)}
          onConfirm={() => {
            onCancel?.(cancelling.id, { reason: cancelling.reason })
            setCancelling(null)
          }}
        >
          <p>The request will close and the loan will go back to review. This cannot be undone.</p>
          <p className="mt-2 break-words">Reason: {cancelling.reason}</p>
        </ConfirmDialog>
      ) : null}
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold">Information requests</h2>
            <p className="mt-1 text-[13px] text-[#68736C]">
              Ask the borrower for documents or details. When they reply, check it, then mark the request
              as done or send it back with a note.
            </p>
          </div>
          {onReload ? (
            <SecondaryButton type="button" onClick={onReload} disabled={Boolean(busy)}>
              Refresh
            </SecondaryButton>
          ) : null}
        </div>

        {rows.length === 0 ? (
          <p className="mt-4 text-[14.5px] text-[#68736C]">No information requests yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-[#E4E9E6]">
            {rows.map((item) => {
              const id = item.id || item.requestId
              const draft = actionDrafts[id] || {
                notes: '',
                message: '',
                receivedVia: 'IN_PERSON',
                documentIds: [],
                reason: '',
              }
              const status = String(item.status || 'OPEN').toUpperCase()
              const canAct = ['OPEN', 'PENDING', 'AWAITING_RESPONSE', 'RETURNED', 'RESPONDED'].includes(
                status,
              )
              return (
                <li key={id || item.createdAt} className="py-4">
                  <p className="text-[14.5px] font-medium">
                    {item.explanation || item.notes || 'Information request'}{' '}
                    <span className="text-[12.5px] font-semibold text-[#68736C]">
                      {REQUEST_STATUS_LABELS[status] || status.charAt(0) + status.slice(1).toLowerCase().replace(/_/g, ' ')}
                    </span>
                  </p>
                  <p className="mt-1 text-[12.5px] text-[#9AA59E]">
                    {item.createdAt ? formatDateTime(item.createdAt) : ''}
                    {item.roundStartedAt ? ` · Latest round ${formatDateTime(item.roundStartedAt)}` : ''}
                  </p>
                  {Array.isArray(item.items) && item.items.length ? (
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px] text-[#3D4A44]">
                      {item.items.map((row, index) => (
                        <li key={row.id || index}>
                          {ITEM_TYPE_LABELS[row.type] || row.type}
                          {row.documentType ? ` · ${DOCUMENT_TYPE_LABELS[row.documentType] || row.documentType}` : ''}
                          {row.description ? ` — ${row.description}` : ''}
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  {canAct && id ? (
                    <div className="mt-3 grid gap-3 rounded-[12px] border border-[#E4E9E6] bg-[#FAFBFA] p-3">
                      {canStaffRespond ? (
                        <>
                          <Field label="What the borrower gave you (if they replied to you directly)">
                            <textarea
                              className={textareaClass}
                              rows={2}
                              value={draft.message}
                              onChange={(event) =>
                                setActionDrafts((current) => ({
                                  ...current,
                                  [id]: { ...draft, message: event.target.value },
                                }))
                              }
                            />
                          </Field>
                          <Field label="How you received it">
                            <select
                              className={inputClass}
                              value={draft.receivedVia}
                              onChange={(event) =>
                                setActionDrafts((current) => ({
                                  ...current,
                                  [id]: { ...draft, receivedVia: event.target.value },
                                }))
                              }
                            >
                              <option value="IN_PERSON">In person</option>
                              <option value="WHATSAPP">WhatsApp</option>
                              <option value="EMAIL">Email</option>
                              <option value="PHONE">Phone</option>
                              <option value="OTHER">Other</option>
                            </select>
                          </Field>
                          <Field label="Documents they sent (select all that apply)">
                            <select
                              className={inputClass}
                              multiple
                              value={draft.documentIds}
                              onChange={(event) => {
                                const selected = [...event.target.selectedOptions].map((opt) => opt.value)
                                setActionDrafts((current) => ({
                                  ...current,
                                  [id]: { ...draft, documentIds: selected },
                                }))
                              }}
                            >
                              {documents.map((doc) => (
                                <option key={doc.id} value={doc.id}>
                                  {DOCUMENT_TYPE_LABELS[doc.documentType] || doc.documentType} ·{' '}
                                  {doc.originalFileName || doc.id}
                                </option>
                              ))}
                            </select>
                          </Field>
                          <PrimaryButton
                            type="button"
                            disabled={Boolean(busy)}
                            onClick={() =>
                              onStaffRespond?.(id, {
                                receivedVia: draft.receivedVia,
                                message: draft.message.trim() || undefined,
                                documentIds: draft.documentIds,
                              })
                            }
                          >
                            {busy === `info-staff-${id}` ? 'Saving…' : 'Record their reply'}
                          </PrimaryButton>
                          <ActionFeedback action={`info-staff-${id}`} />
                        </>
                      ) : null}

                      {canDefer ? (
                        <>
                          <Field label="Note">
                            <textarea
                              className={textareaClass}
                              rows={2}
                              value={draft.notes}
                              onChange={(event) =>
                                setActionDrafts((current) => ({
                                  ...current,
                                  [id]: { ...draft, notes: event.target.value },
                                }))
                              }
                            />
                          </Field>
                          <div className="flex flex-wrap gap-2">
                            <SecondaryButton
                              type="button"
                              disabled={Boolean(busy) || !draft.notes.trim()}
                              onClick={() => onReturn?.(id, { notes: draft.notes.trim() })}
                            >
                              {busy === `info-return-${id}` ? '…' : 'Send back for more'}
                            </SecondaryButton>
                            <SecondaryButton
                              type="button"
                              disabled={Boolean(busy)}
                              onClick={() => onResolve?.(id, { notes: draft.notes.trim() || undefined })}
                            >
                              {busy === `info-resolve-${id}` ? '…' : 'Mark as done'}
                            </SecondaryButton>
                            <DestructiveButton
                              disabled={Boolean(busy) || !draft.notes.trim()}
                              onClick={() => setCancelling({ id, reason: draft.notes.trim() })}
                            >
                              {busy === `info-cancel-${id}` ? '…' : 'Cancel request'}
                            </DestructiveButton>
                          </div>
                          <ActionFeedback action={`info-return-${id}`} />
                          <p className="text-[12.5px] text-[#68736C]">Add a note to send the request back or cancel it.</p>
                          <ActionFeedback action={`info-resolve-${id}`} />
                        </>
                      ) : null}
                    </div>
                  ) : null}
                  <ActionFeedback action={`info-cancel-${id}`} />
                </li>
              )
            })}
          </ul>
        )}

        {openRows.length > 0 ? (
          <div className="mt-3">
            <Alert tone="warning">
              There {openRows.length === 1 ? 'is' : 'are'} {openRows.length} open information request
              {openRows.length === 1 ? '' : 's'}.
            </Alert>
          </div>
        ) : null}
      </Card>

      {canDefer && onCreate ? (
        <Card>
          <h2 className="text-[16px] font-semibold">Ask the borrower for something</h2>
          <form className="mt-4 grid gap-3 md:grid-cols-2" onSubmit={create}>
            <div className="md:col-span-2">
              <Field label="Message to the borrower" required>
                <textarea
                  className={textareaClass}
                  rows={3}
                  value={explanation}
                  onChange={(event) => setExplanation(event.target.value)}
                  required
                />
              </Field>
            </div>
            <Field label="What you need" required>
              <select className={inputClass} value={itemType} onChange={(event) => setItemType(event.target.value)} required>
                {ITEM_TYPES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
            {itemType === 'DOCUMENT' ? (
              <Field label="Document type" required>
                <select
                  className={inputClass}
                  value={documentType}
                  onChange={(event) => setDocumentType(event.target.value)}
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
            ) : (
              <div />
            )}
            <div className="md:col-span-2">
              <Field label="Details (optional)">
                <input
                  className={inputClass}
                  value={itemDescription}
                  onChange={(event) => setItemDescription(event.target.value)}
                  placeholder="For example: statements for June to November"
                />
              </Field>
            </div>
            <div className="md:col-span-2">
              <PrimaryButton type="submit" disabled={Boolean(busy) || !explanation.trim()}>
                {busy === 'info-create' ? 'Saving…' : 'Ask the borrower'}
              </PrimaryButton>
              <ActionFeedback action="info-create" />
            </div>
          </form>
        </Card>
      ) : null}
    </div>
  )
}
