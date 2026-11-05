import { CRB_STATUS_LABELS, DOCUMENT_TYPE_LABELS } from '../constants/lending.js'

function asList(value) {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.content)) return value.content
  return []
}

function hasObjectContent(obj) {
  if (!obj || typeof obj !== 'object') return false
  return Object.values(obj).some((value) => value != null && value !== '')
}

function isResultStale(view, resultResponse) {
  const entered = Date.parse(view?.enteredAt ?? '')
  const evaluated = Date.parse(resultResponse?.evaluatedAt ?? '')
  if (!Number.isFinite(entered) || !Number.isFinite(evaluated)) return false
  return entered > evaluated
}

function crbNeedsRecording(crbStatus) {
  const status = String(crbStatus || 'NOT_CHECKED').toUpperCase()
  return status === 'NOT_CHECKED' || status === 'PENDING' || !crbStatus
}

function findAssessment(reviews, id, idKeys) {
  if (!id || !Array.isArray(reviews)) return null
  return (
    reviews.find((item) => idKeys.some((key) => item?.[key] === id || item?.id === id)) || null
  )
}

function assessmentStillOpen(assessment) {
  if (!assessment) return true
  const status = String(assessment.status || 'PENDING').toUpperCase()
  return status === 'PENDING' || status === 'NOT_ASSESSED' || status === ''
}

/**
 * Unchecked / incomplete work the current staff member can still do on a file.
 * Shown above tabs so officers do not have to hunt inside Financial / Documents / Security.
 */
