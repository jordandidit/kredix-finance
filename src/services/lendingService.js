import { api } from '../api/http.js'
import { toQuery } from '../api/query.js'
import { openAuthenticatedBlob } from '../utils/openAuthenticatedFile.js'

export function applyForLoan(payload) {
  return api.post('/api/lending/loans/apply', payload)
}

export function listMyLoans(params) {
  return api.get(`/api/lending/loans${toQuery(params)}`)
}

export function getMyLoan(loanId) {
  return api.get(`/api/lending/loans/${loanId}`)
}

export function getMyLoanLimit() {
  return api.get('/api/lending/limits/me')
}

export function uploadLoanDocument(loanId, documentType, file) {
  const form = new FormData()
  form.append('documentType', documentType)
  form.append('file', file, file.name)
  return api.post(`/api/lending/loans/${loanId}/documents${toQuery({ documentType })}`, form)
}

export function listLoanDocuments(loanId) {
  return api.get(`/api/lending/loans/${loanId}/documents`)
}

/** Authenticated borrower document bytes (Swagger: .../content). */
export function downloadLoanDocument(loanId, documentId) {
  return api.getBlob(`/api/lending/loans/${loanId}/documents/${documentId}/content`)
}

export async function openLoanDocument(loanId, doc) {
  const documentId = doc?.id
  if (!documentId) throw new Error('Document id missing')
  const { blob, contentType, fileName } = await downloadLoanDocument(loanId, documentId)
  await openAuthenticatedBlob({
    blob,
    contentType,
    fileName: fileName || doc.originalFileName || 'document',
    fallbackType: doc.contentType,
  })
}

export function getLoanAssessment(loanId) {
  return api.get(`/api/lending/loans/${loanId}/assessment`)
}

export function refreshLoanAssessment(loanId) {
  return api.post(`/api/lending/loans/${loanId}/assessment/refresh`)
}

export function getLoanOffer(loanId) {
  return api.get(`/api/lending/loans/${loanId}/offer`)
}

export function getLoanKeyFacts(loanId) {
  return api.get(`/api/lending/loans/${loanId}/key-facts`)
}

export function acknowledgeLoanKeyFacts(loanId) {
  return api.post(`/api/lending/loans/${loanId}/key-facts/acknowledge`)
}

export function getLoanAgreement(loanId) {
  return api.get(`/api/lending/loans/${loanId}/agreement`)
}

/** Accept must send agreementVersion + termsHash from the offer/agreement the borrower just reviewed. */
export function acceptLoan(loanId, payload) {
  return api.post(`/api/lending/loans/${loanId}/accept`, payload)
}

export function declineLoan(loanId) {
  return api.post(`/api/lending/loans/${loanId}/decline`)
}

export function getLoanSchedule(loanId) {
  return api.get(`/api/lending/loans/${loanId}/schedule`)
}

export function repayLoan(loanId, payload) {
  return api.post(`/api/lending/loans/${loanId}/repay`, payload)
}

export function getSettlementQuote(loanId) {
  return api.get(`/api/lending/loans/${loanId}/settlement-quote`)
}

export function getRepaymentHistory(loanId) {
  return api.get(`/api/lending/loans/${loanId}/repayment-history`)
}

export function getCreditScore() {
  return api.get('/api/lending/credit/score')
}

/** GET /api/lending/banks */
export function listBanks() {
  return api.get('/api/lending/banks')
}

/** GET /api/lending/loan-statuses */
export function listLoanStatuses() {
  return api.get('/api/lending/loan-statuses')
}

/** GET /api/lending/loans/{loanId}/information-requests */
export function listLoanInformationRequests(loanId) {
  return api.get(`/api/lending/loans/${loanId}/information-requests`)
}

/**
 * Borrower responds after uploading documents.
 * POST /api/lending/loans/{loanId}/information-requests/{requestId}/response
 */
export function respondToInformationRequest(loanId, requestId, payload) {
  return api.post(`/api/lending/loans/${loanId}/information-requests/${requestId}/response`, payload)
}
