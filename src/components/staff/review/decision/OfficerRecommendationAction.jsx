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
} from '../../../portal/ui'
import { ActionFeedback } from '../ActionFeedback'
import { applyOptionToRecommendation } from '../../../../utils/termSuggestions'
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
  onSubmit,
}) {
  if (hasActiveRecommendation) {
    return (
      <Card>
        <h2 className="text-[16px] font-semibold">Recommendation submitted</h2>
        <div className="mt-3">
          <DecisionNextStep
            title="Recommendation submitted — awaiting management review"
            body="A managing director will review and refer this file to the credit committee when ready."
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
            The earlier recommendation is stale after an information request. Submit a fresh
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
        <Field label="Notes">
          <input
            className={inputClass}
            value={recommend.notes}
            disabled={blocked || Boolean(busy)}
            onChange={(event) => setRecommend((current) => ({ ...current, notes: event.target.value }))}
          />
        </Field>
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
      {termsMissing && !blocked ? (
        <p className="mt-3 text-[13px] text-[#68736C]">
          Fill in amount, interest rate, tenure and frequency to recommend approval.
        </p>
      ) : null}
      <PrimaryButton className="mt-4" disabled={Boolean(busy) || blocked || termsMissing} onClick={onSubmit}>
        {busy === 'recommend' ? 'Saving…' : 'Submit recommendation'}
      </PrimaryButton>
      <ActionFeedback action="recommend" />
    </Card>
    </div>
  )
}