export function buildOfficerAttentionItems({
  loan,
  assessment = null,
  documents = [],
  scoringView = null,
  collateralAssessments = [],
  guarantorAssessments = [],
  creditReview = null,
  scoringHref = null,
  canRecordCrb = false,
  canPatchDocuments = false,
  canAppraiseSecurity = false,
  canRecommend = false,
  canUploadDocuments = false,
} = {}) {
  if (!loan) return []
  const status = String(loan.status || '').toUpperCase()
  if (!['PENDING', 'AWAITING_BORROWER_INFORMATION'].includes(status)) return []

  const items = []
  const summary = loan.documentSummary || {}
  const docList = asList(documents)
  const missing = Array.isArray(summary.missing) ? summary.missing : []
  const unverified = docList.filter((doc) => String(doc.status || '').toUpperCase() !== 'VERIFIED')
  const docsUploaded =
    summary.complete === true ||
    (missing.length === 0 && (assessment?.documentsComplete === true || docList.length > 0))

  if ((canPatchDocuments || canUploadDocuments) && (missing.length > 0 || summary.complete === false)) {
    const labels = missing.map((type) => DOCUMENT_TYPE_LABELS[type] || type)
    items.push({
      id: 'documents-missing',
      tone: 'warning',
      title: 'Documents incomplete',
      body: labels.length
        ? `Missing: ${labels.join(', ')}.`
        : 'Required document types are still outstanding.',
      cta: 'Open documents',
      tab: 'documents',
      anchor: 'officer-documents',
    })
  }

  if (canPatchDocuments && docsUploaded && unverified.length > 0) {
    const labels = unverified.map((doc) => {
      const type =
        DOCUMENT_TYPE_LABELS[doc.documentType || doc.type] || doc.documentType || doc.type || 'Document'
      return type
    })
    items.push({
      id: 'documents-verify',
      tone: 'warning',
      title: 'Documents need verification',
      body: `${unverified.length} uploaded file${unverified.length === 1 ? '' : 's'} still need Verify: ${labels.slice(0, 4).join(', ')}${labels.length > 4 ? '…' : ''}.`,
      cta: 'Verify documents',
      tab: 'documents',
      anchor: 'officer-documents-list',
    })
  }

  if (canRecordCrb && crbNeedsRecording(assessment?.crbStatus)) {
    const label = CRB_STATUS_LABELS[assessment?.crbStatus] || 'Not checked'
    items.push({
      id: 'crb',
      tone: 'warning',
      title: 'CRB check not recorded',
      body: `Current status: ${label}. Record the bureau result on this file.`,
      cta: 'Record CRB',
      tab: 'financial',
      anchor: 'officer-crb-check',
    })
  }

  const employment = loan.application?.employment
  const financial = loan.application?.financialPosition
  const hasFinancial =
    hasObjectContent(employment) ||
    hasObjectContent(financial) ||
    assessment?.totalMonthlyIncome != null ||
    assessment?.disposableIncome != null
  if (!hasFinancial) {
    items.push({
      id: 'financial',
      tone: 'warning',
      title: 'Financial package incomplete',
      body: 'Employment or income details are missing from the application.',
      cta: 'Open financial',
      tab: 'financial',
      anchor: 'officer-financial',
    })
  }

  if (canAppraiseSecurity && scoringHref) {
    const latest = scoringView?.latestResult ?? null
    const result = latest?.result
    const rec = String(result?.recommendation || '').toUpperCase()
    if (!result) {
      items.push({
        id: 'scoring',
        tone: 'warning',
        title: 'Credit scoring not run',
        body: 'Run the 5 Cs appraisal before recommending this file.',
        cta: 'Run credit scoring',
        href: scoringHref,
      })
    } else if (rec === 'INCOMPLETE' || isResultStale(scoringView, latest)) {
      items.push({
        id: 'scoring',
        tone: 'warning',
        title: rec === 'INCOMPLETE' ? 'Credit scoring incomplete' : 'Credit scoring needs re-run',
        body:
          rec === 'INCOMPLETE'
            ? 'Appraisal facts still have unanswered questions.'
            : 'Inputs changed after the last analysis. Run scoring again.',
        cta: 'Open credit scoring',
        href: scoringHref,
      })
    }
  }

  const collateral = asList(loan.application?.collateral)
  const collateralReviews = asList(collateralAssessments)
  if (canAppraiseSecurity && collateral.length > 0) {
    const open = collateral.filter((item) => {
      const id = item.id || item.collateralId
      const existing = findAssessment(collateralReviews, id, ['collateralId'])
      return assessmentStillOpen(existing)
    })
    if (open.length) {
      const firstId = open[0]?.id || open[0]?.collateralId
      items.push({
        id: 'collateral',
        tone: 'warning',
        title: 'Collateral appraisal outstanding',
        body: `${open.length} declared collateral item${open.length === 1 ? '' : 's'} still need staff appraisal.`,
        cta: 'Open security',
        tab: 'security',
        anchor: firstId ? `officer-collateral-${firstId}` : 'officer-security-collateral',
        openAppraisal: true,
      })
    }
  }

  const guarantors = asList(loan.application?.guarantors)
  const guarantorReviews = asList(guarantorAssessments)
  if (canAppraiseSecurity && guarantors.length > 0) {
    const open = guarantors.filter((item) => {
      const id = item.id || item.guarantorId
      const existing = findAssessment(guarantorReviews, id, ['guarantorId'])
      return assessmentStillOpen(existing)
    })
    if (open.length) {
      const firstId = open[0]?.id || open[0]?.guarantorId
      items.push({
        id: 'guarantor',
        tone: 'warning',
        title: 'Guarantor appraisal outstanding',
        body: `${open.length} declared guarantor${open.length === 1 ? '' : 's'} still need staff appraisal.`,
        cta: 'Open security',
        tab: 'security',
        anchor: firstId ? `officer-guarantor-${firstId}` : 'officer-security-guarantors',
        openAppraisal: true,
      })
    }
  }

  const hasRecommendation = Boolean(
    loan.currentRecommendation ||
      loan.currentRecommendationStatus ||
      loan.creditRecommendation ||
      creditReview,
  )
  if (
    canRecommend &&
    status === 'PENDING' &&
    !hasRecommendation &&
    missing.length === 0 &&
    (!canRecordCrb || !crbNeedsRecording(assessment?.crbStatus))
  ) {
    items.push({
      id: 'recommend',
      tone: 'info',
      title: 'Recommendation not submitted',
      body: 'When appraisal is ready, submit your credit recommendation.',
      cta: 'Go to decision',
      tab: 'decision',
      anchor: 'officer-decision-action',
    })
  }

  return items
}
