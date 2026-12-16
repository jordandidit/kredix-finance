/**
 * Human-readable document labels and short helper copy for staff/borrower UI.
 * Prefer these over raw API enum / camelCase field names.
 */
import {
  ASSET_QUOTATION_PRODUCT_TYPES,
  DOCUMENT_TYPE_LABELS,
  FILE_TO_DOCUMENT_TYPE,
  isStaffOnlyDocumentType,
} from '../constants/lending.js'

/** Extra friendly labels (override or extend DOCUMENT_TYPE_LABELS). */
export const DOCUMENT_LABELS = {
  ...DOCUMENT_TYPE_LABELS,
  NATIONAL_ID_OR_PASSPORT: 'National ID / Passport',
  NATIONAL_ID_FRONT: 'National ID — Front side',
  NATIONAL_ID_BACK: 'National ID — Back side',
  PASSPORT: 'Passport',
  PROOF_OF_INCOME: 'Proof of income (payslip or equivalent)',
  EMPLOYMENT_CONFIRMATION: 'Employment contract / letter',
  BANK_OR_MOBILE_MONEY_STATEMENT: 'Bank or mobile money statements (last 6 months)',
  BANK_STATEMENT_LAST_6_MONTHS: 'Bank statements (last 6 months)',
  PROOF_OF_RESIDENCE: 'Proof of residence',
  PASSPORT_PHOTO: 'Passport-size photo',
  COLLATERAL_DOCUMENT: 'Collateral documents',
  GUARANTOR_DOCUMENT: 'Guarantor documents',
  ASSET_QUOTATION: 'Asset quotation',
  BUSINESS_REGISTRATION: 'Business registration certificate',
  TIN_CERTIFICATE: 'TIN certificate',
  FINANCIAL_RECORDS: 'Business financial records',
  BUSINESS_BANK_STATEMENT: 'Business bank statements',
  BUSINESS_LICENSE: 'Business license',
  DIRECTOR_ID: "Director's national ID",
  PAYMENT_PROOF: 'Payment proof',
  OTHER: 'Other supporting document',
}

/** DOCUMENT_LABELS without staff-only types: use for upload pickers. */
export const UPLOADABLE_DOCUMENT_LABELS = Object.fromEntries(
  Object.entries(DOCUMENT_LABELS).filter(([type]) => !isStaffOnlyDocumentType(type)),
)

export const DOCUMENT_HINTS = {
  NATIONAL_ID_OR_PASSPORT: 'Clear photo or scan of both sides if it is a national ID.',
  NATIONAL_ID_FRONT: 'Front of the national ID card.',
  NATIONAL_ID_BACK: 'Back of the national ID card.',
  PROOF_OF_INCOME: 'Recent payslip, employment letter, or business income proof.',
  EMPLOYMENT_CONFIRMATION: 'Employment contract or letter confirming employment.',
  BANK_OR_MOBILE_MONEY_STATEMENT: 'Statements covering roughly the last six months.',
  BANK_STATEMENT_LAST_6_MONTHS: 'Statements covering the last six months.',
  PROOF_OF_RESIDENCE: 'Utility bill, lease, or local authority residence proof.',
  PASSPORT_PHOTO: 'Recent passport-style photo of the applicant.',
  COLLATERAL_DOCUMENT: 'Title, valuation, or ownership proof for pledged assets.',
  GUARANTOR_DOCUMENT: 'Guarantor ID and any supporting papers.',
  ASSET_QUOTATION:
    'Supplier quotation or pro-forma invoice for the asset you want to finance.',
  BUSINESS_REGISTRATION: 'Certificate of incorporation or business registration.',
  TIN_CERTIFICATE: 'Tax identification certificate for the business.',
  FINANCIAL_RECORDS: 'Recent financial statements or books.',
  BUSINESS_BANK_STATEMENT: 'Business account statements.',
  BUSINESS_LICENSE: 'Valid trading or operating license.',
  DIRECTOR_ID: 'IDs for company directors or owners.',
  PAYMENT_PROOF: 'Bank slip or mobile money receipt for a repayment.',
  OTHER: 'Any other document requested by Kredix.',
}

