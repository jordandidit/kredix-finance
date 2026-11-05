import { formatDateTime } from '../../../utils/money'
import { Alert, Card, Field, PrimaryButton, textareaClass } from '../../portal/ui'
import { ActionFeedback } from './ActionFeedback'
import { humanizeIdentifier } from '../../../api/errors'

/**
 * MD refers the officer's latest credit recommendation to the committee.
 * Visible to everyone (status); refer action only when `canRefer` is true.
 */
export default function CommitteeReferralCard({
  committeeReferral,
  creditReview,
  canRefer,
  pending,
  notes,
  onNotesChange,
  busy,
  onRefer,
}) {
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
      <h2 className="text-[16px] font-semibold">Committee referral</h2>
      <p className="mt-1 text-[13.5px] leading-relaxed text-[#68736C]">
        Managing director step: after the loan officer submits a recommendation, refer that review to
        the credit committee so they can record evidence and decide.
      </p>

      {committeeReferral ? (
        <div className="mt-3 rounded-[12px] border border-[#CDEAD9] bg-[#E9F8EF] px-3.5 py-3 text-[14px] text-[#0F6B4F]">
          <p className="font-semibold">
            Referred
            {committeeReferral.status || committeeReferral.state
              ? ` · ${humanizeIdentifier(committeeReferral.status || committeeReferral.state)}`
              : ''}
          </p>
          {committeeReferral.notes || committeeReferral.reviewId ? (
            <p className="mt-1 text-[13px] text-[#3D4A44]">
              {committeeReferral.notes || `Review ${committeeReferral.reviewId}`}
            </p>
          ) : null}
        </div>
      ) : (
        <p className="mt-3 text-[14.5px] text-[#68736C]">No committee referral on file yet.</p>
      )}

      {creditReview ? (
        <p className="mt-3 text-[13.5px] text-[#3D4A44]">
          Latest recommendation to refer: <span className="font-semibold">{reviewLabel}</span>
        </p>
      ) : (
        <div className="mt-3">
          <Alert tone="warning">
            No credit recommendation on file yet. The loan officer must submit a recommendation on the
            Review tab before referral.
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
            />
          </Field>
          <PrimaryButton disabled={Boolean(busy) || !creditReview?.id} onClick={onRefer}>
            {busy === 'committee' ? 'Referring…' : 'Refer to committee'}
          </PrimaryButton>
          <ActionFeedback action="committee" />
          {!creditReview?.id ? (
            <p className="text-[12.5px] text-[#9AA59E]">
              Waiting for a recommendation review id from the loan officer.
            </p>
          ) : null}
        </div>
      ) : null}

      {!canRefer ? (
        <p className="mt-3 text-[13px] text-[#9AA59E]">
          Only a managing director (with refer permission) can send this referral. Committee members
          record governance evidence and approve after it exists.
        </p>
      ) : null}

      {canRefer && !pending ? (
        <p className="mt-3 text-[13px] text-[#9AA59E]">Referral is only available while the loan is pending.</p>
      ) : null}
    </Card>
  )
}
