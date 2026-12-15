/**
 * Pure decision-stage presentation resolver (no auth imports — safe for Node tests).
 */

export const DECISION_STAGES = {
  OFFICER_RECOMMEND: 'OFFICER_RECOMMEND',
  MD_REFERRAL: 'MD_REFERRAL',
  COMMITTEE: 'COMMITTEE',
  AWAITING_BORROWER: 'AWAITING_BORROWER',
  READY_DISBURSE: 'READY_DISBURSE',
  SERVICING: 'SERVICING',
  AWAITING_INFO: 'AWAITING_INFO',
  READ_ONLY: 'READ_ONLY',
  HIDDEN: 'HIDDEN',
}

export const DECISION_ACTIONS = {
  RECOMMEND: 'RECOMMEND',
  REFER: 'REFER',
  GOVERNANCE: 'GOVERNANCE',
  CONDITIONS: 'CONDITIONS',
  APPROVE: 'APPROVE',
  REJECT: 'REJECT',
  VIEW_OUTCOME: 'VIEW_OUTCOME',
  GO_DISBURSE: 'GO_DISBURSE',
}

function recommendationIsStale(loan) {
  if (!loan) return false
  const flag = loan.recommendationStale ?? loan.currentRecommendationStale ?? loan.creditRecommendationStale
  if (flag === true) return true
  const status = String(
    loan.currentRecommendationStatus || loan.recommendationStatus || loan.currentRecommendation?.status || '',
  ).toUpperCase()
  return status.includes('STALE')
}

function hasRecommendationRecord(loan, creditReview) {
  return Boolean(
    loan?.currentRecommendation ||
      creditReview ||
      loan?.currentRecommendationStatus ||
      loan?.creditRecommendation,
  )
}

function hasGovernance(governanceDecisions) {
  return Array.isArray(governanceDecisions) && governanceDecisions.length > 0
}

function emptyHidden(approvalAuthority = null) {
  return {
    showTab: false,
    stage: DECISION_STAGES.HIDDEN,
    primaryAction: null,
    availableActions: [],
    nextStepTitle: '',
    nextStepBody: '',
    completed: {
      recommendation: false,
      referral: false,
      governance: false,
      offered: false,
      declined: false,
    },
    staleRecommendation: false,
    pending: false,
    perms: {
      recommend: false,
      refer: false,
      governance: false,
      approve: false,
      reject: false,
      conditions: false,
      disburse: false,
      financials: false,
    },
    approvalAuthority,
  }
}

