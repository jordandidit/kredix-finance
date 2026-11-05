import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import {
  humanizeIdentifier,
  isUncertainMutationError,
  messageFromError,
  userMessageFromError,
} from '../../api/errors'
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
  isLoanOfficer,
  isManagingDirector,
} from '../../auth/roles'
import { getRatiosAppraisal } from '../../services/ratiosService'
import {
  formatFraction,
  isResultStale,
  RECOMMENDATION_LABELS,
} from '../../components/staff/review/ratiosForm'
import { REPAYMENT_FREQUENCY_LABELS, REPAYABLE_STATUSES } from '../../constants/lending'
import {
  approveLoan,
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
  requestLoanInformation,
  submitStaffInformationResponse,
  updateAdminLoanCrb,
  updateDocumentStatus,
} from '../../services/adminLendingService'
import { formatDate, formatDateTime, formatMoney } from '../../utils/money'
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
import ApplicationReadinessPanel from '../../components/staff/review/ApplicationReadinessPanel'
import {
  ApprovalAuthorityPanel,
  BackendReadinessBanner,
  CONDITION_TYPE_OPTIONS,
  ConditionsPanel,
  GovernanceDecisionsPanel,
} from '../../components/staff/review/ApiContractPanels'
import DocumentsSection from '../../components/staff/review/DocumentsSection'
import InformationRequestsPanel from '../../components/staff/review/InformationRequestsPanel'
import FinancialAssessmentSection from '../../components/staff/review/FinancialAssessmentSection'
import OfferEvidenceSection from '../../components/staff/review/OfferEvidenceSection'
import ApplicationHero from '../../components/staff/review/ApplicationHero'
import OverviewSection from '../../components/staff/review/OverviewSection'
import PreDisbursementChecklist, {
  buildPreDisbursementChecklist,
} from '../../components/staff/review/PreDisbursementChecklist'
import ReviewTabs from '../../components/staff/review/ReviewTabs'
import SecuritySection from '../../components/staff/review/SecuritySection'
import StaffKycStatusCard from '../../components/staff/review/StaffKycStatusCard'
import { BYPASS_KYC } from '../../constants/featureFlags'
import UnderwritingSection from '../../components/staff/review/UnderwritingSection'
import StaffRepaymentPanel from '../../components/staff/review/StaffRepaymentPanel'
import CommitteeReferralCard from '../../components/staff/review/CommitteeReferralCard'
import DecisionTimeline from '../../components/staff/review/DecisionTimeline'
import MdDecisionBrief from '../../components/staff/review/MdDecisionBrief'
import { approvalReviewSummary, creditDecisionLabel } from '../../components/staff/review/creditDecision'

