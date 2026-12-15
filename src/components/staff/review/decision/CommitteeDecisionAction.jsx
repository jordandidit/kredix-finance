import { humanizeIdentifier } from '../../../../api/errors'
import {
  DECLINE_BORROWER_MESSAGE_MAX,
  DECLINE_REASON_OPTIONS,
  declineReasonOption,
} from '../../../../constants/declineReasons'
import { REPAYMENT_FREQUENCY_LABELS } from '../../../../constants/lending'
import { formatDateTime } from '../../../../utils/money'
import { ActionFeedback } from '../ActionFeedback'
import {
  CONDITION_TYPE_OPTIONS,
  ConditionsPanel,
  GovernanceDecisionsPanel,
} from '../ApiContractPanels'
import {
  Alert,
  Card,
  Field,
  PrimaryButton,
  SecondaryButton,
  inputClass,
  textareaClass,
} from '../../../portal/ui'
import TermSuggestionsPanel from './TermSuggestionsPanel'

function CompactContext({ committeeReferral, creditReview, governanceDecisions }) {
  const latestGov = Array.isArray(governanceDecisions) && governanceDecisions.length
    ? governanceDecisions[0]
    : null
  if (!committeeReferral && !creditReview && !latestGov) return null
  return (
    <p className="rounded-[12px] border border-[#E4E9E6] bg-[#FAFBFA] px-3.5 py-2.5 text-[13px] text-[#5C6B64]">
      {creditReview ? (
        <span>
          Recommendation:{' '}
          <span className="font-semibold text-[#111814]">
            {humanizeIdentifier(creditReview.recommendation || creditReview.decision) || 'Recorded'}
          </span>
          {committeeReferral ? ' · ' : ''}
        </span>
      ) : null}
      {committeeReferral ? <span>Referred to committee</span> : null}
      {latestGov ? (
        <span>
          {(creditReview || committeeReferral) ? ' · ' : ''}
          Governance recorded
          {latestGov.createdAt || latestGov.decidedAt
            ? ` ${formatDateTime(latestGov.createdAt || latestGov.decidedAt)}`
            : ''}
        </span>
      ) : null}
    </p>
  )
}