export function resolveDecisionWorkspace({
  loan,
  perms,
  creditReview = null,
  committeeReferral = null,
  governanceDecisions = [],
  approvalAuthority = null,
} = {}) {
  const status = String(loan?.status || '').toUpperCase()
  const pending = status === 'PENDING'
  const awaitingInfo = status === 'AWAITING_BORROWER_INFORMATION'
  const offered = status === 'OFFERED'
  const readyToDisburse = status === 'READY_TO_DISBURSE'
  const onBook = ['DISBURSED', 'ACTIVE', 'OVERDUE', 'PAID', 'DEFAULTED'].includes(status)
  const declined =
    String(loan?.creditDecision || loan?.decision || '').toUpperCase().includes('DECLIN') ||
    String(loan?.status || '').toUpperCase() === 'REJECTED'

  const caps = {
    recommend: Boolean(perms?.recommend),
    refer: Boolean(perms?.refer),
    governance: Boolean(perms?.governance),
    approve: Boolean(perms?.approve),
    reject: Boolean(perms?.reject),
    conditions: Boolean(perms?.conditions),
    disburse: Boolean(perms?.disburse),
    financials: Boolean(perms?.financials),
  }

  const hasAnyDecisionPerm =
    caps.recommend || caps.refer || caps.governance || caps.approve || caps.reject || caps.conditions

  if (!hasAnyDecisionPerm) {
    return emptyHidden(approvalAuthority)
  }

  const staleRecommendation = recommendationIsStale(loan)
  const recommendationDone = hasRecommendationRecord(loan, creditReview) && !staleRecommendation
  const referralDone = Boolean(committeeReferral)
  const governanceDone = hasGovernance(governanceDecisions)

  const completed = {
    recommendation: recommendationDone,
    referral: referralDone,
    governance: governanceDone,
    offered,
    declined,
  }

  let stage = DECISION_STAGES.READ_ONLY
  let primaryAction = DECISION_ACTIONS.VIEW_OUTCOME
  let nextStepTitle = 'Decision status'
  let nextStepBody = 'Review the current decision outcome for this file.'
  const availableActions = []

  if (awaitingInfo) {
    stage = DECISION_STAGES.AWAITING_INFO
    primaryAction = null
    nextStepTitle = 'Awaiting borrower information'
    nextStepBody = 'Decision actions pause until the open information request is resolved.'
  } else if (offered) {
    stage = DECISION_STAGES.AWAITING_BORROWER
    primaryAction = DECISION_ACTIONS.VIEW_OUTCOME
    nextStepTitle = 'Offer issued — awaiting borrower response'
    nextStepBody = 'The borrower must accept or decline in their portal. Staff cannot accept on their behalf.'
  } else if (readyToDisburse) {
    stage = DECISION_STAGES.READY_DISBURSE
    primaryAction = caps.disburse ? DECISION_ACTIONS.GO_DISBURSE : DECISION_ACTIONS.VIEW_OUTCOME
    nextStepTitle = 'Offer accepted — awaiting disbursement'
    nextStepBody = 'Decision is complete. Confirm payout on the Disbursement tab after the payment is done.'
    if (caps.disburse) availableActions.push(DECISION_ACTIONS.GO_DISBURSE)
  } else if (onBook || declined) {
    stage = DECISION_STAGES.SERVICING
    primaryAction = DECISION_ACTIONS.VIEW_OUTCOME
    nextStepTitle = declined ? 'Application declined' : 'Decision complete — loan servicing'
    nextStepBody = declined
      ? 'Final decline is on record. No further decision actions on this file.'
      : 'Credit decision is complete. Use Financials / Repayments for servicing work.'
  } else if (pending) {
    if (!recommendationDone && caps.recommend) {
      stage = DECISION_STAGES.OFFICER_RECOMMEND
      primaryAction = DECISION_ACTIONS.RECOMMEND
      availableActions.push(DECISION_ACTIONS.RECOMMEND)
      nextStepTitle = staleRecommendation
        ? 'Recommendation is stale — submit again'
        : 'Action required: submit credit recommendation'
      nextStepBody = staleRecommendation
        ? 'An information request made the earlier recommendation stale. Submit a fresh recommendation.'
        : 'Review the file, then submit your recommendation. This is not a final approval.'
    } else if (recommendationDone && !referralDone && caps.refer) {
      stage = DECISION_STAGES.MD_REFERRAL
      primaryAction = DECISION_ACTIONS.REFER
      availableActions.push(DECISION_ACTIONS.REFER)
      nextStepTitle = 'Action required: refer to credit committee'
      nextStepBody = 'Review the officer recommendation, then refer this file to the credit committee.'
    } else if (
      recommendationDone &&
      !referralDone &&
      !caps.refer &&
      (caps.governance || caps.approve || caps.reject || caps.conditions)
    ) {
      // Committee work is only valid on a referred file (recommend → refer → evidence → decide).
      stage = DECISION_STAGES.MD_REFERRAL
      primaryAction = null
      nextStepTitle = 'Awaiting MD referral'
      nextStepBody =
        'The loan officer has recommended this file. The managing director must refer it to the credit committee before evidence or a final decision can be recorded.'
    } else if (
      recommendationDone &&
      referralDone &&
      (caps.governance || caps.approve || caps.reject || caps.conditions)
    ) {
      stage = DECISION_STAGES.COMMITTEE
      // One current task only — completed steps are not offered again.
      if (caps.governance && !governanceDone) {
        primaryAction = DECISION_ACTIONS.GOVERNANCE
        availableActions.push(DECISION_ACTIONS.GOVERNANCE)
        nextStepTitle = 'Action required: record governance evidence'
        nextStepBody =
          'Record the offline committee/board decision evidence. This does not approve the loan by itself.'
      } else if (caps.approve || caps.reject) {
        primaryAction = caps.approve ? DECISION_ACTIONS.APPROVE : DECISION_ACTIONS.REJECT
        // Approve + decline are one final-decision panel; expose a single primary action.
        availableActions.push(primaryAction)
        nextStepTitle = 'Action required: final credit decision'
        nextStepBody = governanceDone
          ? 'Governance evidence is on file. Approve and issue an offer, or decline the application.'
          : 'Final decision controls are available when your authority and evidence requirements allow.'
      } else if (caps.conditions) {
        primaryAction = DECISION_ACTIONS.CONDITIONS
        availableActions.push(DECISION_ACTIONS.CONDITIONS)
        nextStepTitle = 'Manage approval conditions'
        nextStepBody = 'Update or confirm conditions for this file.'
      }
    } else if (recommendationDone && !referralDone && !caps.refer) {
      stage = DECISION_STAGES.OFFICER_RECOMMEND
      primaryAction = null
      nextStepTitle = 'Recommendation submitted — awaiting MD referral'
      nextStepBody =
        'Next, the managing director reviews your recommendation and refers the file to the credit committee. You have nothing to do unless the file is returned.'
    } else if (recommendationDone && referralDone && !caps.governance && !caps.approve && !caps.reject) {
      stage = DECISION_STAGES.MD_REFERRAL
      primaryAction = null
      nextStepTitle = 'Referred to credit committee — awaiting committee action'
      nextStepBody = 'Committee members record governance evidence and make the final decision.'
    } else if (!recommendationDone && !caps.recommend) {
      stage = DECISION_STAGES.READ_ONLY
      primaryAction = null
      nextStepTitle = 'Awaiting loan officer recommendation'
      nextStepBody = 'A loan officer must submit a credit recommendation before referral or final decision.'
    }
  }

  if (pending && caps.refer && recommendationDone && !referralDone && !availableActions.includes(DECISION_ACTIONS.REFER)) {
    availableActions.push(DECISION_ACTIONS.REFER)
  }
  if (
    pending &&
    caps.recommend &&
    (!recommendationDone || staleRecommendation) &&
    !availableActions.includes(DECISION_ACTIONS.RECOMMEND)
  ) {
    availableActions.push(DECISION_ACTIONS.RECOMMEND)
  }

  return {
    showTab: true,
    stage,
    primaryAction,
    availableActions: [...new Set(availableActions)],
    nextStepTitle,
    nextStepBody,
    completed,
    staleRecommendation,
    pending,
    perms: caps,
    approvalAuthority,
  }
}

export function decisionActionLabel(action) {
  switch (action) {
    case DECISION_ACTIONS.RECOMMEND:
      return 'Credit recommendation'
    case DECISION_ACTIONS.REFER:
      return 'Refer to committee'
    case DECISION_ACTIONS.GOVERNANCE:
      return 'Governance evidence'
    case DECISION_ACTIONS.CONDITIONS:
      return 'Conditions'
    case DECISION_ACTIONS.APPROVE:
      return 'Approve and offer'
    case DECISION_ACTIONS.REJECT:
      return 'Decline application'
    case DECISION_ACTIONS.GO_DISBURSE:
      return 'Open disbursement'
    case DECISION_ACTIONS.VIEW_OUTCOME:
      return 'Decision outcome'
    default:
      return 'Decision'
  }
}