const CAMEL_ALIASES = {
  nationalId: 'NATIONAL_ID_OR_PASSPORT',
  nationalIdFront: 'NATIONAL_ID_FRONT',
  nationalIdBack: 'NATIONAL_ID_BACK',
  proofOfIncome: 'PROOF_OF_INCOME',
  employmentConfirmation: 'EMPLOYMENT_CONFIRMATION',
  bankStatement: 'BANK_OR_MOBILE_MONEY_STATEMENT',
  bankStatementLast6Months: 'BANK_STATEMENT_LAST_6_MONTHS',
  proofOfResidence: 'PROOF_OF_RESIDENCE',
  passportPhoto: 'PASSPORT_PHOTO',
  collateralDocs: 'COLLATERAL_DOCUMENT',
  guarantorDocs: 'GUARANTOR_DOCUMENT',
  assetQuotation: 'ASSET_QUOTATION',
  incorporation: 'BUSINESS_REGISTRATION',
  tinCertificate: 'TIN_CERTIFICATE',
  financialStatements: 'FINANCIAL_RECORDS',
  bankStatements: 'BUSINESS_BANK_STATEMENT',
  directorIds: 'DIRECTOR_ID',
  businessLicense: 'BUSINESS_LICENSE',
}

export { lendingBlockerLabel } from './lendingBlockers.js'

function humanizeToken(value) {
  return String(value || '')
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\w/, (c) => c.toUpperCase())
}

export function normalizeDocumentType(value) {
  if (value == null || value === '') return ''
  const raw = String(value).trim()
  if (DOCUMENT_LABELS[raw] || DOCUMENT_TYPE_LABELS[raw]) return raw
  if (CAMEL_ALIASES[raw]) return CAMEL_ALIASES[raw]
  const upper = raw
    .replace(/([a-z])([A-Z])/g, '$1_$2')
    .replace(/[\s-]+/g, '_')
    .toUpperCase()
  if (DOCUMENT_LABELS[upper] || DOCUMENT_TYPE_LABELS[upper]) return upper
  return raw
}

export function documentLabel(value) {
  if (!value) return '—'
  const key = normalizeDocumentType(value)
  return DOCUMENT_LABELS[key] || DOCUMENT_TYPE_LABELS[key] || humanizeToken(value)
}

export function documentHint(value) {
  const key = normalizeDocumentType(value)
  return DOCUMENT_HINTS[key] || ''
}

/** Default personal package used when API does not return required types. */
export const DEFAULT_REQUIRED_DOCUMENT_TYPES = [
  'NATIONAL_ID_OR_PASSPORT',
  'PROOF_OF_INCOME',
  'BANK_OR_MOBILE_MONEY_STATEMENT',
  'PROOF_OF_RESIDENCE',
  'PASSPORT_PHOTO',
]

/**
 * Document types the API accepts on upload (LoanDocumentType). Other keys in
 * DOCUMENT_LABELS (ID front/back, Passport, 6-month bank statements) are older
 * values kept only so existing files still get a readable label.
 */
export const API_DOCUMENT_TYPES = [
  'NATIONAL_ID_OR_PASSPORT',
  'PROOF_OF_INCOME',
  'BANK_OR_MOBILE_MONEY_STATEMENT',
  'PROOF_OF_RESIDENCE',
  'PASSPORT_PHOTO',
  'COLLATERAL_DOCUMENT',
  'GUARANTOR_DOCUMENT',
  'BUSINESS_REGISTRATION',
  'TIN_CERTIFICATE',
  'FINANCIAL_RECORDS',
  'BUSINESS_BANK_STATEMENT',
  'DIRECTOR_ID',
  'BUSINESS_LICENSE',
  'EMPLOYMENT_CONFIRMATION',
  'ASSET_QUOTATION',
  'OTHER',
]