const DISBURSEMENT_WARNING =
  'Confirm that the bank transfer has already been completed before recording the loan as disbursed.'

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
  const [repaymentHistory, setRepaymentHistory] = useState([])
  const [scoringView, setScoringView] = useState(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [tab, setTab] = useState('overview')
  const [infoNotes, setInfoNotes] = useState('')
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
  const [rejectNotes, setRejectNotes] = useState('')
  const [disburse, setDisburse] = useState({
    method: 'BANK_TRANSFER',
    bankName: '',
    transactionReference: '',
    externalPaidAt: '',
    destinationAccountMasked: '',
    notes: '',
  })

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

  useEffect(() => {
    if (!loan || loan.status !== 'PENDING') return
    const terms = referredTermsFrom(committeeReferral, latestCreditReview(reviews))
    setApprove((current) => ({
      ...current,
      approvedAmount: terms.approvedAmount || current.approvedAmount,
      interestRate: terms.interestRate || current.interestRate,
      tenureMonths: terms.tenureMonths || current.tenureMonths,
      repaymentFrequency: terms.repaymentFrequency || current.repaymentFrequency,
    }))
  }, [committeeReferral, reviews, loan?.id, loan?.status])

  const run = async (label, action, successMessage) => {
    setBusy(label)
    setError('')
    setMessage('')
    try {
      await action()
      await load()
      if (successMessage) setMessage(successMessage)
      return true
    } catch (err) {
      if (isUncertainMutationError(err)) {
        setError(userMessageFromError(err))
        try {
          await load()
        } catch {
          /* reconcile best-effort */
        }
      } else {
        setError(userMessageFromError(err))
      }
      return false
    } finally {
      setBusy('')
    }
  }

  const formComplete = Boolean(
    disburse.bankName?.trim() && disburse.transactionReference?.trim() && disburse.externalPaidAt,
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
  const showCommitteeOnReview = canReferToCommittee(user) || isManagingDirector(user)
  const hideCommitteeForLoanOfficer = isLoanOfficer(user) && !canReferToCommittee(user)
  const mdUser = isManagingDirector(user) || canApprove(user)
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

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'financial', label: 'Financial' },
    { id: 'security', label: 'Security' },
    { id: 'documents', label: 'Documents', badge: documents.length || undefined },
    { id: 'review', label: 'Review' },
    { id: 'decision', label: 'Decision' },
    ...(showDisbursementTab ? [{ id: 'disbursement', label: 'Disbursement' }] : []),
    ...(showRepaymentTab ? [{ id: 'repayments', label: 'Repayments' }] : []),
  ]

  const activeTab = tabs.some((item) => item.id === tab) ? tab : 'overview'

  return (
    <div>
      <ApplicationHero
        loan={loan}
        loanId={loanId}
        assessment={assessment}
        scoringHref={scoringHref}
        canRecommend={canRecommend(user)}
        onOpenTab={setTab}
      />
      {error ? (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      ) : null}
      {message ? (
        <div className="mb-4">
          <Alert tone="success">{message}</Alert>
        </div>
      ) : null}

      <div className="mb-5">
        <ReviewTabs tabs={tabs} activeId={activeTab} onChange={setTab} />
      </div>

      {activeTab === 'overview' ? (
        <div className="space-y-4">
          <OverviewSection loan={loan} reviews={reviews} assessment={assessment} />
          {!BYPASS_KYC ? <StaffKycStatusCard userId={loan.userId} /> : null}
        </div>
      ) : null}
      {activeTab === 'financial' ? (
        <div className="space-y-4">
          <FinancialAssessmentSection
            loan={loan}
            assessment={assessment}
            canRecordCrb={canRecordCrb(user)}
            busy={busy}
            onRecordCrb={(payload) =>
              run('crb', () => updateAdminLoanCrb(loanId, payload), 'CRB check result saved.')
            }
          />
          <UnderwritingSection underwriting={underwriting} />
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
            setError('')
            setMessage('')
            try {
              const results = await Promise.allSettled(
                list.map((doc) => updateDocumentStatus(loanId, doc.id, { status: 'VERIFIED' })),
              )
              const failed = results.filter((item) => item.status === 'rejected')
              const verifiedCount = list.length - failed.length
              await load()
              if (verifiedCount === 0) {
                setError(userMessageFromError(failed[0]?.reason, 'Could not verify the selected documents.'))
                return false
              }
              if (failed.length) {
                setError(
                  `${verifiedCount} verified, ${failed.length} failed. Select the remaining unverified files and try again.`,
                )
                return false
              }
              setMessage(verifiedCount === 1 ? 'Document verified.' : `${verifiedCount} documents verified.`)
              return true
            } catch (err) {
              setError(userMessageFromError(err, 'Could not verify the selected documents.'))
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
          />

          {pending && canDefer(user) ? (
            <Card>
              <h2 className="text-[16px] font-semibold">Legacy request information</h2>
              <p className="mt-1 text-[13px] text-[#68736C]">
                Notes-only message to the borrower. Prefer the structured request panel above.
              </p>
              <Field label="Message to borrower">
                <textarea
                  className={`${textareaClass} mt-2`}
                  rows={3}
                  value={infoNotes}
                  onChange={(event) => setInfoNotes(event.target.value)}
                />
              </Field>
              <PrimaryButton
                className="mt-4"
                disabled={Boolean(busy) || !infoNotes.trim()}
                onClick={() =>
                  run('info', () => requestLoanInformation(loanId, { notes: infoNotes }), 'Information requested.')
                }
              >
                {busy === 'info' ? 'Sending…' : 'Request information (legacy)'}
              </PrimaryButton>
            </Card>
          ) : null}

          {pending && canRecommend(user) ? (
            <Card>
              <h2 className="text-[16px] font-semibold">Credit recommendation</h2>
              <p className="mt-1 text-[13.5px] text-[#68736C]">
                A recommendation is not a decision. The loan stays Pending until the committee approves or
                rejects.
              </p>
              {hasActiveRecommendation ? (
                <div className="mt-4 space-y-3">
                  <Alert tone="success">
                    Recommendation submitted
                    {creditReview?.createdAt ? ` · ${formatDateTime(creditReview.createdAt)}` : ''}
                    {creditReview?.createdByName || creditReview?.officerName
                      ? ` · ${creditReview.createdByName || creditReview.officerName}`
                      : ''}
                  </Alert>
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
                        label: 'Notes',
                        value: creditReview?.notes || loan.currentRecommendation?.notes || null,
                        wide: true,
                      },
                    ]}
                  />
                  <p className="text-[13px] text-[#68736C]">
                    This recommendation is read-only. Re-open only if it becomes stale after an information
                    request.
                  </p>
                </div>
              ) : (
                <>
                  {staleRecommendation ? (
                    <div className="mt-3">
                      <Alert tone="warning">
                        The earlier recommendation is stale after an information request. Recommend again
                        before the file can move to committee.
                      </Alert>
                    </div>
                  ) : null}
                  {!scoringCompleted || scoringStale ? (
                    <div className="mt-3">
                      <Alert tone="warning">
                        Credit scoring must be completed
                        {scoringStale ? ' again (inputs changed)' : ''} before submitting a recommendation.
                        {scoringHref ? (
                          <div className="mt-3">
                            <Link to={scoringHref}>
                              <PrimaryButton type="button">Run credit scoring</PrimaryButton>
                            </Link>
                          </div>
                        ) : null}
                      </Alert>
                    </div>
                  ) : null}
                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    <Field label="Recommendation">
                      <select
                        className={inputClass}
                        value={recommend.recommendation}
                        disabled={!scoringCompleted || scoringStale}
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
                        disabled={!scoringCompleted || scoringStale}
                        onChange={(event) =>
                          setRecommend((current) => ({ ...current, notes: event.target.value }))
                        }
                      />
                    </Field>
                    {recommend.recommendation === 'RECOMMEND_APPROVAL' ? (
                      <>
                        <Field label="Recommended amount">
                          <input
                            className={inputClass}
                            type="number"
                            value={recommend.recommendedAmount}
                            disabled={!scoringCompleted || scoringStale}
                            onChange={(event) =>
                              setRecommend((current) => ({
                                ...current,
                                recommendedAmount: event.target.value,
                              }))
                            }
                          />
                        </Field>
                        <Field label="Recommended interest rate (% per month)">
                          <input
                            className={inputClass}
                            type="number"
                            step="0.01"
                            value={recommend.recommendedInterestRate}
                            disabled={!scoringCompleted || scoringStale}
                            onChange={(event) =>
                              setRecommend((current) => ({
                                ...current,
                                recommendedInterestRate: event.target.value,
                              }))
                            }
                          />
                        </Field>
                        <Field label="Tenure (months)">
                          <input
                            className={inputClass}
                            type="number"
                            value={recommend.recommendedTenureMonths}
                            disabled={!scoringCompleted || scoringStale}
                            onChange={(event) =>
                              setRecommend((current) => ({
                                ...current,
                                recommendedTenureMonths: event.target.value,
                              }))
                            }
                          />
                        </Field>
                        <Field label="Frequency">
                          <select
                            className={inputClass}
                            value={recommend.recommendedRepaymentFrequency}
                            disabled={!scoringCompleted || scoringStale}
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
                  <PrimaryButton
                    className="mt-4"
                    disabled={Boolean(busy) || !scoringCompleted || scoringStale}
                    onClick={() => {
                      if (!scoringCompleted || scoringStale) {
                        setError('Credit scoring must be completed before submitting a recommendation.')
                        return
                      }
                      run(
                        'recommend',
                        () =>
                          recommendLoan(loanId, {
                            recommendation: recommend.recommendation,
                            notes: recommend.notes,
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
                        'Recommendation saved.',
                      )
                    }}
                  >
                    {busy === 'recommend' ? 'Saving…' : 'Submit recommendation'}
                  </PrimaryButton>
                </>
              )}
            </Card>
          ) : null}

          <Card>
            <h2 className="text-[16px] font-semibold">Decision history</h2>
            <div className="mt-4">
              <DecisionTimeline loan={loan} reviews={reviews} assessment={assessment} />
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

          {showCommitteeOnReview && !hideCommitteeForLoanOfficer ? (
            <CommitteeReferralCard
              committeeReferral={committeeReferral}
              creditReview={creditReview}
              canRefer={canReferToCommittee(user)}
              pending={pending}
              notes={committeeNotes}
              onNotesChange={setCommitteeNotes}
              busy={busy}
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
                  'Referred to committee.',
                )
              }
            />
          ) : null}
        </div>
      ) : null}

      {activeTab === 'decision' ? (
        <div className="space-y-4">
          {mdUser ? (
            <MdDecisionBrief
              loan={loan}
              assessment={assessment}
              documents={documents}
              creditReview={creditReview}
              committeeReferral={committeeReferral}
              scoringHref={scoringHref}
              scoringSummary={scoringSummaryText}
              onGoApprove={canApprove(user) ? () => {
                document.getElementById('md-approve-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              } : null}
              onGoReject={canReject(user) ? () => {
                document.getElementById('md-approve-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              } : null}
            />
          ) : null}
          {pending && !mdUser ? (
            <ApplicationReadinessPanel loan={loan} assessment={assessment} documents={documents} />
          ) : null}
          {!hideCommitteeForLoanOfficer ? (
            <CommitteeReferralCard
              committeeReferral={committeeReferral}
              creditReview={creditReview}
              canRefer={canReferToCommittee(user)}
              pending={pending}
              notes={committeeNotes}
              onNotesChange={setCommitteeNotes}
              busy={busy}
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
                  'Referred to committee.',
                )
              }
            />
          ) : null}
          <ConditionsPanel
            conditions={conditions}
            documents={documents}
            canCreate={canCreateConditions(user)}
            canUpdate={canUpdateConditions(user)}
            canWaive={canUpdateConditions(user)}
            canConfirmGuarantee={canConfirmGuarantee(user)}
            busy={busy}
            onCreate={(payload) =>
              run('condition', () => createLoanCondition(loanId, payload), 'Condition created.')
            }
            onUpdate={(conditionId, payload) =>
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
          />
          <ApprovalAuthorityPanel authority={approvalAuthority} />
          <GovernanceDecisionsPanel
            decisions={governanceDecisions}
            documents={documents}
            canCreate={canRecordGovernance(user)}
            busy={busy}
            onCreate={(payload) =>
              run(
                'governance',
                () => createGovernanceDecision(loanId, payload),
                'Governance evidence recorded. Loan remains PENDING until final approval.',
              )
            }
          />

          {pending && (canApprove(user) || canReject(user)) ? (
            <div id="md-approve-panel" className="grid scroll-mt-24 gap-4 lg:grid-cols-2">
              {canApprove(user) ? (
                <Card>
                  <h2 className="text-[16px] font-semibold">Final approve</h2>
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
                    <Field label="Decision">
                      <select
                        className={inputClass}
                        value={approve.decision}
                        onChange={(event) =>
                          setApprove((current) => ({ ...current, decision: event.target.value }))
                        }
                      >
                        <option value="APPROVED">Approved</option>
                        <option value="APPROVED_WITH_CONDITIONS">Approved with conditions</option>
                      </select>
                    </Field>
                    <Field label="Approved amount">
                      <input
                        className={inputClass}
                        type="number"
                        readOnly={lockApproveTerms}
                        value={approve.approvedAmount}
                        onChange={(event) =>
                          setApprove((current) => ({ ...current, approvedAmount: event.target.value }))
                        }
                      />
                    </Field>
                    <Field label="Interest rate (% per month)">
                      <input
                        className={inputClass}
                        type="number"
                        step="0.01"
                        readOnly={lockApproveTerms}
                        value={approve.interestRate}
                        onChange={(event) =>
                          setApprove((current) => ({ ...current, interestRate: event.target.value }))
                        }
                      />
                    </Field>
                    <Field label="Tenure (months)">
                      <input
                        className={inputClass}
                        type="number"
                        readOnly={lockApproveTerms}
                        value={approve.tenureMonths}
                        onChange={(event) =>
                          setApprove((current) => ({ ...current, tenureMonths: event.target.value }))
                        }
                      />
                    </Field>
                    <Field label="Frequency">
                      <select
                        className={inputClass}
                        value={approve.repaymentFrequency}
                        disabled={lockApproveTerms}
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
                        onChange={(event) => setApprove((current) => ({ ...current, notes: event.target.value }))}
                      />
                    </Field>
                    <Field label="Governance decision reference (optional)">
                      <input
                        className={inputClass}
                        value={approve.governanceDecisionReference}
                        onChange={(event) =>
                          setApprove((current) => ({
                            ...current,
                            governanceDecisionReference: event.target.value,
                          }))
                        }
                      />
                    </Field>
                    <Field label="Governance meeting reference (optional)">
                      <input
                        className={inputClass}
                        value={approve.governanceMeetingReference}
                        onChange={(event) =>
                          setApprove((current) => ({
                            ...current,
                            governanceMeetingReference: event.target.value,
                          }))
                        }
                      />
                    </Field>
                    <Field label="Governance decision date (optional)">
                      <input
                        className={inputClass}
                        type="date"
                        value={approve.governanceDecisionDate}
                        onChange={(event) =>
                          setApprove((current) => ({
                            ...current,
                            governanceDecisionDate: event.target.value,
                          }))
                        }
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
                          <select
                            className={inputClass}
                            value={approve.conditionType}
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
                          <input
                            className={inputClass}
                            placeholder="Condition description"
                            value={approve.conditionDescription}
                            onChange={(event) =>
                              setApprove((current) => ({
                                ...current,
                                conditionDescription: event.target.value,
                              }))
                            }
                          />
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
                    onClick={() =>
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
                              approve.decision === 'APPROVED_WITH_CONDITIONS'
                                ? approve.conditions
                                : [],
                          }),
                        'Loan offered to the borrower.',
                      )
                    }
                  >
                    {busy === 'approve' ? 'Approving…' : 'Approve and offer'}
                  </PrimaryButton>
                </Card>
              ) : null}
              {canReject(user) ? (
                <Card>
                  <h2 className="text-[16px] font-semibold">Final decline</h2>
                  <Field label="Notes">
                    <textarea
                      className={`${textareaClass} mt-2`}
                      rows={4}
                      value={rejectNotes}
                      onChange={(event) => setRejectNotes(event.target.value)}
                    />
                  </Field>
                  <SecondaryButton
                    className="mt-4"
                    disabled={Boolean(busy) || !rejectNotes.trim()}
                    onClick={() =>
                      run('reject', () => rejectLoan(loanId, { notes: rejectNotes }), 'Application declined.')
                    }
                  >
                    {busy === 'reject' ? 'Declining…' : 'Decline application'}
                  </SecondaryButton>
                </Card>
              ) : null}
            </div>
          ) : (
            <Card>
              <h2 className="text-[16px] font-semibold">Decision</h2>
              <p className="mt-1 text-[13px] text-[#68736C]">
                Credit decision is separate from lifecycle status. OFFERED means approval already
                happened; there is no APPROVED status.
              </p>
              <div className="mt-4">
                <DefinitionList
                  items={[
                    { label: 'Credit decision', value: creditDecisionLabel(loan) },
                    { label: 'Loan status', value: loan.status },
                    {
                      label: 'Requested principal',
                      value:
                        loan.requestedAmount != null || loan.principal
                          ? formatMoney(
                              loan.requestedAmount ?? loan.principal,
                              loan.currency || 'RWF',
                            )
                          : 'Not provided',
                    },
                    {
                      label: 'Interest rate',
                      value: loan.interestRate != null ? `${loan.interestRate}%` : 'Not provided',
                    },
                    {
                      label: 'Tenure',
                      value: loan.tenureMonths != null ? `${loan.tenureMonths} months` : 'Not provided',
                    },
                    {
                      label: 'Approved by',
                      value: approvalReviewSummary(reviews)?.by || 'Not provided',
                    },
                    {
                      label: 'Approved at',
                      value: approvalReviewSummary(reviews)?.at
                        ? formatDateTime(approvalReviewSummary(reviews).at)
                        : 'Not provided',
                    },
                    {
                      label: 'Decline reason',
                      value: loan.declineReason || 'Not provided',
                      wide: true,
                    },
                  ]}
                />
              </div>
            </Card>
          )}

          <OfferEvidenceSection
            agreement={agreement}
            keyFacts={keyFacts}
            currency={loan.currency || 'RWF'}
          />

          {schedule.length ? (
            <Card className="overflow-x-auto">
              <h2 className="text-[16px] font-semibold">Schedule</h2>
              <table className="mt-4 w-full min-w-[720px] text-left text-[13.5px]">
                <thead className="text-[#68736C]">
                  <tr>
                    <th className="pb-2 font-medium">#</th>
                    <th className="pb-2 font-medium">Due</th>
                    <th className="pb-2 font-medium">Principal</th>
                    <th className="pb-2 font-medium">Interest</th>
                    <th className="pb-2 font-medium">Total</th>
                    <th className="pb-2 font-medium">Paid</th>
                    <th className="pb-2 font-medium">Remaining</th>
                    <th className="pb-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {schedule.map((row) => (
                    <tr key={row.id || row.sequence} className="border-t border-[#E4E9E6]">
                      <td className="py-3">{row.sequence}</td>
                      <td>{formatDate(row.dueDate)}</td>
                      <td>{formatMoney(row.principalDue, loan.currency)}</td>
                      <td>{formatMoney(row.interestDue, loan.currency)}</td>
                      <td>{formatMoney(row.amountDue, loan.currency)}</td>
                      <td>{formatMoney(row.amountPaid, loan.currency)}</td>
                      <td>{formatMoney(row.remainingAmount, loan.currency)}</td>
                      <td>{row.status || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          ) : null}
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
                Kredix finance does not send money. Confirm a completed bank transfer. Method is
                bank transfer only. The staff member who approved this loan cannot record
                disbursement.
              </p>
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <Field label="Method">
                  <input className={inputClass} value="Bank transfer" disabled readOnly />
                </Field>
                <Field label="Bank name">
                  <input
                    className={inputClass}
                    value={disburse.bankName}
                    onChange={(event) => setDisburse((current) => ({ ...current, bankName: event.target.value }))}
                  />
                </Field>
                <Field label="Transaction reference">
                  <input
                    className={inputClass}
                    value={disburse.transactionReference}
                    onChange={(event) =>
                      setDisburse((current) => ({ ...current, transactionReference: event.target.value }))
                    }
                  />
                </Field>
                <Field label="Paid at (UTC)">
                  <input
                    className={inputClass}
                    type="datetime-local"
                    value={disburse.externalPaidAt}
                    onChange={(event) =>
                      setDisburse((current) => ({ ...current, externalPaidAt: event.target.value }))
                    }
                  />
                </Field>
                <Field label="Destination account (masked)">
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
                  run(
                    'disburse',
                    () =>
                      disburseLoan(loanId, {
                        method: 'BANK_TRANSFER',
                        bankName: disburse.bankName,
                        transactionReference: disburse.transactionReference,
                        externalPaidAt: new Date(disburse.externalPaidAt).toISOString(),
                        destinationAccountMasked: disburse.destinationAccountMasked || undefined,
                        notes: disburse.notes || undefined,
                      }),
                    'Bank disbursement recorded.',
                  )
                }
              >
                {busy === 'disburse' ? 'Recording…' : 'Confirm bank transfer already made'}
              </PrimaryButton>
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
                member must confirm the bank transfer.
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
  )
}