export default function CommitteeDecisionAction({
  activeAction,
  loan,
  loanId,
  documents,
  conditions,
  governanceDecisions,
  approvalAuthority,
  creditReview,
  committeeReferral,
  approve,
  setApprove,
  rejectForm,
  setRejectForm,
  busy,
  lockApproveTerms,
  assessment,
  canCreateConditions,
  canUpdateConditions,
  canConfirmGuarantee,
  canRecordGovernance,
  canApproveLoan,
  canRejectLoan,
  canAppraiseSecurity = false,
  ratiosHref = null,
  onCreateCondition,
  onUpdateCondition,
  onConfirmGuarantee,
  onCreateGovernance,
  onApprove,
  onReject,
}) {
  const pending = String(loan?.status || '').toUpperCase() === 'PENDING'
  const showGovernance = activeAction === 'GOVERNANCE' && canRecordGovernance && pending
  const showConditions = activeAction === 'CONDITIONS' && (canCreateConditions || canUpdateConditions || canConfirmGuarantee)
  const showFinal =
    (activeAction === 'APPROVE' || activeAction === 'REJECT') &&
    pending &&
    (canApproveLoan || canRejectLoan)

  const reasonMeta = declineReasonOption(rejectForm?.reasonCategory)
  const borrowerMessage = String(rejectForm?.borrowerMessage || '')
  const rejectReady =
    Boolean(rejectForm?.reasonCategory) &&
    Boolean(String(rejectForm?.notes || '').trim()) &&
    (rejectForm?.reasonCategory !== 'OTHER' || Boolean(borrowerMessage.trim())) &&
    borrowerMessage.length <= DECLINE_BORROWER_MESSAGE_MAX

  if (!showGovernance && !showConditions && !showFinal) return null

  return (
    <div className="space-y-4">
      <CompactContext
        committeeReferral={committeeReferral}
        creditReview={creditReview}
        governanceDecisions={showFinal ? governanceDecisions : []}
      />

      {showFinal && canAppraiseSecurity ? (
        <TermSuggestionsPanel
          loanId={loanId || loan?.id}
          enabled
          busy={busy}
          ratiosHref={ratiosHref}
        />
      ) : null}

      {showGovernance ? (
        <GovernanceDecisionsPanel
          decisions={governanceDecisions}
          documents={documents}
          canCreate={canRecordGovernance && pending}
          busy={busy}
          approvalAuthority={approvalAuthority}
          committeeReferral={committeeReferral}
          creditReview={creditReview}
          onCreate={onCreateGovernance}
        />
      ) : null}

      {showConditions ? (
        <ConditionsPanel
          conditions={conditions}
          documents={documents}
          canCreate={canCreateConditions}
          canUpdate={canUpdateConditions}
          canWaive={canUpdateConditions}
          canConfirmGuarantee={canConfirmGuarantee}
          busy={busy}
          onCreate={onCreateCondition}
          onUpdate={onUpdateCondition}
          onConfirmGuarantee={onConfirmGuarantee}
        />
      ) : null}

      {showFinal ? (
        <>
          <div id="committee-final-decision" className="grid scroll-mt-24 gap-4 lg:grid-cols-2">
            {canApproveLoan ? (
              <Card>
                <h2 className="text-[16px] font-semibold">Approve and offer</h2>
                <p className="mt-1 text-[13.5px] text-[#68736C]">
                  Issues an offer to the borrower. Amount, rate, tenure and frequency must match the
                  committee recommendation. Rate is percent per month (3.0 = 3% / month).
                </p>
                {lockApproveTerms ? (
                  <div className="mt-3">
                    <Alert tone="info">
                      Amount, rate, tenure and frequency are filled from the referral and are read-only.
                      Changing terms needs a new referral and new committee evidence.
                    </Alert>
                  </div>
                ) : null}
                {assessment?.outcome === 'MORE_INFORMATION_REQUIRED' ? (
                  <div className="mt-3">
                    <Alert tone="warning">
                      Assessment still needs more information before an offer can be issued.
                    </Alert>
                  </div>
                ) : null}
                {approvalAuthority && approvalAuthority.canCurrentActorApprove === false ? (
                  <div className="mt-3">
                    <Alert tone="warning">
                      {humanizeIdentifier(approvalAuthority.reason) || 'You cannot approve this file yet.'}
                      {approvalAuthority.requiredAuthority
                        ? ` Required level: ${humanizeIdentifier(approvalAuthority.requiredAuthority)}.`
                        : ''}
                    </Alert>
                  </div>
                ) : null}
                <div className="mt-4 grid gap-3">
                  <Field label="Decision" required>
                    <select
                      className={inputClass}
                      value={approve.decision}
                      disabled={Boolean(busy)}
                      required
                      onChange={(event) =>
                        setApprove((current) => ({ ...current, decision: event.target.value }))
                      }
                    >
                      <option value="APPROVED">Approved</option>
                      <option value="APPROVED_WITH_CONDITIONS">Approved with conditions</option>
                    </select>
                  </Field>
                  <Field label="Approved amount" required>
                    <input
                      className={inputClass}
                      type="number"
                      readOnly={lockApproveTerms}
                      value={approve.approvedAmount}
                      disabled={Boolean(busy)}
                      required
                      onChange={(event) =>
                        setApprove((current) => ({ ...current, approvedAmount: event.target.value }))
                      }
                    />
                  </Field>
                  <Field label="Interest rate (% per month)" required>
                    <input
                      className={inputClass}
                      type="number"
                      step="0.01"
                      readOnly={lockApproveTerms}
                      value={approve.interestRate}
                      disabled={Boolean(busy)}
                      required
                      onChange={(event) =>
                        setApprove((current) => ({ ...current, interestRate: event.target.value }))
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
                      readOnly={lockApproveTerms}
                      value={approve.tenureMonths}
                      disabled={Boolean(busy)}
                      required
                      onChange={(event) =>
                        setApprove((current) => ({ ...current, tenureMonths: event.target.value }))
                      }
                    />
                  </Field>
                  <Field label="Frequency" required>
                    <select
                      className={inputClass}
                      value={approve.repaymentFrequency}
                      disabled={lockApproveTerms || Boolean(busy)}
                      required
                      onChange={(event) =>
                        setApprove((current) => ({ ...current, repaymentFrequency: event.target.value }))
                      }
                    >
                      {Object.entries(REPAYMENT_FREQUENCY_LABELS).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Notes">
                    <textarea
                      className={textareaClass}
                      rows={3}
                      value={approve.notes}
                      disabled={Boolean(busy)}
                      onChange={(event) => setApprove((current) => ({ ...current, notes: event.target.value }))}
                    />
                  </Field>
                  {approve.decision === 'APPROVED_WITH_CONDITIONS' ? (
                    <div className="rounded-[12px] border border-[#E4E9E6] bg-[#FAFBFA] p-3">
                      <p className="text-[13px] font-semibold text-[#3D4A44]">Conditions at approval</p>
                      {approve.conditions.length ? (
                        <ul className="mt-2 space-y-1 text-[13px]">
                          {approve.conditions.map((item, index) => (
                            <li key={`${item.type}-${index}`} className="flex justify-between gap-2">
                              <span>
                                {item.type}: {item.description}
                              </span>
                              <button
                                type="button"
                                className="text-[#8B2E2E]"
                                onClick={() =>
                                  setApprove((current) => ({
                                    ...current,
                                    conditions: current.conditions.filter((_, i) => i !== index),
                                  }))
                                }
                              >
                                Remove
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-2 text-[12.5px] text-[#7A5B00]">
                          Add at least one condition for APPROVED_WITH_CONDITIONS.
                        </p>
                      )}
                      <div className="mt-3 grid gap-2">
                        <Field label="Condition type" required>
                          <select
                            className={inputClass}
                            value={approve.conditionType}
                            required
                            onChange={(event) =>
                              setApprove((current) => ({ ...current, conditionType: event.target.value }))
                            }
                          >
                            {CONDITION_TYPE_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </Field>
                        <Field label="Condition description" required>
                          <input
                            className={inputClass}
                            placeholder="Condition description"
                            value={approve.conditionDescription}
                            required
                            onChange={(event) =>
                              setApprove((current) => ({
                                ...current,
                                conditionDescription: event.target.value,
                              }))
                            }
                          />
                        </Field>
                        <SecondaryButton
                          type="button"
                          disabled={!approve.conditionDescription.trim()}
                          onClick={() =>
                            setApprove((current) => ({
                              ...current,
                              conditions: [
                                ...current.conditions,
                                {
                                  type: current.conditionType,
                                  description: current.conditionDescription.trim(),
                                  mandatory: true,
                                  requiredBefore: 'BEFORE_DISBURSEMENT',
                                },
                              ],
                              conditionDescription: '',
                            }))
                          }
                        >
                          Add condition
                        </SecondaryButton>
                      </div>
                    </div>
                  ) : null}
                </div>
                <PrimaryButton
                  className="mt-4"
                  disabled={
                    Boolean(busy) ||
                    (approve.decision === 'APPROVED_WITH_CONDITIONS' && approve.conditions.length === 0)
                  }
                  onClick={onApprove}
                >
                  {busy === 'approve' ? 'Approving…' : 'Approve and offer'}
                </PrimaryButton>
                <ActionFeedback action="approve" />
              </Card>
            ) : null}

            {canRejectLoan ? (
              <Card>
                <h2 className="text-[16px] font-semibold">Decline application</h2>
                <div className="mt-3 grid gap-3">
                  <Field label="Reason" required>
                    <select
                      className={inputClass}
                      value={rejectForm?.reasonCategory || ''}
                      disabled={Boolean(busy)}
                      required
                      onChange={(event) =>
                        setRejectForm((current) => ({
                          ...current,
                          reasonCategory: event.target.value,
                        }))
                      }
                    >
                      <option value="">Select a reason</option>
                      {DECLINE_REASON_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  {reasonMeta?.borrowerWording ? (
                    <div className="rounded-[12px] border border-[#E4E9E6] bg-[#FAFBFA] px-3.5 py-3 text-[13px] leading-relaxed text-[#3D4A44]">
                      <p className="font-semibold text-[#111814]">Borrower will see</p>
                      <p className="mt-1">{reasonMeta.borrowerWording}</p>
                    </div>
                  ) : null}
                  <Field
                    label="Message to the borrower"
                    hint={
                      rejectForm?.reasonCategory === 'OTHER'
                        ? 'Required for “Other”. The borrower reads this.'
                        : 'Optional. Shown after the reason wording. The borrower reads this.'
                    }
                    required={rejectForm?.reasonCategory === 'OTHER'}
                  >
                    <textarea
                      className={textareaClass}
                      rows={3}
                      maxLength={DECLINE_BORROWER_MESSAGE_MAX}
                      value={borrowerMessage}
                      disabled={Boolean(busy)}
                      required={rejectForm?.reasonCategory === 'OTHER'}
                      onChange={(event) =>
                        setRejectForm((current) => ({
                          ...current,
                          borrowerMessage: event.target.value,
                        }))
                      }
                    />
                    <p className="mt-1 text-[12px] text-[#68736C]">
                      {borrowerMessage.length}/{DECLINE_BORROWER_MESSAGE_MAX}
                    </p>
                  </Field>
                  <Field label="Internal notes (not shown to the borrower)" required>
                    <textarea
                      className={textareaClass}
                      rows={4}
                      value={rejectForm?.notes || ''}
                      disabled={Boolean(busy)}
                      required
                      onChange={(event) =>
                        setRejectForm((current) => ({ ...current, notes: event.target.value }))
                      }
                    />
                  </Field>
                </div>
                <SecondaryButton
                  className="mt-4"
                  disabled={Boolean(busy) || !rejectReady}
                  onClick={onReject}
                >
                  {busy === 'reject' ? 'Declining…' : 'Decline application'}
                </SecondaryButton>
                <ActionFeedback action="reject" />
              </Card>
            ) : null}
          </div>
        </>
      ) : null}
    </div>
  )
}
