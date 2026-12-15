import { useEffect, useMemo, useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  humanizeIdentifier,
  isUncertainMutationError,
  messageFromError,
  userMessageFromError,
} from '../../api/errors'
import { pageContent } from '../../api/query'
import { useAuth } from '../../auth/AuthContext'
import {
  canAppraiseSecurity,
  canApprove,
  canConfirmGuarantee,
  canCreateConditions,
  canDefer,
  canDisburse,
  canPatchDocuments,
  canRecommend,
  canRecordCrb,
  canRecordGovernance,
  canRecordRepayment,
  canReferToCommittee,
  canReject,
  canUpdateConditions,
  canUploadStaffLoanDocument,
  canViewAllLoans,
} from '../../auth/roles'
import { getRatiosAppraisal } from '../../services/ratiosService'
import {
  formatFraction,
  isResultStale,
  RECOMMENDATION_LABELS,
} from '../../components/staff/review/ratiosForm'
import { getDecisionWorkspace } from '../../utils/decisionWorkspace'
import StaffDecisionWorkspace from '../../components/staff/review/decision/StaffDecisionWorkspace'
import { DISBURSEMENT_METHOD_LABELS, REPAYABLE_STATUSES } from '../../constants/lending'
import {
  approveLoan,
  cancelInformationRequest,
  confirmGuaranteeExecution,
  createInformationRequest,
  createLoanCondition,
  createGovernanceDecision,
  disburseLoan,
  getAdminLoan,
  getAdminLoanAgreement,
  getAdminLoanAssessment,
  getAdminLoanKeyFacts,
  getAdminLoanSchedule,
  getApprovalAuthority,
  getAppraisalChecklist,
  getCommitteeReferral,
  getDisbursementReadiness,
  listAdminInformationRequests,
  listAdminLoanDocuments,
  listAdminLoanReviews,
  listCollateralAssessments,
  listGovernanceDecisions,
  listGuarantorAssessments,
  listLoanConditions,
  referLoanToCommittee,
  resolveInformationRequest,
  returnInformationRequest,
  updateLoanCondition,
  updateCollateralAssessment,
  updateGuarantorAssessment,
  getAdminRepaymentHistory,
  recordLoanRepayment,
  uploadAdminLoanDocument,
  getUnderwriting,
  openAdminLoanDocument,
  recommendLoan,
  rejectLoan,
  submitStaffInformationResponse,
  updateAdminLoanCrb,
  updateAppraisalChecklist,
  updateDocumentStatus,
} from '../../services/adminLendingService'
import { formatDate, formatDateTime, formatMoney } from '../../utils/money'
import { buildDecisionBrief } from '../../utils/decisionBrief'
import {
  composeRecommendationNotes,
  validateRecommendationRationale,
} from '../../utils/recommendationRationale'
import { findDuplicateDocuments } from '../../utils/documentIntegrity'
import { payoutDetails } from '../../utils/payoutDetails'
import { applyOptionToRecommendation } from '../../utils/termSuggestions'
import {
  Alert,
  Card,
  DefinitionList,
  Field,
  LoadingScreen,
  PrimaryButton,
  SecondaryButton,
  inputClass,
  textareaClass,
} from '../../components/portal/ui'
import LoanChangedNotice from '../../components/staff/review/LoanChangedNotice'
import { ActionFeedback, ActionFeedbackProvider } from '../../components/staff/review/ActionFeedback'
import ConfirmDialog from '../../components/portal/ConfirmDialog'
import AppraisalChecklistPanel from '../../components/staff/review/AppraisalChecklistPanel'
import BankSelect from '../../components/staff/review/BankSelect'
import ApplicationReadinessPanel from '../../components/staff/review/ApplicationReadinessPanel'
import { BackendReadinessBanner } from '../../components/staff/review/ApiContractPanels'
import DocumentsSection from '../../components/staff/review/DocumentsSection'
import InformationRequestsPanel from '../../components/staff/review/InformationRequestsPanel'
import FinancialAssessmentSection from '../../components/staff/review/FinancialAssessmentSection'
import ApplicationHero from '../../components/staff/review/ApplicationHero'
import OverviewSection from '../../components/staff/review/OverviewSection'
import { buildOfficerAttentionItems } from '../../utils/officerAttention'
import PreDisbursementChecklist, {
  buildPreDisbursementChecklist,
} from '../../components/staff/review/PreDisbursementChecklist'
import ReviewTabs from '../../components/staff/review/ReviewTabs'
import SecuritySection from '../../components/staff/review/SecuritySection'
import StaffKycStatusCard from '../../components/staff/review/StaffKycStatusCard'
import { BYPASS_KYC } from '../../constants/featureFlags'
import UnderwritingSection from '../../components/staff/review/UnderwritingSection'
import StaffRepaymentPanel from '../../components/staff/review/StaffRepaymentPanel'
import DecisionTimeline from '../../components/staff/review/DecisionTimeline'

const DISBURSEMENT_WARNING =
  'Confirm that the payment has already been completed before recording the loan as disbursed.'

const EXTRAS_STATUSES = new Set([
  'OFFERED',
  'READY_TO_DISBURSE',
  'DISBURSED',
  'ACTIVE',
  'OVERDUE',
  'PAID',
  'DEFAULTED',
])

function latestCreditReview(reviews) {
  const list = Array.isArray(reviews) ? [...reviews] : []
  if (!list.length) return null
  const scored = list.map((item, index) => {
    const type = String(item.reviewType || item.type || '').toUpperCase()
    const rec = String(item.recommendation || item.decision || '').toUpperCase()
    let rank = 0
    if (type === 'CREDIT_REVIEW' || type.includes('RECOMMEND')) rank += 4
    if (rec.includes('RECOMMEND') || rec.includes('APPROVAL') || rec.includes('DECLINE')) rank += 2
    if (item.id) rank += 1
    const at = Date.parse(item.createdAt || item.reviewedAt || '') || index
    return { item, rank, at }
  })
  scored.sort((a, b) => b.rank - a.rank || b.at - a.at)
  return scored[0]?.item || null
}

