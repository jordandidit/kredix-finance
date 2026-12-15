import { crbPayload, crbValidation } from '../../../utils/affordability.js'
import { useEffect, useState } from 'react'
import { CRB_STATUS_LABELS } from '../../../constants/lending'
import { formatDateTime, formatMoney } from '../../../utils/money'
import { Alert, Card, Field, PrimaryButton, inputClass, textareaClass } from '../../portal/ui'
import { ActionFeedback } from './ActionFeedback'
import { labelMap, valueOrMissing } from './display'

/**
 * Manual CRB status recording — PATCH /admin/loans/{id}/crb
 * Does not call an external bureau; staff enters the check result.
 */
const standings = { CLEAR: 'Clear', IN_ARREARS: 'In arrears (1–89 days now)', DEFAULT: 'Default, write-off or 90+ days now' }

export default function CrbRecordCard({
  liabilities = [],
  currency,
  assessment,
  canRecord,
  busy,
  onSave,
}) {
  const [status, setStatus] = useState('')
  const [reference, setReference] = useState('')
  const [notes, setNotes] = useState('')
  const [review, setReview] = useState({})
  const set = patch => setReview(current => ({ ...current, ...patch }))
  const { required, valid } = crbValidation(status, reference)
  const payload = crbPayload(status, reference, notes, review)
  const comparison = assessment?.liabilitiesCheck
  const savedRef = assessment?.crbReference || assessment?.crbCheckReference || ''
  const summary = (
    <div className="mt-2 space-y-1 text-sm">
      {assessment?.crbCurrentStanding && <p>Standing · {standings[assessment.crbCurrentStanding]}</p>}
      {assessment?.crbWorstDaysPastDue24Months != null && <p>Worst days past due (24 months) · {assessment.crbWorstDaysPastDue24Months}</p>}
      {comparison && <p>Liabilities · {comparison.result === 'MATCHES' ? 'Match' : 'Differences found'}
        {comparison.crbReference && ` · ${comparison.crbReference}`}
        {comparison.checkedAt && ` · ${formatDateTime(comparison.checkedAt)}`}
        {comparison.notes && ` · ${comparison.notes}`}</p>}
      {comparison?.current === false && <Alert tone="warning">Comparison out of date. Compare again.</Alert>}
    </div>
  )
  const by = assessment?.crbRecordedBy || assessment?.crbCheckedBy
  const at = assessment?.crbRecordedAt || assessment?.crbCheckedAt
  const audit = (by || at) && (
    <p className="mt-2 text-sm">
      Recorded{by ? ` by ${by.displayName || by.fullName || by.id || String(by)}` : ''}
      {at ? ` on ${formatDateTime(at)}` : ''}
    </p>
  )

  useEffect(() => {
    setStatus(['CLEAR', 'FLAGGED', 'PENDING'].includes(assessment?.crbStatus) ? assessment.crbStatus : '')
    setReference(savedRef)
    setNotes(assessment?.crbNotes || '')
    setReview({
      standing: assessment?.crbCurrentStanding || '',
      days: assessment?.crbWorstDaysPastDue24Months ?? '',
    })
  }, [assessment, savedRef])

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
        </dl>
        {audit}
        {summary}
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
        {audit}
        {summary}
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <Field label="CRB status" required>
          <select className={inputClass} value={status} onChange={(event) => {
            setStatus(event.target.value)
            if (event.target.value === 'CLEAR' && review.standing !== 'CLEAR') set({ standing: '' })
          }} required>
            <option value="">Select status</option>
            {Object.entries(CRB_STATUS_LABELS)
              .filter(([value]) => value !== 'NOT_CHECKED')
              .map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
          </select>
        </Field>
        <Field label="Reference" required={required}>
          <input
            className={inputClass}
            value={reference} required={required}
            placeholder="Bureau reference / ticket"
            onChange={(event) => {
              if (event.target.value.trim() !== reference.trim()) setReview({})
              setReference(event.target.value)
            }}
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
      {required && valid && (
        <div className="mt-4 grid gap-4 rounded-xl bg-[#F5F8F6] p-4 md:grid-cols-2">
          <fieldset className="space-y-2 text-sm">
            <legend className="mb-1 font-medium">Current standing</legend>
            {Object.entries(standings).filter(([key]) => status !== 'CLEAR' || key === 'CLEAR').map(([key, label]) => (
              <label key={key} className="flex items-center gap-2">
                <input type="radio" name="crb-standing" checked={review.standing === key}
                  onChange={() => set({ standing: key })} />{label}
              </label>
            ))}
            <button type="button" className="underline" onClick={() => set({ standing: '' })}>Omit standing</button>
          </fieldset>
          <Field label="Worst days past due (last 24 months)" hint="Optional. Blank fields keep existing values for the same reference.">
            <input type="number" min="0" step="1" className={inputClass} value={review.days ?? ''}
              onChange={event => set({ days: event.target.value })} />
          </Field>
          <div className="space-y-2 text-sm">
            <h3 className="font-medium">Declared liabilities</h3>
            {!liabilities.length && <p>No liabilities listed.</p>}
            {liabilities.map((row, i) => <p key={row.id || i}>
              {row.lenderName || row.institutionName || 'Lender unspecified'} · {row.liabilityType || row.type}
              <br />Outstanding {formatMoney(row.outstandingBalance ?? row.outstandingAmount, currency)}
              {' · '}Monthly {formatMoney(row.monthlyPayment ?? row.monthlyRepayment, currency)}
            </p>)}
          </div>
          <div className="space-y-3">
            <Field label="Declared liabilities vs CRB report" hint="Records the comparison for S4_02.">
              <select className={inputClass} value={review.result || ''} onChange={event => set({ result: event.target.value })}>
                <option value="">No new comparison</option>
                <option value="MATCHES">Match</option>
                <option value="DIFFERENCES_FOUND">Differences found</option>
              </select>
            </Field>
            {review.result === 'DIFFERENCES_FOUND' && <Field label="Describe differences" required>
              <textarea required maxLength={4000} className={textareaClass} value={review.differences || ''}
                onChange={event => set({ differences: event.target.value })} />
            </Field>}
          </div>
          {!payload && <Alert tone="warning">Enter whole, non-negative days and describe any differences.</Alert>}
        </div>
      )}
      <PrimaryButton
        className="mt-4"
        disabled={Boolean(busy) || !payload}
        onClick={() => {
          if (payload) onSave(payload)
        }}
      >
        {busy === 'crb' ? 'Saving…' : 'Save CRB result'}
      </PrimaryButton>
      <ActionFeedback action="crb" />
    </Card>
  )
}
