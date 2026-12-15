/** Statuses shown in staff/borrower filters. DISBURSED and CANCELLED are omitted on purpose. */
export const LOAN_STATUSES = [
  'PENDING',
  'AWAITING_BORROWER_INFORMATION',
  'OFFERED',
  'READY_TO_DISBURSE',
  'ACTIVE',
  'OVERDUE',
  'DEFAULTED',
  'PAID',
  'EXPIRED',
]

export const LOAN_STATUS_LABELS = {
  PENDING: 'Pending review',
  AWAITING_BORROWER_INFORMATION: 'Awaiting borrower information',
  APPROVED: 'Approved',
  OFFERED: 'Offer ready',
  READY_TO_DISBURSE: 'Awaiting disbursement',
  // Backend keeps DISBURSED until first repayment; show as Active in the UI.
  DISBURSED: 'Active',
  ACTIVE: 'Active',
  OVERDUE: 'Overdue',
  DEFAULTED: 'Defaulted',
  PAID: 'Paid',
  EXPIRED: 'Offer expired',
}

/** Borrower-facing labels from KREDIX-USER-JOURNEYS.md §3. */
export const BORROWER_LOAN_STATUS_LABELS = {
  PENDING: 'Under review',
  AWAITING_BORROWER_INFORMATION: 'Action needed: we need more information',
  OFFERED: 'Your offer is ready',
  READY_TO_DISBURSE: 'Accepted. Waiting for payout',
  DISBURSED: 'Active',
  ACTIVE: 'Active',
  OVERDUE: 'Payment overdue',
  DEFAULTED: 'Defaulted',
  PAID: 'Paid off',
  EXPIRED: 'Offer expired',
}

export const DOCUMENT_RECEIVED_VIA = ['IN_PERSON', 'WHATSAPP', 'EMAIL', 'PHONE', 'OTHER']

export const DOCUMENT_RECEIVED_VIA_LABELS = {
  IN_PERSON: 'In person',
  WHATSAPP: 'WhatsApp',
  EMAIL: 'Email',
  PHONE: 'Phone',
  OTHER: 'Other',
}

export const LOAN_DOCUMENT_ORIGIN_LABELS = {
  BORROWER_UPLOAD: 'Uploaded by borrower',
  STAFF_EXTERNAL: 'Added by loan officer',
}

export const ASSESSMENT_OUTCOME_LABELS = {
  MORE_INFORMATION_REQUIRED: 'More information required',
  REVIEW_REQUIRED: 'Under review',
  READY_FOR_REVIEW: 'Submitted — awaiting decision',
  REVIEWED: 'Reviewed',
}

const POST_DECISION_STATUSES = new Set([
  'OFFERED',
  'READY_TO_DISBURSE',
  'DISBURSED',
  'ACTIVE',
  'OVERDUE',
  'DEFAULTED',
  'PAID',
  'EXPIRED',
])

/**
 * Assessment outcome is a file-completeness snapshot and can stay READY_FOR_REVIEW
 * after disbursement. Map it to a lifecycle-aware label for display.
 */
export function assessmentOutcomeForDisplay(loan, assessmentOrOutcome) {
  const outcome =
    typeof assessmentOrOutcome === 'string'
      ? assessmentOrOutcome
      : assessmentOrOutcome?.outcome || loan?.assessmentOutcome
  if (!outcome) return null
  const status = String(loan?.status || '').toUpperCase()
  const postDecision =
    POST_DECISION_STATUSES.has(status) ||
    Boolean(loan?.disbursedAt || loan?.offeredAt || loan?.activatedAt || loan?.acceptedAt)
  if (
    postDecision &&
    (outcome === 'READY_FOR_REVIEW' || outcome === 'REVIEW_REQUIRED')
  ) {
    return 'REVIEWED'
  }
  if (postDecision && outcome === 'MORE_INFORMATION_REQUIRED' && status !== 'AWAITING_BORROWER_INFORMATION') {
    return 'REVIEWED'
  }
  return outcome
}

