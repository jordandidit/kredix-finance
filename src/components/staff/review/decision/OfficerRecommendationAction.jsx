import { Link } from 'react-router-dom'
import { humanizeIdentifier } from '../../../../api/errors'
import { REPAYMENT_FREQUENCY_LABELS } from '../../../../constants/lending'
import { formatDateTime, formatMoney } from '../../../../utils/money'
import {
  Alert,
  Card,
  DefinitionList,
  Field,
  PrimaryButton,
  inputClass,
  textareaClass,
} from '../../../portal/ui'
import { ActionFeedback } from '../ActionFeedback'
import { applyOptionToRecommendation } from '../../../../utils/termSuggestions'
import { DECLINE_REASON_OPTIONS } from '../../../../constants/declineReasons'
import {
  JUSTIFICATION_MIN,
  checklistWarning,
  validateRecommendationRationale,
} from '../../../../utils/recommendationRationale'
import DecisionNextStep from './DecisionNextStep'
import TermSuggestionsPanel from './TermSuggestionsPanel'

export default function OfficerRecommendationAction({
  loan,
  loanId,
  canAppraiseSecurity = false,
  creditReview,
  recommend,
  setRecommend,
  busy,
  scoringCompleted,
  scoringStale,
  scoringHref,
  hasActiveRecommendation,
  staleRecommendation,
  checklist = null,
  onMissingChecklist,
  onSubmit,
}) {
  if (hasActiveRecommendation) {
    return (
      <Card>
        <h2 className="text-[16px] font-semibold">Recommendation submitted</h2>
        <div className="mt-3">
          <DecisionNextStep
            title="Recommendation submitted — awaiting MD referral"
            body="The managing director reviews your recommendation and refers the file to the credit committee."
          />
        </div>
        <div className="mt-4">
          <DefinitionList
            items={[
              {
                label: 'Outcome',
                value:
                  humanizeIdentifier(
                    typeof loan.currentRecommendation === 'string'
                      ? loan.currentRecommendation
                      : loan.currentRecommendation?.recommendation ||
                          loan.currentRecommendation?.decision ||
                          creditReview?.recommendation ||
                          creditReview?.decision,
                  ) || 'Recorded',
              },
              {
                label: 'Recommended amount',
                value:
                  creditReview?.recommendedAmount != null
                    ? formatMoney(creditReview.recommendedAmount, loan.currency || 'RWF')
                    : null,
              },
              {
                label: 'Submitted',
                value: creditReview?.createdAt ? formatDateTime(creditReview.createdAt) : null,
              },
              {
                label: 'By',
                value: creditReview?.createdByName || creditReview?.officerName || null,
              },
              {
                label: 'Notes',
                value: creditReview?.notes || loan.currentRecommendation?.notes || null,
                wide: true,
              },
            ]}
          />
        </div>
      </Card>
    )
  }

  const blocked = !scoringCompleted || scoringStale
  // The submit sends Number(value), so a blank field would silently become 0. Require every term.
  const isBlank = (value) => String(value ?? '').trim() === ''
  const termsMissing =
    recommend.recommendation === 'RECOMMEND_APPROVAL' &&
    (isBlank(recommend.recommendedAmount) ||
      isBlank(recommend.recommendedInterestRate) ||
      isBlank(recommend.recommendedTenureMonths) ||
      isBlank(recommend.recommendedRepaymentFrequency))
  const rationale = validateRecommendationRationale(recommend)
  const reasonCategories = Array.isArray(recommend.reasonCategories) ? recommend.reasonCategories : []
  const notesLength = String(recommend.notes || '').trim().length
  const checklistNote = checklistWarning(checklist)
  const toggleReason = (value) =>
    setRecommend((current) => {
      const selected = Array.isArray(current.reasonCategories) ? current.reasonCategories : []
      return {
        ...current,
        reasonCategories: selected.includes(value)
          ? selected.filter((item) => item !== value)
          : [...selected, value],
      }
    })

  return (
    <div className="space-y-4">
    {canAppraiseSecurity && !blocked ? (
      <TermSuggestionsPanel
        loanId={loanId || loan?.id}
        enabled
        busy={busy}
        ratiosHref={scoringHref}
        onRecommendOption={(option) =>
          setRecommend((current) => applyOptionToRecommendation(current, option))
        }
      />
    ) : null}
    <Card>
      <h2 className="text-[16px] font-semibold">Credit recommendation</h2>
      <p className="mt-1 text-[13.5px] text-[#68736C]">
        A recommendation is not a final decision. The loan stays Pending until committee approval or
        decline.
      </p>
      {staleRecommendation ? (
        <div className="mt-3">
          <Alert tone="warning">
            The earlier recommendation is out of date. Submit a fresh
            recommendation before referral.
          </Alert>
        </div>
      ) : null}
      {blocked ? (
        <div className="mt-3">
          <Alert tone="warning">
            Credit scoring must be completed
            {scoringStale ? ' again (inputs changed)' : ''} before submitting a recommendation.
            {scoringHref ? (
              <div className="mt-3">
                <Link to={scoringHref} className="font-semibold text-[#0F6B4F] underline-offset-2 hover:underline">
                  Run credit scoring
                </Link>
              </div>
            ) : null}
          </Alert>
        </div>
      ) : null}
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <Field label="Recommendation" required>
          <select
            className={inputClass}
            value={recommend.recommendation}
            disabled={blocked || Boolean(busy)}
            required
            onChange={(event) =>
              setRecommend((current) => ({ ...current, recommendation: event.target.value }))
            }
          >
            <option value="RECOMMEND_APPROVAL">Recommend approval</option>
            <option value="RECOMMEND_DECLINE">Recommend decline</option>
          </select>
        </Field>
        {recommend.recommendation === 'RECOMMEND_DECLINE' ? (
          <fieldset className="md:col-span-2">
            <legend className="mb-1.5 text-[14px] font-medium text-[#111814]">
              Reasons for decline
              <span className="ml-0.5 font-semibold text-[#B42318]" aria-hidden="true">
                *
              </span>
            </legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {DECLINE_REASON_OPTIONS.map((option) => (
                <label key={option.value} className="flex items-center gap-2 text-[14px] text-[#3D4A44]">
                  <input
                    type="checkbox"
                    className="size-4 rounded border-[#C5CDC8] text-[#0F6B4F]"
                    checked={reasonCategories.includes(option.value)}
                    disabled={blocked || Boolean(busy)}
                    onChange={() => toggleReason(option.value)}
                  />
                  {option.label}
                </label>
              ))}
            </div>
          </fieldset>
        ) : null}
        <div className="md:col-span-2">
          <Field
            label="Why you recommend this"
            required
            hint={`The MD and committee read this. Give the main facts (at least ${JUSTIFICATION_MIN} characters, ${notesLength} so far).`}
          >
            <textarea
              className={textareaClass}
              rows={3}
              value={recommend.notes}
              disabled={blocked || Boolean(busy)}
              onChange={(event) => setRecommend((current) => ({ ...current, notes: event.target.value }))}
            />
          </Field>
        </div>
        {recommend.recommendation === 'RECOMMEND_APPROVAL' ? (
          <>
            <Field label="Recommended amount" required>
              <input
                className={inputClass}
                type="number"
                value={recommend.recommendedAmount}
                disabled={blocked || Boolean(busy)}
                required
                onChange={(event) =>
                  setRecommend((current) => ({ ...current, recommendedAmount: event.target.value }))
                }
              />
            </Field>
            <Field label="Recommended interest rate (% per month)" required>
              <input
                className={inputClass}
                type="number"
                step="0.01"
                value={recommend.recommendedInterestRate}
                disabled={blocked || Boolean(busy)}
                required
                onChange={(event) =>
                  setRecommend((current) => ({
                    ...current,
                    recommendedInterestRate: event.target.value,
                  }))
                }
              />
            </Field>
            <Field label="Tenure (months)" required>
              <input
                className={inputClass}
                type="number"
                min={1}
                step={1}
                inputMode="numeric"
                value={recommend.recommendedTenureMonths}
                disabled={blocked || Boolean(busy)}
                required
                onChange={(event) =>
                  setRecommend((current) => ({
                    ...current,
                    recommendedTenureMonths: event.target.value,
                  }))
                }
              />
            </Field>
            <Field label="Frequency" required>
              <select
                className={inputClass}
                value={recommend.recommendedRepaymentFrequency}
                disabled={blocked || Boolean(busy)}
                required
                onChange={(event) =>
                  setRecommend((current) => ({
                    ...current,
                    recommendedRepaymentFrequency: event.target.value,
                  }))
                }
              >
                {Object.entries(REPAYMENT_FREQUENCY_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
          </>
        ) : null}
      </div>
      {checklistNote ? (
        <div className="mt-3">
          <Alert tone="warning">
            {checklistNote}{' '}
            <button type="button" className="font-semibold underline" onClick={onMissingChecklist}>
              Complete the checklist first
            </button>
          </Alert>
        </div>
      ) : null}
      {!rationale.valid && !blocked ? (
        <ul className="mt-3 list-disc pl-5 text-[13px] text-[#68736C]">
          {Object.values(rationale.errors).map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      ) : null}
      {termsMissing && !blocked ? (
        <p className="mt-3 text-[13px] text-[#68736C]">
          Fill in amount, interest rate, tenure and frequency to recommend approval.
        </p>
      ) : null}
      <PrimaryButton
        className="mt-4"
        disabled={Boolean(busy) || blocked || Boolean(checklistNote) || termsMissing || !rationale.valid}
        onClick={onSubmit}
      >
        {busy === 'recommend' ? 'Saving…' : 'Submit recommendation'}
      </PrimaryButton>
      <ActionFeedback action="recommend" />
    </Card>
    </div>
  )
}
