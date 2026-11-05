/**
 * Decision tab presentation helper — wraps pure core with live permission helpers.
 */
import {
  canApprove,
  canCreateConditions,
  canDisburse,
  canRecommend,
  canRecordGovernance,
  canReferToCommittee,
  canReject,
  canUpdateConditions,
  canConfirmGuarantee,
  canViewLoanFinancials,
} from '../auth/roles'
import {
  DECISION_ACTIONS,
  DECISION_STAGES,
  decisionActionLabel,
  resolveDecisionWorkspace,
} from './decisionWorkspaceCore'

export {
  DECISION_ACTIONS,
  DECISION_STAGES,
  decisionActionLabel,
  resolveDecisionWorkspace,
}

export function getDecisionWorkspace({
  loan,
  user,
  creditReview = null,
  committeeReferral = null,
  governanceDecisions = [],
  approvalAuthority = null,
} = {}) {
  const perms = {
    recommend: canRecommend(user),
    refer: canReferToCommittee(user),
    governance: canRecordGovernance(user),
    approve: canApprove(user),
    reject: canReject(user),
    conditions: canCreateConditions(user) || canUpdateConditions(user) || canConfirmGuarantee(user),
    disburse: canDisburse(user),
    financials: canViewLoanFinancials(user),
  }

  return resolveDecisionWorkspace({
    loan,
    perms,
    creditReview,
    committeeReferral,
    governanceDecisions,
    approvalAuthority,
  })
}