/** Picker wording: says what each choice covers so similar ones don't look like duplicates. */
const PICKER_LABELS = {
  NATIONAL_ID_OR_PASSPORT: 'National ID (both sides) or passport',
  PASSPORT_PHOTO: 'Passport-size photo',
  PROOF_OF_INCOME: 'Proof of income (payslip or equivalent)',
  EMPLOYMENT_CONFIRMATION: 'Employment contract / letter',
  BANK_OR_MOBILE_MONEY_STATEMENT: 'Personal bank or mobile money statements (last 6 months)',
  PROOF_OF_RESIDENCE: 'Proof of residence',
  BUSINESS_REGISTRATION: 'Business registration certificate',
  TIN_CERTIFICATE: 'TIN certificate',
  FINANCIAL_RECORDS: 'Business financial records',
  BUSINESS_BANK_STATEMENT: 'Business bank statements',
  BUSINESS_LICENSE: 'Business license',
  DIRECTOR_ID: "Director's national ID",
  COLLATERAL_DOCUMENT: 'Collateral documents',
  GUARANTOR_DOCUMENT: 'Guarantor documents',
  ASSET_QUOTATION: 'Asset quotation',
  OTHER: 'Other supporting document',
}

const PICKER_GROUPS = [
  { label: 'Identity', types: ['NATIONAL_ID_OR_PASSPORT', 'PASSPORT_PHOTO'] },
  {
    label: 'Income and residence',
    types: ['PROOF_OF_INCOME', 'EMPLOYMENT_CONFIRMATION', 'BANK_OR_MOBILE_MONEY_STATEMENT', 'PROOF_OF_RESIDENCE'],
  },
  {
    label: 'Business',
    types: [
      'BUSINESS_REGISTRATION',
      'TIN_CERTIFICATE',
      'FINANCIAL_RECORDS',
      'BUSINESS_BANK_STATEMENT',
      'BUSINESS_LICENSE',
      'DIRECTOR_ID',
    ],
  },
  { label: 'Security and asset', types: ['COLLATERAL_DOCUMENT', 'GUARANTOR_DOCUMENT', 'ASSET_QUOTATION'] },
  { label: 'Other', types: ['OTHER'] },
]

/**
 * Grouped options for document-type pickers (render as <optgroup>).
 * Only API upload values; values are never renamed, only the wording and order.
 * @returns {{ label: string, options: { value: string, label: string }[] }[]}
 */
export function documentTypeOptionGroups() {
  return PICKER_GROUPS.map((group) => ({
    label: group.label,
    options: group.types
      .filter((type) => API_DOCUMENT_TYPES.includes(type) && !isStaffOnlyDocumentType(type))
      .map((type) => ({ value: type, label: PICKER_LABELS[type] || documentLabel(type) })),
  })).filter((group) => group.options.length)
}

export function documentFieldKey(type) {
  return Object.keys(FILE_TO_DOCUMENT_TYPE).find(key => FILE_TO_DOCUMENT_TYPE[key] === normalizeDocumentType(type))
}

// An empty API checklist is valid. A missing checklist must be retried.
export function draftUploadKeys(draft, saved = []) {
  const missing = draft?.missingDocuments ?? draft?.documentSummary?.missing
  const required = draft?.requiredDocuments ?? draft?.documentSummary?.required
  const list = Array.isArray(missing) ? missing : required
  if (!Array.isArray(list)) return null
  const present = new Set(typeList(saved).map(normalizeDocumentType))
  const keys = new Set()
  for (const item of list) {
    const type = normalizeDocumentType(typeof item === 'string' ? item : item?.documentType || item?.type)
    if (list !== missing && present.has(type)) continue
    const key = documentFieldKey(type)
    if (!key) return null
    keys.add(key)
  }
  return [...keys]
}

