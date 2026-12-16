import { useState } from 'react'
import { RETURN_REASON_LIMIT, returnReason } from '../../../../utils/staffReviews'
import { humanizeIdentifier } from '../../../../api/errors'
import { formatDateTime } from '../../../../utils/money'
import { Alert, Card, Field, PrimaryButton, textareaClass } from '../../../portal/ui'
import { ActionFeedback } from '../ActionFeedback'
import DecisionNextStep from './DecisionNextStep'

export default function ManagingDirectorReferralAction({
  committeeReferral,
  creditReview,
  canRefer,
  pending,
  notes,
  onNotesChange,
  busy,
  onRefer,
}) {
  if (committeeReferral) {
    return (
      <Card>
        <h2 className="text-[16px] font-semibold">Referral complete</h2>
        <div className="mt-3">
          <DecisionNextStep
            title="Referred to credit committee — awaiting committee action"
            body="Committee members will record governance evidence and make the final decision."
          />
        </div>
        <div className="mt-4 rounded-[12px] border border-[#CDEAD9] bg-[#E9F8EF] px-3.5 py-3 text-[14px] text-[#0F6B4F]">
          <p className="font-semibold">
            Referred
            {committeeReferral.status || committeeReferral.state
              ? ` · ${humanizeIdentifier(committeeReferral.status || committeeReferral.state)}`
              : ''}
          </p>
          {committeeReferral.notes ? (
            <p className="mt-1 text-[13px] text-[#3D4A44]">{committeeReferral.notes}</p>
          ) : null}
          {committeeReferral.createdAt ? (
            <p className="mt-1 text-[12px] text-[#5C6B64]">{formatDateTime(committeeReferral.createdAt)}</p>
          ) : null}
        </div>
      </Card>
    )
  }

  const reviewLabel = creditReview
    ? [
        humanizeIdentifier(creditReview.recommendation || creditReview.decision) || 'Recommendation',
        creditReview.createdAt ? formatDateTime(creditReview.createdAt) : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : null

  return (
    <Card>
      <h2 className="text-[16px] font-semibold">Refer to credit committee</h2>
      <p className="mt-1 text-[13.5px] leading-relaxed text-[#68736C]">
        Review the officer recommendation. Refer the file for a decision or return it for revision.
      </p>

      {creditReview ? (
        <p className="mt-3 text-[13.5px] text-[#3D4A44]">
          Latest recommendation: <span className="font-semibold">{reviewLabel}</span>
        </p>
      ) : (
        <div className="mt-3">
          <Alert tone="warning">
            No credit recommendation on file yet. A loan officer must submit a recommendation first.
          </Alert>
        </div>
      )}

      {canRefer && pending ? (
        <div className="mt-4 space-y-3">
          <Field label="Referral notes (optional)">
            <textarea
              className={textareaClass}
              rows={2}
              value={notes}
              onChange={(event) => onNotesChange(event.target.value)}
              placeholder="Anything the committee should know"
              disabled={Boolean(busy)}
            />
          </Field>
          <PrimaryButton disabled={Boolean(busy) || !creditReview?.id} onClick={onRefer}>
            {busy === 'committee' ? 'Referring…' : 'Refer to credit committee'}
          </PrimaryButton>
          <ActionFeedback action="committee" />
          {!creditReview?.id ? (
            <p className="text-[12.5px] text-[#9AA59E]">
              Waiting for a recommendation review id from the loan officer.
            </p>
          ) : null}
        </div>
      ) : null}
    </Card>
  )
}

export function ReturnToOfficer({ busy, onReturn }) {
  const [value, setValue] = useState('')
  const reason = returnReason(value)
  return (
    <Card>
      <form onSubmit={(event) => {
        event.preventDefault()
        if (reason && !busy) onReturn(reason)
      }}>
        <Field label="Reason for returning to the officer" required>
          <textarea className={textareaClass} rows={3} required maxLength={RETURN_REASON_LIMIT}
            value={value} onChange={(event) => setValue(event.target.value)} disabled={Boolean(busy)} />
        </Field>
        <p className="my-3 text-sm text-[#5C6B64]">
          This cancels any current referral and asks the officer for a new recommendation.
        </p>
        <PrimaryButton type="submit" disabled={!reason || Boolean(busy)}>
          {busy === 'return-to-officer' ? 'Returning...' : 'Return to officer'}
        </PrimaryButton>
        <ActionFeedback action="return-to-officer" />
      </form>
    </Card>
  )
}
