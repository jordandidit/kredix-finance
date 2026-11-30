import { useState } from 'react'
import { Alert, Card, DefinitionList, Field, PrimaryButton, inputClass, textareaClass } from '../../portal/ui'
import { humanizeIdentifier } from '../../../api/errors'
import { DOCUMENT_TYPE_LABELS } from '../../../constants/lending'
import { lendingBlockerLabel } from '../../../utils/lendingBlockers'
import { formatDateTime } from '../../../utils/money'
import { ActionFeedback } from './ActionFeedback'
import { valueOrMissing } from './display'

function asList(value) {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.content)) return value.content
  if (Array.isArray(value?.items)) return value.items
  if (Array.isArray(value?.conditions)) return value.conditions
  return []
}

/** Condition types from Phase 2 guide ApprovalConditionType. */
export const CONDITION_TYPE_OPTIONS = [
  { value: 'COLLATERAL_PERFECTION', label: 'Collateral perfection' },
  { value: 'MORTGAGE_REGISTRATION', label: 'Mortgage registration' },
  { value: 'CHATTEL_REGISTRATION', label: 'Chattel registration' },
  { value: 'GUARANTEE_EXECUTION', label: 'Guarantee execution' },
  { value: 'INSURANCE', label: 'Insurance' },
  { value: 'INSURANCE_ASSIGNMENT', label: 'Insurance assignment' },
  { value: 'ORIGINAL_SECURITY_DOCUMENTS', label: 'Original security documents' },
  { value: 'STANDING_ORDER', label: 'Standing order' },
  { value: 'ADDITIONAL_DOCUMENTATION', label: 'Additional documentation' },
  { value: 'OTHER', label: 'Other' },
]

export const CONDITION_REQUIRED_BEFORE_OPTIONS = [
  { value: 'BEFORE_DISBURSEMENT', label: 'Before disbursement' },
  { value: 'POST_DISBURSEMENT', label: 'Post disbursement' },
]

/** Status values for PATCH; PENDING confirmed in Swagger — SATISFIED/WAIVED inferred from evidence/waiver fields. */
export const CONDITION_STATUS_OPTIONS = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'SATISFIED', label: 'Satisfied' },
  { value: 'WAIVED', label: 'Waived' },
]

