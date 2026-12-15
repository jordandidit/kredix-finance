import { api } from '../api/http'
import { toQuery } from '../api/query'
import { openAuthenticatedBlob } from '../utils/openAuthenticatedFile'

export function listAdminLoans(params) {
  return api.get(`/api/lending/admin/loans${toQuery(params)}`)
}

export function getAdminLoan(loanId) {
  return api.get(`/api/lending/admin/loans/${loanId}`)
}

export function listAdminLoanDocuments(loanId) {
  return api.get(`/api/lending/admin/loans/${loanId}/documents`)
}

export function updateDocumentStatus(loanId, documentId, payload) {
  return api.patch(`/api/lending/admin/loans/${loanId}/documents/${documentId}/status`, payload)
}

/** Authenticated file bytes for staff preview (Swagger: .../content). */
export function downloadAdminLoanDocument(loanId, documentId) {
  return api.getBlob(`/api/lending/admin/loans/${loanId}/documents/${documentId}/content`)
}

/**
 * Open a loan document for viewing via the authenticated `/content` endpoint.
 * Untrusted `downloadUrl` / `fileUrl` / `url` values are never followed.
 */
export async function openAdminLoanDocument(loanId, doc) {
  const documentId = doc?.id
  if (!documentId) throw new Error('Document id missing')
  const { blob, contentType, fileName } = await downloadAdminLoanDocument(loanId, documentId)
  await openAuthenticatedBlob({
    blob,
    contentType,
    fileName: fileName || doc.originalFileName || 'document',
    fallbackType: doc.contentType,
  })
}

export function getAdminLoanAssessment(loanId) {
  return api.get(`/api/lending/admin/loans/${loanId}/assessment`)
}

export function acceptChecklistEvidence(loanId, payload) {
  return api.post(`/api/lending/admin/loans/${loanId}/appraisal-checklist/accept-evidence`, payload)
}

export function listEmployerConfirmations(loanId) {
  return api.get(`/api/lending/admin/loans/${loanId}/employer-confirmations`)
}

export function recordEmployerConfirmation(loanId, payload) {
  return api.post(`/api/lending/admin/loans/${loanId}/employer-confirmations`, payload)
}

export function linkCollateralDocument(loanId, documentId, payload) {
  const path = `/api/lending/admin/loans/${loanId}/documents/${documentId}/collateral-link`
  return payload ? api.put(path, payload) : api.delete(path)
}

/** Manual staff CRB result on the loan assessment (does not call an external bureau). */
export function updateAdminLoanCrb(loanId, payload) {
  return api.patch(`/api/lending/admin/loans/${loanId}/crb`, payload)
}

export function listAdminLoanReviews(loanId) {
  return api.get(`/api/lending/admin/loans/${loanId}/reviews`)
}

export function requestLoanInformation(loanId, payload) {
  return api.post(`/api/lending/admin/loans/${loanId}/request-information`, payload)
}

export function recommendLoan(loanId, payload) {
  return api.post(`/api/lending/admin/loans/${loanId}/recommend`, payload)
}

export function approveLoan(loanId, payload) {
  return api.post(`/api/lending/admin/loans/${loanId}/approve`, payload)
}

export function rejectLoan(loanId, payload) {
  return api.post(`/api/lending/admin/loans/${loanId}/reject`, payload)
}

export function getAdminLoanKeyFacts(loanId) {
  return api.get(`/api/lending/admin/loans/${loanId}/key-facts`)
}

export function getAdminLoanAgreement(loanId) {
  return api.get(`/api/lending/admin/loans/${loanId}/agreement`)
}

export function getAdminLoanSchedule(loanId) {
  return api.get(`/api/lending/admin/loans/${loanId}/schedule`)
}

export function disburseLoan(loanId, payload) {
  return api.post(`/api/lending/admin/loans/${loanId}/disburse`, payload)
}

export function getPortfolioSummary() {
  return api.get('/api/lending/admin/portfolio/summary')
}

export function getUpcomingRepayments(days = 7) {
  return api.get(`/api/lending/admin/monitoring/upcoming${toQuery({ days })}`)
}

export function getAdminRepaymentHistory(loanId) {
  return api.get(`/api/lending/admin/loans/${loanId}/repayment-history`)
}

/**
 * Staff records a bank repayment received outside Kredix.
 * POST /api/lending/admin/loans/{loanId}/repay
 * Requires `proofDocumentId` from uploadRepaymentProof (one proof per repayment).
 * Permission: RECORD_BANK_REPAYMENT / TRUST_ADMIN / ADMIN
 */
export function recordLoanRepayment(loanId, payload) {
  return api.post(`/api/lending/admin/loans/${loanId}/repay`, payload)
}

/**
 * Upload the receipt for a bank / mobile money repayment (PAYMENT_PROOF).
 * POST /api/lending/admin/loans/{loanId}/repayment-proofs — RECORD_BANK_REPAYMENT.
 * Send the returned `id` as `proofDocumentId` to recordLoanRepayment.
 */
export function uploadRepaymentProof(loanId, file) {
  const form = new FormData()
  form.append('file', file)
  return api.post(`/api/lending/admin/loans/${loanId}/repayment-proofs`, form)
}

export function getAdminSettlementQuote(loanId) {
  return api.get(`/api/lending/loans/${loanId}/settlement-quote`)
}

// --- Missing from earlier wiring; catalogued in docs/KREDIX_API_Endpoints.md ---