export const PRODUCT_TYPE_LABELS = {
  ASSET_FINANCE: 'Asset Finance',
  FINANCE_LEASE: 'Finance Lease',
  FACTORING: 'Factoring',
  MORTGAGE_FINANCE: 'Mortgage finance',
  MONEY_LENDING: 'Money Lending',
  PAWNSHOP: 'Pawnshop',
  // Legacy API values (older loans / drafts)
  ASSET_FINANCING_LEASING: 'Asset financing / leasing',
  SALARY_LOAN: 'Salary loan',
  BUSINESS_LOAN: 'Business loan',
  EMERGENCY_LOAN: 'Emergency loan',
  OTHER: 'Other financing',
}

export const REPAYMENT_FREQUENCY_LABELS = {
  DAILY: 'Daily',
  WEEKLY: 'Weekly',
  BI_WEEKLY: 'Bi-weekly',
  MONTHLY: 'Monthly',
}

export const DISBURSEMENT_METHOD_LABELS = {
  BANK_TRANSFER: 'Bank transfer',
  MOBILE_MONEY: 'Mobile money',
}

export const INTEREST_METHOD_LABELS = {
  REDUCING_BALANCE: 'Declining Balance',
  FLAT_RATE: 'Flat Rate (legacy only)',
}

export const DOCUMENT_TYPE_LABELS = {
  NATIONAL_ID_OR_PASSPORT: 'National ID / Passport',
  NATIONAL_ID_FRONT: 'National ID — Front side',
  NATIONAL_ID_BACK: 'National ID — Back side',
  PROOF_OF_INCOME: 'Proof of income (payslip or equivalent)',
  EMPLOYMENT_CONFIRMATION: 'Employment confirmation',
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

/**
 * Staff-only document types. They have their own upload route (PAYMENT_PROOF:
 * POST .../repayment-proofs) and are not reviewed; the backend rejects them in
 * borrower uploads, drafts, generic staff upload and information requests.
 */
export const STAFF_ONLY_DOCUMENT_TYPES = ['PAYMENT_PROOF']

export function isStaffOnlyDocumentType(type) {
  return STAFF_ONLY_DOCUMENT_TYPES.includes(type)
}

/** DOCUMENT_TYPE_LABELS without staff-only types: use for upload / request pickers. */
export const UPLOADABLE_DOCUMENT_TYPE_LABELS = Object.fromEntries(
  Object.entries(DOCUMENT_TYPE_LABELS).filter(([type]) => !isStaffOnlyDocumentType(type)),
)

export const DOCUMENT_STATUS_LABELS = {
  UPLOADED: 'Uploaded',
  VERIFIED: 'Verified',
  REJECTED: 'Rejected',
}

export const AGREEMENT_STATUS_LABELS = {
  GENERATED: 'Generated',
  ACCEPTED: 'Accepted',
  AUTHORIZED: 'Authorized',
  VOIDED: 'Voided',
}

export const REPAYMENT_STATUS_LABELS = {
  PENDING: 'Pending',
  PARTIAL: 'Partial',
  PAID: 'Paid',
  OVERDUE: 'Overdue',
}

export const CRB_STATUS_LABELS = {
  NOT_CHECKED: 'Not checked',
  PENDING: 'Pending',
  CLEAR: 'Clear',
  FLAGGED: 'Flagged',
}

export const FORM_TO_API = {
  gender: { male: 'MALE', female: 'FEMALE', other: 'OTHER' },
  maritalStatus: { single: 'SINGLE', married: 'MARRIED', divorced: 'DIVORCED', widowed: 'WIDOWED' },
  employmentStatus: {
    employed: 'EMPLOYED',
    selfEmployed: 'SELF_EMPLOYED',
    businessOwner: 'BUSINESS_OWNER',
    casualWorker: 'CASUAL_WORKER',
    notEmployed: 'NOT_EMPLOYED',
  },
  productType: {
    // UI → current backend KredixLoanProductType (OTHER is no longer offered)
    assetFinance: 'ASSET_FINANCE',
    financeLease: 'FINANCE_LEASE',
    factoring: 'FACTORING',
    mortgageFinance: 'MORTGAGE_FINANCE',
    moneyLending: 'MONEY_LENDING',
    pawnshop: 'PAWNSHOP',
    // Legacy form keys → nearest current enum (never send OTHER)
    performanceSecurity: 'FACTORING',
    mortgage: 'MORTGAGE_FINANCE',
    salary: 'MONEY_LENDING',
    business: 'FACTORING',
    emergency: 'MONEY_LENDING',
    asset: 'ASSET_FINANCE',
  },
  repaymentFrequency: {
    daily: 'DAILY',
    weekly: 'WEEKLY',
    biWeekly: 'BI_WEEKLY',
    monthly: 'MONTHLY',
  },
  disbursementMethod: { bank: 'BANK_TRANSFER', mobileMoney: 'MOBILE_MONEY' },
  ownershipType: { personal: 'PERSONAL', joint: 'JOINT', thirdParty: 'THIRD_PARTY' },
  province: {
    // Dataset names (Rwanda_Administrative_Boundaries)
    East: 'Eastern Province',
    Kigali: 'Kigali',
    North: 'Northern Province',
    South: 'Southern Province',
    West: 'Western Province',
    // Legacy form slugs
    kigali: 'Kigali',
    east: 'Eastern Province',
    north: 'Northern Province',
    south: 'Southern Province',
    west: 'Western Province',
  },
}

export const FILE_TO_DOCUMENT_TYPE = {
  nationalId: 'NATIONAL_ID_OR_PASSPORT',
  proofOfIncome: 'PROOF_OF_INCOME',
  bankStatement: 'BANK_OR_MOBILE_MONEY_STATEMENT',
  proofOfResidence: 'PROOF_OF_RESIDENCE',
  passportPhoto: 'PASSPORT_PHOTO',
  collateralDocs: 'COLLATERAL_DOCUMENT',
  ownershipDocument: 'COLLATERAL_DOCUMENT',
  guarantorDocs: 'GUARANTOR_DOCUMENT',
  assetQuotation: 'ASSET_QUOTATION',
  incorporation: 'BUSINESS_REGISTRATION',
  tinCertificate: 'TIN_CERTIFICATE',
  financialStatements: 'FINANCIAL_RECORDS',
  bankStatements: 'BUSINESS_BANK_STATEMENT',
  directorIds: 'DIRECTOR_ID',
  businessLicense: 'BUSINESS_LICENSE',
}

/** Products where the backend requires ASSET_QUOTATION (Credit Policy §9.4). */
export const ASSET_QUOTATION_PRODUCT_TYPES = [
  'ASSET_FINANCE',
  'FINANCE_LEASE',
  'ASSET_FINANCING_LEASING',
]

export const PERSONAL_DOCUMENT_KEYS = [
  { key: 'nationalId', type: 'NATIONAL_ID_OR_PASSPORT', required: true },
  { key: 'proofOfIncome', type: 'PROOF_OF_INCOME', required: true },
  { key: 'bankStatement', type: 'BANK_OR_MOBILE_MONEY_STATEMENT', required: true },
  { key: 'proofOfResidence', type: 'PROOF_OF_RESIDENCE', required: true },
  { key: 'passportPhoto', type: 'PASSPORT_PHOTO', required: true },
]

export const BUSINESS_DOCUMENT_KEYS = [
  { key: 'incorporation', type: 'BUSINESS_REGISTRATION', required: true },
  { key: 'tinCertificate', type: 'TIN_CERTIFICATE', required: true },
  { key: 'financialStatements', type: 'FINANCIAL_RECORDS', required: false },
  { key: 'bankStatements', type: 'BUSINESS_BANK_STATEMENT', required: false },
  { key: 'businessLicense', type: 'BUSINESS_LICENSE', required: false },
]

export const ROLES = {
  USER: 'USER',
  LOAN_OFFICER: 'LOAN_OFFICER',
  /** Legacy seed name; often only VIEW_USERS now — prefer LOAN_OFFICER. */
  CREDIT_OFFICER: 'CREDIT_OFFICER',
  MANAGING_DIRECTOR: 'MANAGING_DIRECTOR',
  CREDIT_COMMITTEE: 'CREDIT_COMMITTEE',
  ACCOUNTANT: 'ACCOUNTANT',
  TRUST_ADMIN: 'TRUST_ADMIN',
  ADMIN: 'ADMIN',
}

export const PERMISSIONS = {
  VIEW_USERS: 'VIEW_USERS',
  VIEW_LOGS: 'VIEW_LOGS',
  VIEW_ROLES: 'VIEW_ROLES',
  VIEW_ALL_LOANS: 'VIEW_ALL_LOANS',
  VERIFY_LOAN_DOCUMENT: 'VERIFY_LOAN_DOCUMENT',
  APPRAISE_LOAN_SECURITY: 'APPRAISE_LOAN_SECURITY',
  RECOMMEND_LOAN: 'RECOMMEND_LOAN',
  DEFER_LOAN: 'DEFER_LOAN',
  UPLOAD_STAFF_LOAN_DOCUMENT: 'UPLOAD_STAFF_LOAN_DOCUMENT',
  REFER_LOAN_TO_COMMITTEE: 'REFER_LOAN_TO_COMMITTEE',
  CONFIRM_GUARANTEE_EXECUTION: 'CONFIRM_GUARANTEE_EXECUTION',
  RECORD_COMMITTEE_EVIDENCE: 'RECORD_COMMITTEE_EVIDENCE',
  APPROVE_LOAN: 'APPROVE_LOAN',
  REJECT_LOAN: 'REJECT_LOAN',
  DISBURSE_LOAN: 'DISBURSE_LOAN',
  VIEW_LOAN_FINANCIALS: 'VIEW_LOAN_FINANCIALS',
  APPLY_LOAN: 'APPLY_LOAN',
  VIEW_OWN_LOANS: 'VIEW_OWN_LOANS',
  UPLOAD_LOAN_DOCUMENT: 'UPLOAD_LOAN_DOCUMENT',
  ACCEPT_LOAN: 'ACCEPT_LOAN',
  DECLINE_LOAN: 'DECLINE_LOAN',
  REPAY_LOAN: 'REPAY_LOAN',
  RECORD_BANK_REPAYMENT: 'RECORD_BANK_REPAYMENT',
}

/** Guide minimum principal (LendingConstants.MIN_PRINCIPAL_RWF). */
export const MIN_PRINCIPAL_RWF = 1000

export const REPAYABLE_STATUSES = ['DISBURSED', 'ACTIVE', 'OVERDUE', 'DEFAULTED']
export const OFFER_STATUSES = ['OFFERED']
export const STAFF_QUEUE_DEFAULT_STATUS = 'PENDING'

// Approved borrower collection instructions, one display line per account.
export const COLLECTION_ACCOUNTS = []
// Keep disabled until the application and draft contracts support dependencies 5–7.
export const APPLICATION_EXTENDED_FIELDS = false
export const GUARANTOR_SELF_CONFIRM = false
// Staff record a guarantor's confirmation and finances themselves (backend dependency 6).
export const GUARANTOR_OFFICER_RECORD = false
// Send versioned consent records once the API stores them (backend dependency 2).
export const DECLARATION_RECORDS = false
export const DECLARATION_VERSION = '1.0'
// Form key -> API consent name. Each is a separate tick and a separate record.
export const DECLARATION_KEYS = ['acknowledged', 'thirdPartyVerification', 'creditBureauConsent']
export const DECLARATION_API_NAMES = {
  acknowledged: 'applicationAccuracy',
  thirdPartyVerification: 'thirdPartyVerification',
  creditBureauConsent: 'creditBureauConsent',
}