function referredTermsFrom(referral, review) {
  const source = referral && typeof referral === 'object' ? referral : {}
  const rec = review && typeof review === 'object' ? review : {}
  const nested = source.terms || source.proposedTerms || source.recommendedTerms || {}
  return {
    approvedAmount:
      source.recommendedAmount ?? source.amount ?? nested.recommendedAmount ?? rec.recommendedAmount ?? '',
    interestRate:
      source.recommendedInterestRate ??
      source.interestRate ??
      nested.recommendedInterestRate ??
      rec.recommendedInterestRate ??
      '',
    tenureMonths:
      source.recommendedTenureMonths ??
      source.tenureMonths ??
      nested.recommendedTenureMonths ??
      rec.recommendedTenureMonths ??
      '',
    repaymentFrequency:
      source.recommendedRepaymentFrequency ??
      source.repaymentFrequency ??
      nested.recommendedRepaymentFrequency ??
      rec.recommendedRepaymentFrequency ??
      'MONTHLY',
  }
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

export default function StaffApplicationDetail() {
  const { loanId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [loan, setLoan] = useState(null)
  const [documents, setDocuments] = useState([])
  const [assessment, setAssessment] = useState(null)
  const [reviews, setReviews] = useState([])
  const [agreement, setAgreement] = useState(null)
  const [keyFacts, setKeyFacts] = useState(null)
  const [schedule, setSchedule] = useState([])
  const [conditions, setConditions] = useState([])
  const [collateralAssessments, setCollateralAssessments] = useState([])
  const [guarantorAssessments, setGuarantorAssessments] = useState([])
  const [governanceDecisions, setGovernanceDecisions] = useState([])
  const [approvalAuthority, setApprovalAuthority] = useState(null)
  const [disbursementReadiness, setDisbursementReadiness] = useState(null)
  const [underwriting, setUnderwriting] = useState(null)
  const [informationRequests, setInformationRequests] = useState([])
  const [committeeReferral, setCommitteeReferral] = useState(null)
  const [appraisalChecklist, setAppraisalChecklist] = useState(null)
  const [repaymentHistory, setRepaymentHistory] = useState([])
  const [scoringView, setScoringView] = useState(null)
  const [error, setError] = useState('')
  const [actionFeedback, setActionFeedback] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [tab, setTab] = useState('overview')
  const openTab = (nextTab, _anchor = null) => {
    setTab(nextTab)
  }
  const [committeeNotes, setCommitteeNotes] = useState('')
  const [recommend, setRecommend] = useState({
    recommendation: 'RECOMMEND_APPROVAL',
    notes: '',
    recommendedAmount: '',
    recommendedInterestRate: '',
    recommendedTenureMonths: '',
    recommendedRepaymentFrequency: 'MONTHLY',
  })
  const [approve, setApprove] = useState({
    decision: 'APPROVED',
    notes: '',
    approvedAmount: '',
    interestRate: '',
    tenureMonths: '',
    repaymentFrequency: 'MONTHLY',
    governanceDecisionReference: '',
    governanceMeetingReference: '',
    governanceDecisionDate: '',
    governanceEvidenceDocumentId: '',
    conditionType: 'INSURANCE',
    conditionDescription: '',
    conditions: [],
  })
  const [rejectForm, setRejectForm] = useState({
    notes: '',
    reasonCategory: '',
    borrowerMessage: '',
  })
  const [disburse, setDisburse] = useState({
    method: '',
    bankName: '',
    transactionReference: '',
    externalPaidAt: '',
    destinationAccountMasked: '',
    notes: '',
  })
  const [disburseToConfirm, setDisburseToConfirm] = useState(null)

  const applyCore = (nextLoan, docsResult, assessmentResult, reviewsResult) => {
    setLoan(nextLoan)
    if (docsResult.status === 'fulfilled') setDocuments(Array.isArray(docsResult.value) ? docsResult.value : [])
    if (assessmentResult.status === 'fulfilled') setAssessment(assessmentResult.value)
    if (reviewsResult.status === 'fulfilled') setReviews(Array.isArray(reviewsResult.value) ? reviewsResult.value : [])

    setApprove((current) => ({
      ...current,
      approvedAmount: current.approvedAmount || nextLoan.requestedAmount || '',
      tenureMonths: current.tenureMonths || nextLoan.requestedTenureMonths || '',
    }))
    setRecommend((current) => ({
      ...current,
      recommendedAmount: current.recommendedAmount || nextLoan.requestedAmount || '',
      recommendedTenureMonths: current.recommendedTenureMonths || nextLoan.requestedTenureMonths || '',
    }))
  }

  const loadReviewExtras = async () => {
    const extras = await Promise.allSettled([
      listLoanConditions(loanId),
      listCollateralAssessments(loanId),
      listGuarantorAssessments(loanId),
      listGovernanceDecisions(loanId),
      getApprovalAuthority(loanId),
      getUnderwriting(loanId),
      listAdminInformationRequests(loanId),
      getCommitteeReferral(loanId),
      getAppraisalChecklist(loanId),
    ])
    if (extras[0].status === 'fulfilled') setConditions(extras[0].value)
    else setConditions([])
    if (extras[1].status === 'fulfilled') setCollateralAssessments(extras[1].value)
    else setCollateralAssessments([])
    if (extras[2].status === 'fulfilled') setGuarantorAssessments(extras[2].value)
    else setGuarantorAssessments([])
    if (extras[3].status === 'fulfilled') setGovernanceDecisions(extras[3].value)
    else setGovernanceDecisions([])
    if (extras[4].status === 'fulfilled') setApprovalAuthority(extras[4].value)
    else setApprovalAuthority(null)
    if (extras[5].status === 'fulfilled') setUnderwriting(extras[5].value)
    else setUnderwriting(null)
    if (extras[6].status === 'fulfilled') setInformationRequests(extras[6].value)
    else setInformationRequests([])
    if (extras[7].status === 'fulfilled') setCommitteeReferral(extras[7].value)
    else setCommitteeReferral(null)
    if (extras[8].status === 'fulfilled') setAppraisalChecklist(extras[8].value)
    else setAppraisalChecklist(null)

    // RATIOS is readable only with APPRAISE_LOAN_SECURITY; don't call it for other roles.
    if (!canAppraiseSecurity(user)) {
      setScoringView(null)
      return
    }
    try {
      const scoring = await getRatiosAppraisal(loanId)
      setScoringView(scoring || null)
    } catch {
      setScoringView(null)
    }
  }

  const loadExtras = async (status) => {
    if (!EXTRAS_STATUSES.has(status)) {
      setAgreement(null)
      setKeyFacts(null)
      setSchedule([])
      setDisbursementReadiness(null)
      setRepaymentHistory([])
      return
    }
    const extras = await Promise.allSettled([
      getAdminLoanAgreement(loanId),
      getAdminLoanKeyFacts(loanId),
      getAdminLoanSchedule(loanId),
      status === 'READY_TO_DISBURSE' || status === 'DISBURSED'
        ? getDisbursementReadiness(loanId)
        : Promise.resolve(null),
      REPAYABLE_STATUSES.includes(status) || status === 'PAID'
        ? getAdminRepaymentHistory(loanId)
        : Promise.resolve([]),
    ])
    if (extras[0].status === 'fulfilled') setAgreement(extras[0].value)
    else setAgreement(null)
    if (extras[1].status === 'fulfilled') setKeyFacts(extras[1].value)
    else setKeyFacts(null)
    if (extras[2].status === 'fulfilled') setSchedule(Array.isArray(extras[2].value) ? extras[2].value : [])
    else setSchedule([])
    if (extras[3].status === 'fulfilled') setDisbursementReadiness(extras[3].value)
    else setDisbursementReadiness(null)
    if (extras[4].status === 'fulfilled') {
      const history = extras[4].value
      setRepaymentHistory(Array.isArray(history) ? history : Array.isArray(history?.content) ? history.content : [])
    } else setRepaymentHistory([])
  }

  const load = async () => {
    const [loanResult, docsResult, assessmentResult, reviewsResult] = await Promise.allSettled([
      getAdminLoan(loanId),
      listAdminLoanDocuments(loanId),
      getAdminLoanAssessment(loanId),
      listAdminLoanReviews(loanId),
    ])
    if (loanResult.status === 'rejected') throw loanResult.reason
    const nextLoan = loanResult.value
    applyCore(nextLoan, docsResult, assessmentResult, reviewsResult)
    await Promise.all([loadReviewExtras(), loadExtras(nextLoan.status)])
  }

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    setLoan(null)
    setTab('overview')

    async function boot() {
      try {
        const [loanResult, docsResult, assessmentResult, reviewsResult] = await Promise.allSettled([
          getAdminLoan(loanId),
          listAdminLoanDocuments(loanId),
          getAdminLoanAssessment(loanId),
          listAdminLoanReviews(loanId),
        ])
        if (cancelled) return
        if (loanResult.status === 'rejected') throw loanResult.reason
        applyCore(loanResult.value, docsResult, assessmentResult, reviewsResult)
        setLoading(false)
        loadReviewExtras().catch(() => {})
        loadExtras(loanResult.value.status).catch(() => {})
      } catch (err) {
        if (!cancelled) {
          setError(messageFromError(err, 'Could not load this application.'))
          setLoading(false)
        }
      }
    }

    boot()
    return () => {
      cancelled = true
    }
  }, [loanId])

  // "Recommend these terms" on the scoring screen: fill the recommendation form once and open it.
  const suggestedOption = location.state?.recommendOption
  useEffect(() => {
    if (!suggestedOption || suggestedOption.loanId !== loanId) return
    setRecommend((current) => applyOptionToRecommendation(current, suggestedOption))
    setTab('decision')
    navigate(location.pathname, { replace: true, state: null })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suggestedOption, loanId])

  useEffect(() => {
    if (!loan || loan.status !== 'PENDING') return
    const terms = referredTermsFrom(committeeReferral, latestCreditReview(reviews))
    // A referred term of 0 (e.g. a 0% rate) is a real value: keep it rather than treating it as empty.
    const pick = (value, fallback) => (value === '' || value == null ? fallback : value)
    setApprove((current) => ({
      ...current,
      approvedAmount: pick(terms.approvedAmount, current.approvedAmount),
      interestRate: pick(terms.interestRate, current.interestRate),
      tenureMonths: pick(terms.tenureMonths, current.tenureMonths),
      repaymentFrequency: pick(terms.repaymentFrequency, current.repaymentFrequency),
    }))
  }, [committeeReferral, reviews, loan?.id, loan?.status])

  const run = async (label, action, successMessage) => {
    setBusy(label)
    setActionFeedback(null)
    try {
      await action()
      await load()
      if (successMessage) {
        setActionFeedback({ action: label, tone: 'success', text: successMessage })
      }
      return true
    } catch (err) {
      const text = userMessageFromError(err)
      setActionFeedback({ action: label, tone: 'error', text })
      if (isUncertainMutationError(err)) {
        try {
          await load()
        } catch {
          /* reconcile best-effort */
        }
      }
      return false
    } finally {
      setBusy('')
    }
  }

  const payTo = loan?.application?.loanRequest || {}
  const payout = payoutDetails(disburse, payTo)
  const paidByBank = payout.method === 'BANK_TRANSFER'
  const formComplete = Boolean(
    payout.complete && disburse.transactionReference?.trim() && disburse.externalPaidAt,
  )
  const currentUserId = user?.id || user?.userId || null

  const disburseChecklist = useMemo(
    () =>
      buildPreDisbursementChecklist({
        loan,
        agreement,
        keyFacts,
        schedule,
        formComplete,
        currentUserId,
      }),
    [loan, agreement, keyFacts, schedule, formComplete, currentUserId],
  )

  const serverReady = disbursementReadiness?.ready === true
  const serverReadyForActor = disbursementReadiness?.readyForCurrentActor === true
  const anotherActorMustConfirm = serverReady && disbursementReadiness?.readyForCurrentActor === false
  const canConfirmDisburse = formComplete && serverReadyForActor && !disburseChecklist.sameActor

  if (!canViewAllLoans(user)) return <Navigate to="/staff/dashboard" replace />
  if (loading) return <LoadingScreen label="Loading application" />
  if (!loan) return <Alert>{error || 'Application not found.'}</Alert>

  const pending = loan.status === 'PENDING'
  const readyToDisburse = loan.status === 'READY_TO_DISBURSE'
  const showDisbursementTab = readyToDisburse || Boolean(loan.disbursement) || loan.status === 'DISBURSED'
  const showRepaymentTab =
    REPAYABLE_STATUSES.includes(loan.status) || loan.status === 'PAID' || schedule.length > 0
  const canUseRatios = canAppraiseSecurity(user)
  const creditReview = latestCreditReview(reviews)
  const lockApproveTerms = Boolean(committeeReferral || creditReview?.recommendedAmount)
  const staleRecommendation = recommendationIsStale(loan)
  const scoringHref = canUseRatios ? `/staff/credit-scoring/${loanId}` : null
  const latestScoring = scoringView?.latestResult ?? null
  const scoringCompleted = Boolean(latestScoring?.result)
  const scoringStale = scoringCompleted ? isResultStale(scoringView, latestScoring) : false
  const hasActiveRecommendation = Boolean(loan.currentRecommendation || creditReview) && !staleRecommendation
  const scoringSummaryText = scoringCompleted
    ? [
        latestScoring.result.gradeLabel ||
          (latestScoring.result.grade ? `Grade ${latestScoring.result.grade}` : null),
        latestScoring.result.totalScore != null
          ? `Score ${formatFraction(latestScoring.result.totalScore)}`
          : null,
        RECOMMENDATION_LABELS[latestScoring.result.recommendation] ||
          latestScoring.result.recommendation ||
          null,
        scoringStale ? 'Needs re-run' : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : null
  const decisionWorkspace = getDecisionWorkspace({
    loan,
    user,
    creditReview,
    committeeReferral,
    governanceDecisions,
    approvalAuthority,
  })
  const decisionBrief = buildDecisionBrief({
    loan,
    documents,
    checklist: appraisalChecklist,
    creditReview,
    committeeReferral,
    assessment,
    scoringSummary: scoringSummaryText,
    duplicateGroups: findDuplicateDocuments(documents),
  })
  const attentionItems = buildOfficerAttentionItems({
    loan,
    assessment,
    documents,
    scoringView,
    collateralAssessments,
    guarantorAssessments,
    creditReview,
    scoringHref,
    canRecordCrb: canRecordCrb(user),
    canPatchDocuments: canPatchDocuments(user),
    canAppraiseSecurity: canAppraiseSecurity(user),
    canRecommend: canRecommend(user),
    canUploadDocuments: canUploadStaffLoanDocument(user),
  })

  const hasActiveInformationRequest = pageContent(informationRequests).some((item) =>
    ['OPEN', 'RESPONDED'].includes(item.status),
  )

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'financial', label: 'Financial' },
    { id: 'security', label: 'Security' },
    { id: 'documents', label: 'Documents', badge: documents.length || undefined },
    { id: 'appraisal', label: 'Appraisal checklist' },
    { id: 'review', label: 'Review' },
    ...(decisionWorkspace.showTab ? [{ id: 'decision', label: 'Decision' }] : []),
    ...(showDisbursementTab ? [{ id: 'disbursement', label: 'Disbursement' }] : []),
    ...(showRepaymentTab ? [{ id: 'repayments', label: 'Repayments' }] : []),
  ]

  const activeTab = tabs.some((item) => item.id === tab) ? tab : 'overview'

  return (
    <ActionFeedbackProvider feedback={actionFeedback}>
    <div>
      <ApplicationHero
        loan={loan}
        loanId={loanId}
        assessment={assessment}
        scoringHref={scoringHref}
        canRecommend={canRecommend(user)}
        onOpenTab={openTab}
        attentionItems={attentionItems}
        workspace={decisionWorkspace}
        creditReview={creditReview}
      />
      <LoanChangedNotice
        loan={loan}
        documents={documents}
        reviews={reviews}
        paused={Boolean(busy)}
        onReload={load}
      />
      {error ? (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      ) : null}

      <div className="mb-5">
        <ReviewTabs tabs={tabs} activeId={activeTab} onChange={openTab} />
      </div>

      {activeTab === 'overview' ? (
        <div className="space-y-4">
          <OverviewSection loan={loan} reviews={reviews} assessment={assessment} />
          {!BYPASS_KYC ? <StaffKycStatusCard userId={loan.userId} /> : null}
        </div>
      ) : null}
      {activeTab === 'financial' ? (
        <div className="space-y-4">
          <div id="officer-financial" className="scroll-mt-24 space-y-4">
          <FinancialAssessmentSection
            loan={loan}
            assessment={assessment}
            canRecordCrb={canRecordCrb(user)}
            busy={busy}
            onRecordCrb={(payload) =>
              run('crb', () => updateAdminLoanCrb(loanId, payload), 'CRB check result saved.')
            }
          />
          </div>
          <UnderwritingSection underwriting={underwriting} assessment={assessment} />
        </div>
      ) : null}
      {activeTab === 'security' ? (
        <SecuritySection
          loan={loan}
          collateralAssessments={collateralAssessments}
          guarantorAssessments={guarantorAssessments}
          canAppraise={canAppraiseSecurity(user)}
          busy={busy}
          onSaveCollateralAssessment={(collateralId, payload) =>
            run(
              `collateral-${collateralId}`,
              () => updateCollateralAssessment(loanId, collateralId, payload),
              'Collateral appraisal saved.',
            )
          }
          onSaveGuarantorAssessment={(guarantorId, payload) =>
            run(
              `guarantor-${guarantorId}`,
              () => updateGuarantorAssessment(loanId, guarantorId, payload),
              'Guarantor appraisal saved.',
            )
          }
        />
      ) : null}
      {activeTab === 'documents' ? (
        <DocumentsSection
          loan={loan}
          documents={documents}
          scoringCompleted={scoringCompleted}
          canPatch={canPatchDocuments(user)}
          canUpload={canUploadStaffLoanDocument(user)}
          busy={busy}
          scoringHref={scoringHref}
          onUpload={(payload) =>
            run('upload-doc', () => uploadAdminLoanDocument(loanId, payload), 'Document uploaded for the borrower.')
          }
          onView={(doc) => openAdminLoanDocument(loanId, doc)}
          onVerify={(doc) =>
            run('doc', () => updateDocumentStatus(loanId, doc.id, { status: 'VERIFIED' }), 'Document verified.')
          }
          onVerifyMany={async (docs) => {
            const list = Array.isArray(docs) ? docs.filter((doc) => doc?.id) : []
            if (!list.length) return false
            setBusy('doc-bulk')
            setActionFeedback(null)
            try {
              const results = await Promise.allSettled(
                list.map((doc) => updateDocumentStatus(loanId, doc.id, { status: 'VERIFIED' })),
              )
              const failed = results.filter((item) => item.status === 'rejected')
              const verifiedCount = list.length - failed.length
              await load()
              if (verifiedCount === 0) {
                setActionFeedback({
                  action: 'doc-bulk',
                  tone: 'error',
                  text: userMessageFromError(failed[0]?.reason, 'Could not verify the selected documents.'),
                })
                return false
              }
              if (failed.length) {
                setActionFeedback({
                  action: 'doc-bulk',
                  tone: 'warning',
                  text: `${verifiedCount} verified, ${failed.length} failed. Select the remaining unverified files and try again.`,
                })
                return false
              }
              setActionFeedback({
                action: 'doc-bulk',
                tone: 'success',
                text: verifiedCount === 1 ? 'Document verified.' : `${verifiedCount} documents verified.`,
              })
              return true
            } catch (err) {
              setActionFeedback({
                action: 'doc-bulk',
                tone: 'error',
                text: userMessageFromError(err, 'Could not verify the selected documents.'),
              })
              try {
                await load()
              } catch {
                /* best-effort */
              }
              return false
            } finally {
              setBusy('')
            }
          }}
          onReject={(doc) =>
            run('doc', () => updateDocumentStatus(loanId, doc.id, { status: 'REJECTED' }), 'Document rejected.')
          }
        />
      ) : null}

      <div hidden={activeTab !== 'appraisal'}>
        <AppraisalChecklistPanel
          key={loanId}
          loanId={loanId}
          employmentStatus={loan.application?.employment?.employmentStatus}
          active={activeTab === 'appraisal'}
          canEdit={canRecommend(user)}
          hasActiveRequest={hasActiveInformationRequest}
          currentUserId={currentUserId}
          busy={busy}
          onSave={(payload) =>
            run('appraisal', () => updateAppraisalChecklist(loanId, payload), 'Appraisal checklist saved.')
          }
        />
      </div>

      {activeTab === 'review' ? (
        <div className="space-y-4">
          {pending ? (
            <ApplicationReadinessPanel loan={loan} assessment={assessment} documents={documents} />
          ) : null}

          <InformationRequestsPanel
            requests={informationRequests}
            documents={documents}
            canDefer={canDefer(user)}
            canStaffRespond={canUploadStaffLoanDocument(user)}
            busy={busy}
            onReload={() =>
              run('info-reload', async () => {
                const next = await listAdminInformationRequests(loanId)
                setInformationRequests(next)
              })
            }
            onCreate={(payload) =>
              run('info-create', async () => {
                await createInformationRequest(loanId, payload)
                setInformationRequests(await listAdminInformationRequests(loanId))
              }, 'Information request created.')
            }
            onStaffRespond={(requestId, payload) =>
              run(
                `info-staff-${requestId}`,
                async () => {
                  await submitStaffInformationResponse(loanId, requestId, payload)
                  setInformationRequests(await listAdminInformationRequests(loanId))
                },
                'Borrower response recorded.',
              )
            }
            onReturn={(requestId, payload) =>
              run(
                `info-return-${requestId}`,
                async () => {
                  await returnInformationRequest(loanId, requestId, payload)
                  setInformationRequests(await listAdminInformationRequests(loanId))
                },
                'Request returned to borrower.',
              )
            }
            onResolve={(requestId, payload) =>
              run(
                `info-resolve-${requestId}`,
                async () => {
                  await resolveInformationRequest(loanId, requestId, payload)
                  setInformationRequests(await listAdminInformationRequests(loanId))
                },
                'Information request resolved.',
              )
            }
            onCancel={(requestId, payload) =>
              run(
                `info-cancel-${requestId}`,
                async () => {
                  await cancelInformationRequest(loanId, requestId, payload)
                  setInformationRequests(await listAdminInformationRequests(loanId))
                },
                'Information request cancelled.',
              )
            }
          />

          {pending && canRecommend(user) && decisionWorkspace.showTab ? (
            <Card>
              <h2 className="text-[16px] font-semibold">Credit recommendation</h2>
              <p className="mt-1 text-[13.5px] text-[#68736C]">
                Submit or view your recommendation on the Decision tab — one place for the current
                decision action.
              </p>
              <PrimaryButton className="mt-4" type="button" onClick={() => setTab('decision')}>
                Open Decision tab
              </PrimaryButton>
            </Card>
          ) : null}

          <Card>
            <h2 className="text-[16px] font-semibold">Decision history</h2>
            <div className="mt-4">
              <DecisionTimeline
                loan={loan}
                reviews={reviews}
                assessment={assessment}
                creditReview={creditReview}
                committeeReferral={committeeReferral}
                governanceDecisions={governanceDecisions}
              />
            </div>
            {reviews.length ? (
              <ul className="mt-5 divide-y divide-[#E4E9E6] border-t border-[#E4E9E6] pt-2">
                {reviews.map((review) => (
                  <li key={review.id} className="py-3 text-[14px]">
                    <p className="font-medium">
                      {humanizeIdentifier(review.reviewType || review.type) || 'Review'}
                      {review.recommendation || review.decision
                        ? ` · ${humanizeIdentifier(review.recommendation || review.decision)}`
                        : ''}
                    </p>
                    {review.notes ? <p className="text-[13px] text-[#68736C]">{review.notes}</p> : null}
                    <p className="text-[12px] text-[#68736C]">{formatDateTime(review.createdAt)}</p>
                  </li>
                ))}
              </ul>
            ) : null}
            {loan.currentRecommendation ? (
              <p className="mt-3 text-[13.5px] text-[#3D4A44]">
                Current recommendation:{' '}
                {typeof loan.currentRecommendation === 'string'
                  ? humanizeIdentifier(loan.currentRecommendation) || 'Recorded'
                  : humanizeIdentifier(
                      loan.currentRecommendation.recommendation || loan.currentRecommendation.decision,
                    ) || 'Recorded'}
              </p>
            ) : null}
          </Card>
        </div>
      ) : null}

      {activeTab === 'decision' && decisionWorkspace.showTab ? (
        <div id="officer-decision-action" className="scroll-mt-24">
        <StaffDecisionWorkspace
          user={user}
          loan={loan}
          loanId={loanId}
          documents={documents}
          assessment={assessment}
          reviews={reviews}
          creditReview={creditReview}
          committeeReferral={committeeReferral}
          governanceDecisions={governanceDecisions}
          approvalAuthority={approvalAuthority}
          conditions={conditions}
          agreement={agreement}
          keyFacts={keyFacts}
          scoringSummary={scoringSummaryText}
          scoringHref={scoringHref}
          scoringCompleted={scoringCompleted}
          scoringStale={scoringStale}
          hasActiveRecommendation={hasActiveRecommendation}
          staleRecommendation={staleRecommendation}
          recommend={recommend}
          setRecommend={setRecommend}
          approve={approve}
          setApprove={setApprove}
          rejectForm={rejectForm}
          setRejectForm={setRejectForm}
          committeeNotes={committeeNotes}
          setCommitteeNotes={setCommitteeNotes}
          busy={busy}
          lockApproveTerms={lockApproveTerms}
          canCreateConditions={canCreateConditions(user)}
          canUpdateConditions={canUpdateConditions(user)}
          canConfirmGuarantee={canConfirmGuarantee(user)}
          canRecordGovernance={canRecordGovernance(user)}
          canApproveLoan={canApprove(user)}
          canRejectLoan={canReject(user)}
          canRefer={canReferToCommittee(user)}
          canAppraiseSecurity={canAppraiseSecurity(user)}
          brief={decisionBrief}
          onOpenDisbursement={() => setTab('disbursement')}
          onRecommend={() => {
            if (!scoringCompleted || scoringStale) {
              setActionFeedback({
                action: 'recommend',
                tone: 'error',
                text: 'Credit scoring must be completed before submitting a recommendation.',
              })
              return
            }
            const rationale = validateRecommendationRationale(recommend)
            if (!rationale.valid) {
              setActionFeedback({
                action: 'recommend',
                tone: 'error',
                text: Object.values(rationale.errors).join(' '),
              })
              return
            }
            run(
              'recommend',
              () =>
                recommendLoan(loanId, {
                  recommendation: recommend.recommendation,
                  notes: composeRecommendationNotes(recommend),
                  recommendedAmount:
                    recommend.recommendation === 'RECOMMEND_APPROVAL'
                      ? Number(recommend.recommendedAmount)
                      : undefined,
                  recommendedInterestRate:
                    recommend.recommendation === 'RECOMMEND_APPROVAL'
                      ? Number(recommend.recommendedInterestRate)
                      : undefined,
                  recommendedTenureMonths:
                    recommend.recommendation === 'RECOMMEND_APPROVAL'
                      ? Number(recommend.recommendedTenureMonths)
                      : undefined,
                  recommendedRepaymentFrequency:
                    recommend.recommendation === 'RECOMMEND_APPROVAL'
                      ? recommend.recommendedRepaymentFrequency
                      : undefined,
                }),
              'Recommendation submitted. Awaiting MD referral.',
            )
          }}
          onRefer={() =>
            run(
              'committee',
              async () => {
                await referLoanToCommittee(loanId, {
                  reviewId: creditReview.id,
                  notes: committeeNotes.trim() || undefined,
                })
                setCommitteeReferral(await getCommitteeReferral(loanId))
              },
              'Referred to credit committee.',
            )
          }
          onCreateGovernance={(payload) =>
            run(
              'governance',
              () => createGovernanceDecision(loanId, payload),
              'Governance evidence recorded. Final decision pending.',
            )
          }
          onCreateCondition={(payload) =>
            run('condition', () => createLoanCondition(loanId, payload), 'Condition created.')
          }
          onUpdateCondition={(conditionId, payload) =>
            run(
              'condition-update',
              () => updateLoanCondition(loanId, conditionId, payload),
              'Condition updated.',
            )
          }
          onConfirmGuarantee={(conditionId, payload) =>
            run(
              `guarantee-${conditionId}`,
              () => confirmGuaranteeExecution(loanId, conditionId, payload),
              'Guarantee execution confirmed.',
            )
          }
          onApprove={() =>
            run(
              'approve',
              () =>
                approveLoan(loanId, {
                  decision: approve.decision,
                  notes: approve.notes || undefined,
                  approvedAmount: Number(approve.approvedAmount),
                  interestRate: Number(approve.interestRate),
                  tenureMonths: Number(approve.tenureMonths),
                  repaymentFrequency: approve.repaymentFrequency,
                  governanceDecisionReference:
                    approve.governanceDecisionReference.trim() || undefined,
                  governanceMeetingReference:
                    approve.governanceMeetingReference.trim() || undefined,
                  governanceDecisionDate: approve.governanceDecisionDate || undefined,
                  governanceEvidenceDocumentId:
                    approve.governanceEvidenceDocumentId.trim() || undefined,
                  conditions:
                    approve.decision === 'APPROVED_WITH_CONDITIONS' ? approve.conditions : [],
                }),
              'Loan approved — awaiting borrower acceptance.',
            )
          }
          onReject={() =>
            run(
              'reject',
              () =>
                rejectLoan(loanId, {
                  notes: rejectForm.notes.trim(),
                  reasonCategory: rejectForm.reasonCategory,
                  borrowerMessage: rejectForm.borrowerMessage.trim() || undefined,
                }),
              'Application declined.',
            )
          }
        />
        </div>
      ) : null}

      {activeTab === 'disbursement' ? (
        <div className="space-y-4">
          {(readyToDisburse || loan.status === 'DISBURSED') && (
            <>
              <BackendReadinessBanner readiness={disbursementReadiness} />
              <PreDisbursementChecklist
                loan={loan}
                agreement={agreement}
                keyFacts={keyFacts}
                schedule={schedule}
                formComplete={formComplete}
                currentUserId={currentUserId}
              />
            </>
          )}

          {readyToDisburse && canDisburse(user) && anotherActorMustConfirm ? (
            <Card>
              <Alert tone="warning">
                Another staff member must confirm: the person who approved this loan cannot disburse it.
              </Alert>
            </Card>
          ) : null}

          {readyToDisburse && canDisburse(user) && !disburseChecklist.sameActor && !anotherActorMustConfirm ? (
            <Card>
              <h2 className="text-[16px] font-semibold">Confirm disbursement</h2>
              <div className="mt-3">
                <Alert tone="warning">{DISBURSEMENT_WARNING}</Alert>
              </div>
              <p className="mt-3 text-[13.5px] text-[#68736C]">
                Kredix finance does not send money. Confirm a payment already made by bank transfer or
                mobile money. The staff member who approved this loan cannot record disbursement.
              </p>
              <div className="mt-4 rounded-[12px] border border-[#E4E9E6] bg-[#FAFBFA] p-4">
                <p className="mb-2 text-[14px] font-semibold">Pay the borrower (from the application)</p>
                <DefinitionList
                  items={[
                    { label: 'Method', value: DISBURSEMENT_METHOD_LABELS[payTo.disbursementMethod] || '—' },
                    ...(payTo.disbursementMethod === 'MOBILE_MONEY'
                      ? []
                      : [{ label: 'Bank', value: payTo.disbursementBankName || 'Not saved — ask the borrower' }]),
                    { label: 'Account name', value: payTo.disbursementAccountHolderName || 'Not saved — ask the borrower' },
                    { label: 'Account or number', value: payTo.disbursementDestination || '—' },
                  ]}
                />
              </div>
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <Field label="Method" required>
                  <select
                    className={inputClass}
                    value={payout.method}
                    onChange={(event) => setDisburse((current) => ({ ...current, method: event.target.value }))}
                    required
                    disabled={Boolean(busy)}
                  >
                    <option value="BANK_TRANSFER">{DISBURSEMENT_METHOD_LABELS.BANK_TRANSFER}</option>
                    <option value="MOBILE_MONEY">{DISBURSEMENT_METHOD_LABELS.MOBILE_MONEY}</option>
                  </select>
                </Field>
                {paidByBank ? (
                  <BankSelect
                    value={payout.bankName}
                    onChange={(bankName) => setDisburse((current) => ({ ...current, bankName }))}
                    disabled={Boolean(busy)}
                  />
                ) : null}
                {payout.methodChanged || payout.bankChanged ? (
                  <div className="md:col-span-2">
                    <Alert tone="warning">
                      {payout.methodChanged
                        ? `The borrower asked to be paid by ${DISBURSEMENT_METHOD_LABELS[payout.requestedMethod]?.toLowerCase()}.`
                        : `The borrower's bank on the application is ${payout.requestedBank}.`}{' '}
                      Enter the masked account or number you paid.
                    </Alert>
                  </div>
                ) : null}
                <Field label="Transaction reference" required>
                  <input
                    className={inputClass}
                    value={disburse.transactionReference}
                    onChange={(event) =>
                      setDisburse((current) => ({ ...current, transactionReference: event.target.value }))
                    }
                    required
                  />
                </Field>
                <Field label="Paid at (your local time)" required>
                  <input
                    className={inputClass}
                    type="datetime-local"
                    value={disburse.externalPaidAt}
                    onChange={(event) =>
                      setDisburse((current) => ({ ...current, externalPaidAt: event.target.value }))
                    }
                    required
                  />
                </Field>
                <Field
                  label={paidByBank ? 'Destination account (masked)' : 'Mobile money number (masked)'}
                  required={payout.methodChanged || payout.bankChanged}
                >
                  <input
                    className={inputClass}
                    placeholder="****1234"
                    value={disburse.destinationAccountMasked}
                    onChange={(event) =>
                      setDisburse((current) => ({
                        ...current,
                        destinationAccountMasked: event.target.value,
                      }))
                    }
                  />
                </Field>
                <div className="md:col-span-2">
                  <Field label="Notes">
                    <textarea
                      className={textareaClass}
                      rows={3}
                      value={disburse.notes}
                      onChange={(event) => setDisburse((current) => ({ ...current, notes: event.target.value }))}
                    />
                  </Field>
                </div>
              </div>
              <PrimaryButton
                className="mt-4"
                disabled={Boolean(busy) || !canConfirmDisburse}
                onClick={() =>
                  setDisburseToConfirm({
                    method: payout.method,
                    bankName: payout.bankName || undefined,
                    transactionReference: disburse.transactionReference,
                    externalPaidAt: new Date(disburse.externalPaidAt).toISOString(),
                    destinationAccountMasked: payout.accountMask || undefined,
                    notes: disburse.notes || undefined,
                  })
                }
              >
                {busy === 'disburse' ? 'Recording…' : 'Confirm payment already made'}
              </PrimaryButton>
              <ActionFeedback action="disburse" />
              {disburseToConfirm ? (
                <ConfirmDialog
                  title="Record this payout?"
                  confirmLabel="Yes, record payout"
                  onCancel={() => setDisburseToConfirm(null)}
                  onConfirm={() => {
                    const payload = disburseToConfirm
                    setDisburseToConfirm(null)
                    run('disburse', () => disburseLoan(loanId, payload), 'Disbursement recorded.')
                  }}
                >
                  <p>{DISBURSEMENT_WARNING}</p>
                  <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
                    {[
                      ['Loan', loan.reference || loanId],
                      ['Amount', formatMoney(loan.approvedPrincipal ?? loan.principal, loan.currency || 'RWF')],
                      ['Method', DISBURSEMENT_METHOD_LABELS[disburseToConfirm.method]],
                      ...(disburseToConfirm.bankName ? [['Bank', disburseToConfirm.bankName]] : []),
                      ['Reference', disburseToConfirm.transactionReference],
                      ['Paid at', formatDateTime(disburseToConfirm.externalPaidAt)],
                      ['Account', disburseToConfirm.destinationAccountMasked || '—'],
                    ].map(([label, value]) => (
                      <div key={label} className="contents">
                        <dt className="text-[#68736C]">{label}</dt>
                        <dd className="break-all font-medium">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </ConfirmDialog>
              ) : null}
              {!disburseChecklist.ready ? (
                <p className="mt-2 text-[12.5px] text-[#7A5B00]">
                  Resolve pre-disbursement checklist items before confirming.
                </p>
              ) : null}
            </Card>
          ) : null}

          {readyToDisburse && canDisburse(user) && disburseChecklist.sameActor ? (
            <Card>
              <Alert tone="warning">
                You approved this loan, so you cannot confirm disbursement. Another authorised staff
                member must confirm the payment.
              </Alert>
            </Card>
          ) : null}

          {loan.disbursement ? (
            <Card>
              <h2 className="text-[16px] font-semibold">Disbursement evidence</h2>
              <div className="mt-4">
                <DefinitionList
                  items={[
                    { label: 'Method', value: loan.disbursement.method },
                    { label: 'Amount', value: formatMoney(loan.disbursement.amount, loan.currency) },
                    { label: 'Bank', value: loan.disbursement.bankName },
                    { label: 'Reference', value: loan.disbursement.transactionReference },
                    { label: 'Paid at', value: formatDateTime(loan.disbursement.externalPaidAt) },
                    { label: 'Recorded at', value: formatDateTime(loan.disbursement.recordedAt) },
                    { label: 'Recorded by', value: loan.disbursement.recordedBy },
                  ]}
                />
              </div>
            </Card>
          ) : null}

          {!readyToDisburse && !loan.disbursement ? (
            <Card>
              <p className="text-[14.5px] text-[#68736C]">
                Disbursement can be recorded after the borrower accepts the offer.
              </p>
            </Card>
          ) : null}
        </div>
      ) : null}

      {activeTab === 'repayments' ? (
        <StaffRepaymentPanel
          loan={loan}
          schedule={schedule}
          history={repaymentHistory}
          canRecord={canRecordRepayment(user) && REPAYABLE_STATUSES.includes(loan.status)}
          busy={busy}
          onRecordPayment={(payload) =>
            run('repay', () => recordLoanRepayment(loanId, payload), 'Repayment confirmed.')
          }
          onSettleEarly={(payload) =>
            run('settle', () => recordLoanRepayment(loanId, payload), 'Early settlement confirmed.')
          }
        />
      ) : null}
    </div>
    </ActionFeedbackProvider>
  )
}