export function getUnderwriting(loanId) {
  return api.get(`/api/lending/admin/loans/${loanId}/underwriting`)
}

export function getDisbursementReadiness(loanId) {
  return api.get(`/api/lending/admin/loans/${loanId}/disbursement-readiness`)
}

export function getApprovalAuthority(loanId) {
  return api.get(`/api/lending/admin/loans/${loanId}/approval-authority`)
}

export function listLoanConditions(loanId) {
  return api.get(`/api/lending/admin/loans/${loanId}/conditions`)
}

export function createLoanCondition(loanId, payload) {
  return api.post(`/api/lending/admin/loans/${loanId}/conditions`, payload)
}

export function updateLoanCondition(loanId, conditionId, payload) {
  return api.patch(`/api/lending/admin/loans/${loanId}/conditions/${conditionId}`, payload)
}

export function listCollateralAssessments(loanId) {
  return api.get(`/api/lending/admin/loans/${loanId}/collateral-assessments`)
}

export function getCollateralAssessment(loanId, collateralId) {
  return api.get(`/api/lending/admin/loans/${loanId}/collateral/${collateralId}/assessment`)
}

export function updateCollateralAssessment(loanId, collateralId, payload) {
  return api.put(`/api/lending/admin/loans/${loanId}/collateral/${collateralId}/assessment`, payload)
}

export function listGuarantorAssessments(loanId) {
  return api.get(`/api/lending/admin/loans/${loanId}/guarantor-assessments`)
}

export function getGuarantorAssessment(loanId, guarantorId) {
  return api.get(`/api/lending/admin/loans/${loanId}/guarantors/${guarantorId}/assessment`)
}

export function updateGuarantorAssessment(loanId, guarantorId, payload) {
  return api.put(`/api/lending/admin/loans/${loanId}/guarantors/${guarantorId}/assessment`, payload)
}

export function listGovernanceDecisions(loanId) {
  return api.get(`/api/lending/admin/loans/${loanId}/governance-decisions`)
}

export function createGovernanceDecision(loanId, payload) {
  return api.post(`/api/lending/admin/loans/${loanId}/governance-decisions`, payload)
}

/** Staff upload on a loan (optional receivedVia for material handed to the officer). */
export function uploadAdminLoanDocument(loanId, { documentType, file, receivedVia }) {
  const form = new FormData()
  form.append('documentType', documentType)
  form.append('file', file)
  if (receivedVia) form.append('receivedVia', receivedVia)
  return api.post(`/api/lending/admin/loans/${loanId}/documents`, form)
}

export function listAdminInformationRequests(loanId) {
  return api.get(`/api/lending/admin/loans/${loanId}/information-requests`)
}

/**
 * Officer responds to an open information request on behalf of the borrower.
 * POST .../information-requests/{requestId}/staff-response
 */
export function submitStaffInformationResponse(loanId, requestId, payload) {
  return api.post(
    `/api/lending/admin/loans/${loanId}/information-requests/${requestId}/staff-response`,
    payload,
  )
}

/** Structured information request (preferred over legacy request-information). */
export function createInformationRequest(loanId, payload) {
  return api.post(`/api/lending/admin/loans/${loanId}/information-requests`, payload)
}

export function returnInformationRequest(loanId, requestId, payload) {
  return api.post(
    `/api/lending/admin/loans/${loanId}/information-requests/${requestId}/return`,
    payload,
  )
}

export function resolveInformationRequest(loanId, requestId, payload = {}) {
  return api.post(
    `/api/lending/admin/loans/${loanId}/information-requests/${requestId}/resolve`,
    payload,
  )
}

/** Closes an open or responded request. The reason is required. */
export function cancelInformationRequest(loanId, requestId, payload) {
  return api.post(
    `/api/lending/admin/loans/${loanId}/information-requests/${requestId}/cancel`,
    payload,
  )
}

export function getAppraisalChecklist(loanId) {
  return api.get(`/api/lending/admin/loans/${loanId}/appraisal-checklist`)
}

export function getAppraisalChecklistHistory(loanId) {
  return api.get(`/api/lending/admin/loans/${loanId}/appraisal-checklist/history`)
}

export function updateAppraisalChecklist(loanId, payload) {
  return api.put(`/api/lending/admin/loans/${loanId}/appraisal-checklist`, payload)
}

export function returnLoanToOfficer(loanId, reason) {
  return api.post(`/api/lending/admin/loans/${loanId}/return-to-officer`, { reason })
}

export function referLoanToCommittee(loanId, payload) {
  return api.post(`/api/lending/admin/loans/${loanId}/committee-referral`, payload)
}

export function getCommitteeReferral(loanId) {
  return api.get(`/api/lending/admin/loans/${loanId}/committee-referral`)
}

export function confirmGuaranteeExecution(loanId, conditionId, payload = {}) {
  return api.post(
    `/api/lending/admin/loans/${loanId}/conditions/${conditionId}/confirm-guarantee`,
    payload,
  )
}

export function getAdminLoanOffer(loanId) {
  return api.get(`/api/lending/admin/loans/${loanId}/offer`)
}

export function listAdminFinancialLoans(params) {
  return api.get(`/api/lending/admin/financials/loans${toQuery(params)}`)
}

export function getAdminFinancialLoan(loanId) {
  return api.get(`/api/lending/admin/financials/loans/${loanId}`)
}
