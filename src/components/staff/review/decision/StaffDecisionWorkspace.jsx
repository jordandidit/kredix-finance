import { useEffect, useMemo, useState } from 'react'
import { getDecisionWorkspace } from '../../../../utils/decisionWorkspace'
import {
  DECISION_ACTIONS,
  DECISION_STAGES,
  decisionActionLabel,
} from '../../../../utils/decisionWorkspaceCore'
import { ActionFeedback } from '../ActionFeedback'
import MdDecisionBrief from '../MdDecisionBrief'
import OfferEvidenceSection from '../OfferEvidenceSection'
import { SecondaryButton } from '../../../portal/ui'
import CompletedDecisionSummary from './CompletedDecisionSummary'
import CommitteeDecisionAction from './CommitteeDecisionAction'
import DecisionNextStep from './DecisionNextStep'
import DecisionStageSummary from './DecisionStageSummary'
import ManagingDirectorReferralAction, { ReturnToOfficer } from './ManagingDirectorReferralAction'
import OfficerRecommendationAction from './OfficerRecommendationAction'

export default function StaffDecisionWorkspace({
  user,
  loan,
  loanId,
  documents = [],
  assessment = null,
  reviews = [],
  creditReview = null,
  committeeReferral = null,
  governanceDecisions = [],
  approvalAuthority = null,
  conditions = [],
  agreement = null,
  keyFacts = null,
  scoringSummary = null,
  scoringHref = null,
  scoringCompleted = false,
  scoringStale = false,
  hasActiveRecommendation = false,
  staleRecommendation = false,
  recommend,
  setRecommend,
  approve,
  setApprove,
  rejectForm,
  setRejectForm,
  committeeNotes,
  setCommitteeNotes,
  busy,
  lockApproveTerms,
  onRecommend,
  onMissingChecklist,
  onRefer,
  onReturn,
  onCreateGovernance,
  onCreateCondition,
  onUpdateCondition,
  onConfirmGuarantee,
  onApprove,
  onReject,
  onOpenDisbursement = null,
  canCreateConditions,
  canUpdateConditions,
  canConfirmGuarantee,
  canRecordGovernance,
  canApproveLoan,
  canRejectLoan,
  canRefer,
  canAppraiseSecurity = false,
  brief = null,
}) {
  const workspace = useMemo(
    () =>
      getDecisionWorkspace({
        loan,
        user,
        creditReview,
        committeeReferral,
        governanceDecisions,
        approvalAuthority,
      }),
    [loan, user, creditReview, committeeReferral, governanceDecisions, approvalAuthority],
  )

  const [selectedAction, setSelectedAction] = useState(null)

  useEffect(() => {
    // Always follow the current required step after data refreshes.
    setSelectedAction(workspace.primaryAction)
  }, [workspace.primaryAction, loan?.id, loan?.status, governanceDecisions?.length, committeeReferral?.id])

  const activeAction = selectedAction || workspace.primaryAction
  // Only offer a switcher when multiple unfinished actions are still current.
  const showSwitcher = workspace.availableActions.length > 1

  if (!workspace.showTab) return null

  const completedStages = [
    DECISION_STAGES.AWAITING_BORROWER,
    DECISION_STAGES.READY_DISBURSE,
    DECISION_STAGES.SERVICING,
  ].includes(workspace.stage)

  const showOfficerAction =
    !completedStages &&
    activeAction === DECISION_ACTIONS.RECOMMEND &&
    workspace.perms.recommend

  const showOfficerWaiting =
    !completedStages &&
    workspace.stage === DECISION_STAGES.OFFICER_RECOMMEND &&
    workspace.completed.recommendation &&
    !workspace.perms.recommend

  const showReferralAction =
    !completedStages &&
    (activeAction === DECISION_ACTIONS.REFER ||
      (workspace.stage === DECISION_STAGES.MD_REFERRAL && workspace.completed.referral)) &&
    (canRefer || workspace.completed.referral)

  const showCommitteeAction =
    !completedStages &&
    workspace.stage === DECISION_STAGES.COMMITTEE &&
    [
      DECISION_ACTIONS.GOVERNANCE,
      DECISION_ACTIONS.CONDITIONS,
      DECISION_ACTIONS.APPROVE,
      DECISION_ACTIONS.REJECT,
    ].includes(activeAction)

  // MD and committee decide on the officer's work: show them the facts first.
  const showBrief =
    Boolean(brief) &&
    !completedStages &&
    [DECISION_STAGES.MD_REFERRAL, DECISION_STAGES.COMMITTEE].includes(workspace.stage) &&
    (workspace.perms.refer || workspace.perms.governance || workspace.perms.approve || workspace.perms.reject)

  return (
    <div className="space-y-4">
      <DecisionStageSummary
        loan={loan}
        creditReview={creditReview}
        scoringSummary={scoringSummary}
        title={workspace.nextStepTitle}
        body={workspace.nextStepBody}
      />

      {showBrief ? <MdDecisionBrief loan={loan} brief={brief} scoringHref={scoringHref} /> : null}

      {showSwitcher ? (
        <div className="flex flex-wrap gap-2">
          {workspace.availableActions.map((action) => {
            const active = action === activeAction
            return (
              <button
                key={action}
                type="button"
                onClick={() => setSelectedAction(action)}
                className={`rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${
                  active
                    ? 'border-[#0F6B4F] bg-[#E9F8EF] text-[#073D2D]'
                    : 'border-[#DDE4DF] bg-white text-[#5C6B64] hover:bg-[#F7F9F8]'
                }`}
              >
                {decisionActionLabel(action)}
              </button>
            )
          })}
        </div>
      ) : null}

      {workspace.stage === DECISION_STAGES.AWAITING_INFO ? (
        <DecisionNextStep
          tone="warning"
          title={workspace.nextStepTitle}
          body={workspace.nextStepBody}
        />
      ) : null}

      {completedStages ? (
        <CompletedDecisionSummary
          loan={loan}
          reviews={reviews}
          governanceDecisions={governanceDecisions}
          nextStepTitle={workspace.nextStepTitle}
          nextStepBody={workspace.nextStepBody}
        />
      ) : null}

      {workspace.stage === DECISION_STAGES.READY_DISBURSE && onOpenDisbursement ? (
        <div className="flex flex-wrap gap-2">
          <SecondaryButton type="button" onClick={onOpenDisbursement}>
            Open disbursement
          </SecondaryButton>
        </div>
      ) : null}

      {showOfficerAction ? (
        <OfficerRecommendationAction
          loan={loan}
          loanId={loanId}
          canAppraiseSecurity={canAppraiseSecurity}
          creditReview={creditReview}
          recommend={recommend}
          setRecommend={setRecommend}
          busy={busy}
          scoringCompleted={scoringCompleted}
          scoringStale={scoringStale}
          scoringHref={scoringHref}
          hasActiveRecommendation={hasActiveRecommendation && !staleRecommendation}
          staleRecommendation={staleRecommendation}
          checklist={brief?.checklist || null}
          onMissingChecklist={onMissingChecklist}
          onSubmit={onRecommend}
        />
      ) : null}

      {showOfficerWaiting ? (
        <DecisionNextStep title={workspace.nextStepTitle} body={workspace.nextStepBody} />
      ) : null}

      {showReferralAction ? (
        <ManagingDirectorReferralAction
          committeeReferral={committeeReferral}
          creditReview={creditReview}
          canRefer={Boolean(canRefer && !committeeReferral && activeAction === DECISION_ACTIONS.REFER)}
          pending={workspace.pending}
          notes={committeeNotes}
          onNotesChange={setCommitteeNotes}
          busy={busy}
          onRefer={onRefer}
        />
      ) : null}

      {canRefer && workspace.pending && workspace.completed.recommendation ? (
        <ReturnToOfficer key={loanId} busy={busy} onReturn={onReturn} />
      ) : (
        <ActionFeedback action="return-to-officer" />
      )}

      {showCommitteeAction ? (
        <CommitteeDecisionAction
          activeAction={activeAction}
          loan={loan}
          loanId={loanId}
          documents={documents}
          conditions={conditions}
          governanceDecisions={governanceDecisions}
          approvalAuthority={approvalAuthority}
          creditReview={creditReview}
          committeeReferral={committeeReferral}
          approve={approve}
          setApprove={setApprove}
          rejectForm={rejectForm}
          setRejectForm={setRejectForm}
          busy={busy}
          lockApproveTerms={lockApproveTerms}
          assessment={assessment}
          canCreateConditions={canCreateConditions}
          canUpdateConditions={canUpdateConditions}
          canConfirmGuarantee={canConfirmGuarantee}
          canRecordGovernance={canRecordGovernance}
          canApproveLoan={canApproveLoan}
          canRejectLoan={canRejectLoan}
          canAppraiseSecurity={canAppraiseSecurity}
          ratiosHref={scoringHref}
          onCreateCondition={onCreateCondition}
          onUpdateCondition={onUpdateCondition}
          onConfirmGuarantee={onConfirmGuarantee}
          onCreateGovernance={onCreateGovernance}
          onApprove={onApprove}
          onReject={onReject}
        />
      ) : null}

      {(String(loan?.status || '').toUpperCase() === 'OFFERED' ||
        String(loan?.status || '').toUpperCase() === 'READY_TO_DISBURSE') &&
      completedStages ? (
        <OfferEvidenceSection
          agreement={agreement}
          keyFacts={keyFacts}
          currency={loan.currency || 'RWF'}
        />
      ) : null}
    </div>
  )
}

export { getDecisionWorkspace }
