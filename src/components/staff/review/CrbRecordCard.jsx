import { useEffect, useState } from 'react'
import { CRB_STATUS_LABELS } from '../../../constants/lending'
import { formatDateTime } from '../../../utils/money'
import { Alert, Card, Field, PrimaryButton, inputClass, textareaClass } from '../../portal/ui'
import { ActionFeedback } from './ActionFeedback'
import { labelMap, valueOrMissing } from './display'

/**
 * Manual CRB status recording — PATCH /admin/loans/{id}/crb
 * Does not call an external bureau; staff enters the check result.
 */
export default function CrbRecordCard({
  assessment,
  canRecord,
  busy,
  onSave,
}) {
  const [status, setStatus] = useState(
    assessment?.crbStatus && assessment.crbStatus !== 'NOT_CHECKED' ? assessment.crbStatus : 'PENDING',
  )
  const [reference, setReference] = useState(assessment?.crbReference || '')
  const [notes, setNotes] = useState(assessment?.crbNotes || '')

  useEffect(() => {
    setStatus(
      assessment?.crbStatus && assessment.crbStatus !== 'NOT_CHECKED' ? assessment.crbStatus : 'PENDING',
    )
    setReference(assessment?.crbReference || assessment?.crbCheckReference || '')
    setNotes(assessment?.crbNotes || '')
  }, [assessment])

  if (!canRecord) {
    return (
      <Card>
        <h2 className="text-[16px] font-semibold">CRB check</h2>
        <p className="mt-1 text-[13px] text-[#68736C]">
          Manual staff record on the assessment — not an external bureau call.
        </p>
        <dl className="mt-4 space-y-2 text-[14px]">
          <div className="flex justify-between gap-4">
            <dt className="text-[#68736C]">Status</dt>
            <dd className="font-medium">{labelMap(CRB_STATUS_LABELS, assessment?.crbStatus)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-[#68736C]">Reference</dt>
            <dd className="font-medium">
              {valueOrMissing(assessment?.crbReference || assessment?.crbCheckReference)}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-[#68736C]">Notes</dt>
            <dd className="max-w-[60%] text-right font-medium">
              {valueOrMissing(assessment?.crbNotes)}
            </dd>
          </div>
          {assessment?.crbCheckedAt || assessment?.crbRecordedAt ? (
            <div className="flex justify-between gap-4">
              <dt className="text-[#68736C]">Recorded at</dt>
              <dd className="font-medium">
                {formatDateTime(assessment.crbCheckedAt || assessment.crbRecordedAt)}
              </dd>
            </div>
          ) : null}
        </dl>
      </Card>
    )
  }

  return (
    <Card>
      <h2 className="text-[16px] font-semibold">Record CRB check</h2>
      <p className="mt-1 text-[13px] text-[#68736C]">
        Manual staff recording of CRB status on this loan assessment. Does not call an external CRB
        provider.
      </p>
      <div className="mt-3">
        <Alert tone="info">
          Current status: {labelMap(CRB_STATUS_LABELS, assessment?.crbStatus)}
          {assessment?.crbReference || assessment?.crbCheckReference
            ? ` · Ref ${assessment.crbReference || assessment.crbCheckReference}`
            : ''}
        </Alert>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <Field label="CRB status" required>
          <select className={inputClass} value={status} onChange={(event) => setStatus(event.target.value)} required>
            {Object.entries(CRB_STATUS_LABELS)
              .filter(([value]) => value !== 'NOT_CHECKED')
              .map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
          </select>
        </Field>
        <Field label="Reference">
          <input
            className={inputClass}
            value={reference}
            placeholder="Bureau reference / ticket"
            onChange={(event) => setReference(event.target.value)}
          />
        </Field>
        <div className="md:col-span-2">
          <Field label="Notes">
            <textarea
              className={textareaClass}
              rows={3}
              value={notes}
              placeholder="Outcome notes from the CRB check"
              onChange={(event) => setNotes(event.target.value)}
            />
          </Field>
        </div>
      </div>
      <PrimaryButton
        className="mt-4"
        disabled={Boolean(busy)}
        onClick={() =>
          onSave({
            status,
            reference: reference.trim() || undefined,
            notes: notes.trim() || undefined,
          })
        }
      >
        {busy === 'crb' ? 'Saving…' : 'Save CRB result'}
      </PrimaryButton>
      <ActionFeedback action="crb" />
    </Card>
  )
}