function ConditionUpdateForm({ condition, documents, busy, onUpdate, canWaive = true }) {
  const [status, setStatus] = useState(condition.status || 'PENDING')
  const [evidenceReference, setEvidenceReference] = useState(condition.evidenceReference || '')
  const [evidenceNotes, setEvidenceNotes] = useState(condition.evidenceNotes || '')
  const [evidenceDocumentId, setEvidenceDocumentId] = useState(condition.evidenceDocumentId || '')
  const [waiverReason, setWaiverReason] = useState(condition.waiverReason || '')
  const [open, setOpen] = useState(false)

  const statusOptions = canWaive
    ? CONDITION_STATUS_OPTIONS
    : CONDITION_STATUS_OPTIONS.filter((option) => option.value !== 'WAIVED')

  const submit = async (event) => {
    event.preventDefault()
    const payload = {
      status,
      evidenceReference: evidenceReference.trim() || undefined,
      evidenceNotes: evidenceNotes.trim() || undefined,
      evidenceDocumentId: evidenceDocumentId.trim() || undefined,
      waiverReason: waiverReason.trim() || undefined,
    }
    await onUpdate(condition.id, payload)
  }

  if (!condition?.id) return null

  return (
    <div className="mt-3">
      <button
        type="button"
        className="text-[13px] font-semibold text-[#0F6B4F]"
        onClick={() => setOpen((value) => !value)}
      >
        {open ? 'Hide update' : 'Update status / evidence'}
      </button>
      {open ? (
        <form className="mt-3 grid gap-3 rounded-[12px] border border-[#E4E9E6] bg-[#FAFBFA] p-3 md:grid-cols-2" onSubmit={submit}>
          <Field label="Status" required>
            <select className={inputClass} value={status} onChange={(event) => setStatus(event.target.value)} required>
              {statusOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Evidence document">
            <select
              className={inputClass}
              value={evidenceDocumentId}
              onChange={(event) => setEvidenceDocumentId(event.target.value)}
            >
              <option value="">None</option>
              {(documents || []).map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {DOCUMENT_TYPE_LABELS[doc.documentType] || doc.documentType} · {doc.originalFileName || doc.id}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Evidence reference">
            <input
              className={inputClass}
              value={evidenceReference}
              onChange={(event) => setEvidenceReference(event.target.value)}
              placeholder="External ref / ticket"
            />
          </Field>
          <Field label="Waiver reason" required={status === 'WAIVED'}>
            <input
              className={inputClass}
              value={waiverReason}
              onChange={(event) => setWaiverReason(event.target.value)}
              placeholder="Required when status is Waived"
              required={status === 'WAIVED'}
            />
          </Field>
          <div className="md:col-span-2">
            <Field label="Evidence notes">
              <textarea
                className={textareaClass}
                rows={2}
                value={evidenceNotes}
                onChange={(event) => setEvidenceNotes(event.target.value)}
              />
            </Field>
          </div>
          <div className="md:col-span-2">
            <PrimaryButton type="submit" disabled={Boolean(busy) || (status === 'WAIVED' && !waiverReason.trim())}>
              {busy === `condition-${condition.id}` || busy === 'condition-update'
                ? 'Saving…'
                : 'Save condition update'}
            </PrimaryButton>
            <ActionFeedback action={`condition-${condition.id}`} />
            <ActionFeedback action="condition-update" />
          </div>
        </form>
      ) : null}
    </div>
  )
}

export function ConditionsPanel({
  conditions,
  documents = [],
  canCreate = false,
  canUpdate = false,
  canWaive = false,
  canConfirmGuarantee = false,
  busy,
  onCreate,
  onUpdate,
  onConfirmGuarantee,
}) {
  const rows = asList(conditions)
  const [type, setType] = useState('COLLATERAL_PERFECTION')
  const [description, setDescription] = useState('')
  const [mandatory, setMandatory] = useState(true)
  const [requiredBefore, setRequiredBefore] = useState('BEFORE_DISBURSEMENT')

  const submit = async (event) => {
    event.preventDefault()
    if (!onCreate) return
    await onCreate({
      type,
      description: description.trim(),
      mandatory: Boolean(mandatory),
      requiredBefore,
    })
    setDescription('')
  }

  return (
    <div className="space-y-4">
      <Card>
        <h2 className="text-[16px] font-semibold">Conditions</h2>
        <p className="mt-1 text-[13px] text-[#68736C]">
          Conditions that must be satisfied before approval or disbursement.
        </p>
        {rows.length === 0 ? (
          <p className="mt-3 text-[14.5px] text-[#68736C]">No conditions returned.</p>
        ) : (
          <ul className="mt-4 divide-y divide-[#E4E9E6]">
            {rows.map((item, index) => (
              <li key={item.id || index} className="py-3 text-[14px]">
                <p className="font-medium">
                  {item.title || item.name || item.type || `Condition ${index + 1}`}
                  {item.status ? (
                    <span className="ml-2 text-[12.5px] font-semibold text-[#68736C]">{item.status}</span>
                  ) : null}
                  {item.mandatory === true ? (
                    <span className="ml-2 text-[12px] font-semibold text-[#7A5B00]">Mandatory</span>
                  ) : null}
                </p>
                <p className="mt-1 text-[13px] text-[#68736C]">
                  {valueOrMissing(item.description || item.notes || item.detail)}
                </p>
                <p className="mt-1 text-[12px] text-[#9AA59E]">
                  {item.requiredBefore ? `Required ${item.requiredBefore}` : ''}
                  {item.evidenceReference ? ` · Evidence ${item.evidenceReference}` : ''}
                  {item.dueDate ? ` · Due ${formatDateTime(item.dueDate)}` : ''}
                  {item.updatedAt
                    ? ` · Updated ${formatDateTime(item.updatedAt)}`
                    : item.createdAt
                      ? ` · Created ${formatDateTime(item.createdAt)}`
                      : ''}
                </p>
                {canUpdate && item.id ? (
                  <ConditionUpdateForm
                    condition={item}
                    documents={documents}
                    busy={busy}
                    onUpdate={onUpdate}
                    canWaive={canWaive}
                  />
                ) : null}
                {canConfirmGuarantee &&
                item.id &&
                String(item.type || '').toUpperCase() === 'GUARANTEE_EXECUTION' &&
                onConfirmGuarantee ? (
                  <div className="mt-2">
                    <PrimaryButton
                      type="button"
                      disabled={Boolean(busy)}
                      onClick={() => onConfirmGuarantee(item.id, {})}
                    >
                      {busy === `guarantee-${item.id}` ? 'Confirming…' : 'Confirm guarantee execution'}
                    </PrimaryButton>
                    <ActionFeedback action={`guarantee-${item.id}`} />
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {canCreate ? (
        <Card>
          <h2 className="text-[16px] font-semibold">Add condition</h2>
          <form className="mt-4 grid gap-3 md:grid-cols-2" onSubmit={submit}>
            <Field label="Type" required>
              <select className={inputClass} value={type} onChange={(event) => setType(event.target.value)} required>
                {CONDITION_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Required before" required>
              <select
                className={inputClass}
                value={requiredBefore}
                onChange={(event) => setRequiredBefore(event.target.value)}
                required
              >
                {CONDITION_REQUIRED_BEFORE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
            <div className="md:col-span-2">
              <Field label="Description" required>
                <textarea
                  className={textareaClass}
                  rows={3}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  required
                />
              </Field>
            </div>
            <label className="flex items-center gap-2 text-[14px] text-[#3D4A44]">
              <input
                type="checkbox"
                checked={mandatory}
                onChange={(event) => setMandatory(event.target.checked)}
              />
              Mandatory
            </label>
            <div className="md:col-span-2">
              <PrimaryButton type="submit" disabled={Boolean(busy) || !description.trim()}>
                {busy === 'condition' ? 'Saving…' : 'Create condition'}
              </PrimaryButton>
              <ActionFeedback action="condition" />
            </div>
          </form>
        </Card>
      ) : null}
    </div>
  )
}

export function ApprovalAuthorityPanel({ authority }) {
  if (!authority) {
    return (
      <Card>
        <h2 className="text-[16px] font-semibold">Approval authority</h2>
        <p className="mt-3 text-[14.5px] text-[#68736C]">Approval authority is not available for this loan yet.</p>
      </Card>
    )
  }

  const canApproveNow = authority.canCurrentActorApprove === true
  const reason = authority.reason || ''

  return (
    <Card>
      <h2 className="text-[16px] font-semibold">Approval authority</h2>
      <p className="mt-1 text-[13px] text-[#68736C]">
        Whether you can issue an offer on this file, based on configured authority levels.
      </p>
      <div className="mt-4">
        <DefinitionList
          items={[
            {
              label: 'Required level',
              value: valueOrMissing(authority.requiredAuthority, humanizeIdentifier),
            },
            {
              label: 'Your level',
              value: valueOrMissing(authority.currentActorAuthority, humanizeIdentifier),
            },
            {
              label: 'Can you approve now',
              value: canApproveNow ? 'Yes' : 'No',
            },
            {
              label: 'Status',
              value: valueOrMissing(reason, humanizeIdentifier),
            },
          ]}
        />
      </div>
      {!canApproveNow && reason === 'GOVERNANCE_DECISION_REQUIRED' ? (
        <div className="mt-3">
          <Alert tone="warning">
            Record committee or board evidence before issuing an offer.
          </Alert>
        </div>
      ) : null}
      {!canApproveNow && reason === 'APPROVAL_AUTHORITY_NOT_CONFIGURED' ? (
        <div className="mt-3">
          <Alert tone="warning">Approval authority rules are not configured yet. Contact operations.</Alert>
        </div>
      ) : null}
      {!canApproveNow && reason === 'INSUFFICIENT_APPROVAL_AUTHORITY' ? (
        <div className="mt-3">
          <Alert tone="warning">
            Your authority level is below what this loan requires
            {authority.requiredAuthority ? ` (${humanizeIdentifier(authority.requiredAuthority)})` : ''}.
          </Alert>
        </div>
      ) : null}
    </Card>
  )
}

/** Collective / senior authority levels (ApprovalAuthorityLevel). */
export const GOVERNANCE_AUTHORITY_LEVEL_OPTIONS = [
  { value: 'MANAGING_DIRECTOR', label: 'Managing director' },
  { value: 'CREDIT_COMMITTEE', label: 'Credit committee' },
  { value: 'BOARD_COMMITTEE', label: 'Board committee' },
  { value: 'BOARD_OF_DIRECTORS', label: 'Board of directors' },
]

export const GOVERNANCE_DECISION_OPTIONS = [
  { value: 'APPROVED', label: 'Approved' },
  { value: 'APPROVED_WITH_CONDITIONS', label: 'Approved with conditions' },
  { value: 'DECLINED', label: 'Declined' },
]

export function GovernanceDecisionsPanel({
  decisions,
  documents = [],
  canCreate = false,
  busy,
  onCreate,
}) {
  const rows = asList(decisions)
  const docs = asList(documents)
  const [authorityLevel, setAuthorityLevel] = useState('MANAGING_DIRECTOR')
  const [decision, setDecision] = useState('APPROVED')
  const [decisionReference, setDecisionReference] = useState('')
  const [meetingReference, setMeetingReference] = useState('')
  const [decisionDate, setDecisionDate] = useState('')
  const [notes, setNotes] = useState('')
  const [evidenceDocumentId, setEvidenceDocumentId] = useState('')

  const submit = async (event) => {
    event.preventDefault()
    if (!onCreate) return
    const reference = decisionReference.trim()
    if (!reference) return
    await onCreate({
      authorityLevel,
      decision,
      decisionReference: reference,
      meetingReference: meetingReference.trim() || undefined,
      decisionDate: decisionDate || undefined,
      notes: notes.trim() || undefined,
      evidenceDocumentId: evidenceDocumentId.trim() || undefined,
    })
    setDecisionReference('')
    setMeetingReference('')
    setDecisionDate('')
    setNotes('')
    setEvidenceDocumentId('')
  }

  return (
    <div className="space-y-4">
      <Card>
        <h2 className="text-[16px] font-semibold">Governance decisions</h2>
        <p className="mt-1 text-[13px] text-[#68736C]">
          Offline committee/board evidence only. Does not execute final approval or electronic
          voting. Loan remains PENDING.
        </p>
        {rows.length === 0 ? (
          <p className="mt-3 text-[14.5px] text-[#68736C]">No governance decisions yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-[#E4E9E6]">
            {rows.map((item, index) => (
              <li key={item.id || index} className="py-3 text-[14px]">
                <p className="font-medium">
                  {[item.authorityLevel, item.decision || item.type || item.status]
                    .filter(Boolean)
                    .join(' · ') || `Decision ${index + 1}`}
                </p>
                <p className="text-[13px] text-[#68736C]">{item.notes || item.comment || '—'}</p>
                <p className="text-[12px] text-[#9AA59E]">
                  {[
                    item.decisionReference || item.meetingReference,
                    item.decisionDate,
                    item.decidedBy || item.createdBy,
                  ]
                    .filter(Boolean)
                    .join(' · ') || '—'}
                  {item.createdAt || item.decidedAt
                    ? ` · ${formatDateTime(item.createdAt || item.decidedAt)}`
                    : ''}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {canCreate ? (
        <Card>
          <h2 className="text-[16px] font-semibold">Record governance evidence</h2>
          <form className="mt-4 grid gap-3 md:grid-cols-2" onSubmit={submit}>
            <p className="md:col-span-2 text-[13px] leading-relaxed text-[#68736C]">
              <span className="font-semibold text-[#B42318]" aria-hidden="true">
                *
              </span>{' '}
              Fields marked with * are required.
            </p>
            <Field label="Authority level" required>
              <select
                className={inputClass}
                value={authorityLevel}
                onChange={(event) => setAuthorityLevel(event.target.value)}
                required
              >
                {GOVERNANCE_AUTHORITY_LEVEL_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Decision" required>
              <select
                className={inputClass}
                value={decision}
                onChange={(event) => setDecision(event.target.value)}
                required
              >
                {GOVERNANCE_DECISION_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Decision reference" required>
              <input
                className={inputClass}
                value={decisionReference}
                onChange={(event) => setDecisionReference(event.target.value)}
                required
              />
            </Field>
            <Field label="Meeting reference">
              <input
                className={inputClass}
                value={meetingReference}
                onChange={(event) => setMeetingReference(event.target.value)}
              />
            </Field>
            <Field label="Decision date">
              <input
                className={inputClass}
                type="date"
                value={decisionDate}
                onChange={(event) => setDecisionDate(event.target.value)}
              />
            </Field>
            <Field label="Evidence document">
              <select
                className={inputClass}
                value={evidenceDocumentId}
                onChange={(event) => setEvidenceDocumentId(event.target.value)}
              >
                <option value="">None</option>
                {docs.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {DOCUMENT_TYPE_LABELS[doc.documentType] ||
                      doc.documentType ||
                      doc.fileName ||
                      doc.id}
                  </option>
                ))}
              </select>
            </Field>
            <div className="md:col-span-2">
              <Field label="Notes">
                <textarea
                  className={textareaClass}
                  rows={3}
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                />
              </Field>
            </div>
            <div className="md:col-span-2">
              <PrimaryButton type="submit" disabled={Boolean(busy) || !decisionReference.trim()}>
                {busy === 'governance' ? 'Saving…' : 'Save governance evidence'}
              </PrimaryButton>
              <ActionFeedback action="governance" />
            </div>
          </form>
        </Card>
      ) : null}
    </div>
  )
}

export function BackendReadinessBanner({ readiness }) {
  if (!readiness) return null
  const ready = readiness.ready === true
  const readyForActor = readiness.readyForCurrentActor === true
  const checks = readiness.checks && typeof readiness.checks === 'object' ? readiness.checks : null
  const blockers = asList(readiness.blockers)
  const pendingIds = asList(readiness.pendingMandatoryConditionIds)

  return (
    <Card>
      <h2 className="text-[16px] font-semibold">Disbursement readiness</h2>
      <p className="mt-1 text-[13px] text-[#68736C]">
        Confirm disbursement only when this loan is ready for you as the current officer.
      </p>
      <div className="mt-3 space-y-2">
        <Alert tone={ready ? 'success' : 'warning'}>
          {ready ? 'This loan is ready to disburse.' : 'This loan still has outstanding requirements.'}
        </Alert>
        {ready && !readyForActor ? (
          <Alert tone="warning">
            Ready overall, but not for you — another authorised officer must confirm.
          </Alert>
        ) : null}
        {readyForActor ? (
          <Alert tone="success">You can confirm disbursement for this loan.</Alert>
        ) : null}
      </div>
      {checks ? (
        <ul className="mt-3 divide-y divide-[#E4E9E6]">
          {Object.entries(checks).map(([key, value]) => (
            <li key={key} className="flex justify-between gap-3 py-2 text-[13.5px]">
              <span>{humanizeIdentifier(key) || 'Check'}</span>
              <span className={value ? 'font-medium text-[#0F6B4F]' : 'font-medium text-[#8B2E2E]'}>
                {value ? 'Pass' : 'Needs attention'}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {blockers.length ? (
        <div className="mt-3">
          <p className="text-[13px] font-semibold text-[#8B2E2E]">Outstanding items</p>
          <ul className="mt-1 space-y-1 text-[13.5px]">
            {blockers.map((item, index) => {
              const label =
                lendingBlockerLabel(item) ||
                (typeof item === 'string'
                  ? humanizeIdentifier(item)
                  : humanizeIdentifier(item.message || item.reason || item.code))
              if (!label) return null
              return <li key={typeof item === 'string' ? item : item.code || index}>{label}</li>
            })}
          </ul>
        </div>
      ) : null}
      {pendingIds.length ? (
        <p className="mt-3 text-[13px] text-[#7A5B00]">
          {pendingIds.length} mandatory condition{pendingIds.length === 1 ? '' : 's'} still pending.
        </p>
      ) : null}
    </Card>
  )
}