function typeList(value) {
  return Array.isArray(value) ? value.map((item) => (typeof item === 'string' ? item : item?.documentType || item?.type)).filter(Boolean) : []
}

/**
 * Required document types for a pre-app or draft. Reads what the API sent
 * (requiredDocuments / documentSummary), as KREDIX-ASSET-QUOTATION-DOCUMENT-TYPE.md asks.
 * Only when the API sends nothing does it fall back to the same list the apply form
 * shows: the personal package, plus Asset quotation for asset-finance products.
 */
export function requiredDocumentTypesFor(detail, documents = []) {
  if (Array.isArray(detail?.requiredDocuments)) return typeList(detail.requiredDocuments).map(normalizeDocumentType)
  const uploaded = (documents || []).map((doc) => doc?.documentType || doc?.type).filter(Boolean)
  const fromApi = [
    ...typeList(detail?.requiredDocumentTypes),
    ...typeList(detail?.documentSummary?.required),
    ...typeList(detail?.draft?.requiredDocuments),
  ]
  const missing = [
    ...typeList(detail?.missingDocuments),
    ...typeList(detail?.documentSummary?.missing),
    ...typeList(detail?.draft?.missingDocuments),
  ]
  if (fromApi.length) return [...new Set([...fromApi, ...missing].map(normalizeDocumentType))]
  if (missing.length) return [...new Set([...missing, ...uploaded].map(normalizeDocumentType))]

  const product = String(detail?.productType || detail?.loanType || detail?.loanRequest?.productType || '').toUpperCase()
  const fallback = [...DEFAULT_REQUIRED_DOCUMENT_TYPES]
  if (ASSET_QUOTATION_PRODUCT_TYPES.includes(product)) fallback.push('ASSET_QUOTATION')
  return fallback
}

export function documentPresenceStatus(doc) {
  const status = String(doc?.status || '').toUpperCase()
  if (status === 'VERIFIED') return 'verified'
  if (status === 'REJECTED') return 'rejected'
  if (status === 'UPLOADED' || doc) return 'uploaded'
  return 'missing'
}

/**
 * Build a checklist from required types + uploaded documents.
 * @returns {{ type: string, label: string, hint: string, status: 'verified'|'uploaded'|'rejected'|'missing', docs: object[] }[]}
 */
export function buildDocumentChecklist(requiredTypes, documents = []) {
  const required = (requiredTypes ?? DEFAULT_REQUIRED_DOCUMENT_TYPES).map(
    normalizeDocumentType,
  )
  const byType = new Map()
  for (const doc of documents || []) {
    const type = normalizeDocumentType(doc.documentType || doc.type)
    if (!type) continue
    if (!byType.has(type)) byType.set(type, [])
    byType.get(type).push(doc)
  }

  const rows = required.map((type) => {
    const docs = byType.get(type) || []
    let status = 'missing'
    if (docs.some((d) => String(d.status || '').toUpperCase() === 'VERIFIED')) status = 'verified'
    else if (docs.some((d) => String(d.status || '').toUpperCase() === 'REJECTED') && docs.every((d) => String(d.status || '').toUpperCase() === 'REJECTED'))
      status = 'rejected'
    else if (docs.length) status = 'uploaded'
    return {
      type,
      label: documentLabel(type),
      hint: documentHint(type),
      status,
      docs,
    }
  })

  return rows
}

export function borrowerDocumentGroups(types, missing) {
  const separateId = types.includes('NATIONAL_ID_FRONT') && types.includes('NATIONAL_ID_BACK')
  const available = types.filter(type => !separateId || type !== 'NATIONAL_ID_OR_PASSPORT')
  return [
    { label: 'Requested', types: available.filter(type => missing.includes(type)) },
    { label: 'Other', types: available.filter(type => !missing.includes(type)) },
  ].filter(group => group.types.length)
}
