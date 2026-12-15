export const APPLICATION_DRAFT_KEY = 'kredix.application.draft.v1'
export const APPLICATION_DRAFT_EXPIRY_MS = 24 * 60 * 60 * 1000
export const MAX_FILE_SIZE_MB = 10
export const ALLOWED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png', '.gif']
export const ALLOWED_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg', 'image/gif']

export const STEPS = [
  { id: 'personal', number: '01' },
  { id: 'workMoney', number: '02' },
  { id: 'loanSecurity', number: '03' },
  { id: 'docsReview', number: '04' },
]

/** @deprecated Prefer RWANDA_PROVINCES from data/rwandaAdmin.js */
export const PROVINCE_VALUES = ['Kigali', 'East', 'North', 'South', 'West']

export const GENDERS = ['male', 'female', 'other']
export const MARITAL_STATUSES = ['single', 'married', 'divorced', 'widowed']
export const EMPLOYMENT_STATUSES = ['employed', 'selfEmployed', 'businessOwner', 'casualWorker', 'notEmployed']
/** Kredix products (UI). Mapped to backend KredixLoanProductType in FORM_TO_API. */
export const LOAN_PRODUCTS = [
  'assetFinance',
  'financeLease',
  'factoring',
  'mortgageFinance',
  'moneyLending',
  'pawnshop',
]

/** Use of the loan (UI purpose dropdown). Sent as purpose text to the API. */
export const LOAN_USES = [
  'personalConsumption',
  'retailTrade',
  'manufacturingHandicraft',
  'services',
  'transport',
  'equipment',
  'vehicle',
  'housePurchase',
  'constructionRenovation',
  'land',
  'health',
  'education',
  'workingCapital',
  'other',
]

/** Type of business (UI). Stored on employment.position when self-employed / business owner. */
export const BUSINESS_TYPES = [
  'microBusiness',
  'retailShop',
  'wholesaleTrade',
  'restaurantFood',
  'hairdresserSalon',
  'clothing',
  'hardware',
  'pharmacy',
  'transport',
  'manufacturing',
  'services',
  'other',
]

/** Pre-application API accepts 1–360 months. Loan apply has no client max (API ≥ 1 only). */
export const PRE_APPLICATION_TENURE_MAX_MONTHS = 360
export const REPAYMENT_MODES = ['daily', 'weekly', 'biWeekly', 'monthly']

/** True when value is a whole number of months ≥ 1 (and ≤ maxMonths when provided). */
export function isValidTenureMonths(value, { maxMonths } = {}) {
  const raw = String(value ?? '').trim()
  if (!/^\d+$/.test(raw)) return false
  const n = Number(raw)
  if (!Number.isInteger(n) || n < 1) return false
  if (maxMonths != null && n > maxMonths) return false
  return true
}
export const DISBURSEMENT_METHODS = ['bank', 'mobileMoney']
export const OWNERSHIP_STATUSES = ['personal', 'joint', 'thirdParty']
export const YES_NO = ['yes', 'no']
export const COLLATERAL_PRESENCE = ['yes', 'no', 'notApplicable']

/** Products that should pull the business document pack when applicable. */
export const BUSINESS_DOC_PRODUCTS = ['factoring', 'moneyLending', 'pawnshop']
export const ASSET_LIKE_PRODUCTS = ['assetFinance', 'financeLease']

/** Canonical English labels for API purpose / activity text (match ops dropdown lists). */
export const LOAN_PRODUCT_LABELS = {
  assetFinance: 'Asset Finance',
  financeLease: 'Finance Lease',
  factoring: 'Factoring',
  mortgageFinance: 'Mortgage finance',
  moneyLending: 'Money Lending',
  pawnshop: 'Pawnshop',
}

export const LOAN_USE_LABELS = {
  personalConsumption: 'Personal / consumption',
  retailTrade: 'Retail & trade',
  manufacturingHandicraft: 'Manufacturing / handicraft',
  services: 'Services',
  transport: 'Transport',
  equipment: 'Equipment',
  vehicle: 'Vehicle',
  housePurchase: 'House purchase',
  constructionRenovation: 'Construction / renovation',
  land: 'Land',
  health: 'Health',
  education: 'Education',
  workingCapital: 'Working capital',
  other: 'Other',
}

export const BUSINESS_TYPE_LABELS = {
  microBusiness: 'Micro business',
  retailShop: 'Retail shop',
  wholesaleTrade: 'Wholesale / trade',
  restaurantFood: 'Restaurant / food',
  hairdresserSalon: 'Hairdresser / salon',
  clothing: 'Clothing',
  hardware: 'Hardware',
  pharmacy: 'Pharmacy',
  transport: 'Transport',
  manufacturing: 'Manufacturing',
  services: 'Services',
  other: 'Other',
}

export function loanTypeFromPurpose(purpose) {
  if (['personalConsumption', 'health', 'education', 'housePurchase'].includes(purpose)) return 'CONSUMER'
  if (['retailTrade', 'manufacturingHandicraft', 'services', 'workingCapital'].includes(purpose)) return 'BUSINESS'
  return null
}

export function loanUse(financing = {}) {
  if (['CONSUMER', 'BUSINESS'].includes(financing.loanType)) {
    return { loanType: financing.loanType, loanTypeSource: 'ANSWERED' }
  }
  const loanType = loanTypeFromPurpose(financing.purpose)
  return loanType ? { loanType, loanTypeSource: 'DERIVED' } : {}
}

export function purposeFields(raw) {
  const [label, ...details] = String(raw).split(': ')
  const purpose = Object.keys(LOAN_USE_LABELS).find(key => LOAN_USE_LABELS[key] === label || key === label)
  return purpose ? { purpose, otherPurpose: details.join(': ') } : { purpose: 'other', otherPurpose: raw }
}
