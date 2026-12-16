import { formatDateTime } from '../../../utils/money.js'
import { enumLabel } from '../../../utils/displayLabels.js'
/**
 * RATIOS 5 Cs pilot — form mapping, validation and display helpers.
 * Contract: KREDIX-RATIOS-PILOT.md. No scoring happens here: every score, grade,
 * ratio, installment and collateral value is computed by the server.
 */

export const ADVISORY_LINE = 'Advisory only: authorised Kredix staff make the final decision.'

export const RATIOS_EDITABLE_STATUSES = ['PENDING', 'AWAITING_BORROWER_INFORMATION']

/** Application product → allowed `ratiosProduct` values (KREDIX-RATIOS-2/3 pilot scope). */
export const RATIOS_PILOT_PRODUCTS = {
  ASSET_FINANCE: ['Asset Finance'],
  FINANCE_LEASE: ['Finance Lease'],
  ASSET_FINANCING_LEASING: ['Asset Finance', 'Finance Lease'],
  MORTGAGE_FINANCE: ['Mortgage finance'],
  MONEY_LENDING: ['Money Lending'],
  FACTORING: ['Factoring'],
  PAWNSHOP: ['Pawnshop'],
}

/**
 * Age bands for householdComposition (KREDIX-RATIOS-3).
 * Values match the API enum (SCREAMING_SNAKE), not display labels.
 */
export const HOUSEHOLD_AGE_BANDS = [
  { value: 'UNDER_1', label: 'Under 1' },
  { value: 'AGE_1', label: '1 year' },
  { value: 'AGE_2_4', label: '2–4 years' },
  { value: 'AGE_5_9', label: '5–9 years' },
  { value: 'AGE_10_14', label: '10–14 years' },
  { value: 'AGE_15_17', label: '15–17 years' },
  { value: 'AGE_18_29', label: '18–29 years' },
  { value: 'AGE_30_59', label: '30–59 years' },
  { value: 'AGE_60_PLUS', label: '60+ years' },
]

/** Map legacy / display codes to the API enum. */
const HOUSEHOLD_AGE_BAND_ALIASES = {
  UNDER_1: 'UNDER_1',
  AGE_1: 'AGE_1',
  '1': 'AGE_1',
  '2-4': 'AGE_2_4',
  AGE_2_4: 'AGE_2_4',
  '5-9': 'AGE_5_9',
  AGE_5_9: 'AGE_5_9',
  '10-14': 'AGE_10_14',
  AGE_10_14: 'AGE_10_14',
  '15-17': 'AGE_15_17',
  AGE_15_17: 'AGE_15_17',
  '18-29': 'AGE_18_29',
  AGE_18_29: 'AGE_18_29',
  '30-59': 'AGE_30_59',
  AGE_30_59: 'AGE_30_59',
  '60+': 'AGE_60_PLUS',
  '60_PLUS': 'AGE_60_PLUS',
  AGE_60_PLUS: 'AGE_60_PLUS',
}

export function normalizeHouseholdAgeBand(value) {
  if (value == null || value === '') return ''
  const key = String(value).trim()
  return HOUSEHOLD_AGE_BAND_ALIASES[key] || HOUSEHOLD_AGE_BAND_ALIASES[key.toUpperCase()] || key
}

export const HOUSEHOLD_SEX_OPTIONS = [
  { value: 'MALE', label: 'Male' },
  { value: 'FEMALE', label: 'Female' },
]

export function newHouseholdMemberForm() {
  return { ageBand: '', sex: '' }
}

/**
 * Help text for the household members field. Kept in one place on purpose: the rule is
 * proposed under CLAR-043 and awaits stakeholder confirmation, so the wording may change.
 */
export const HOUSEHOLD_HELP_TEXT =
  'Add the applicant and everyone whose living costs this income pays for. Do not add people who live here but pay their own way.'

/** Longer explanation for the "Who to count?" popover under the household field. */
export const HOUSEHOLD_COUNT_GUIDE = {
  count: [
    'The applicant',
    'A spouse whose income is entered',
    'Children and other dependants',
    'Dependants who live elsewhere but are paid for from this income',
  ],
  doNotCount: ['A lodger or tenant', 'A working adult (e.g. a sibling) who covers their own costs'],
}

/** Server-computed; never sent in `inputs`. */
export const DERIVED_INPUT_KEYS = ['loanAmount', 'installment', 'totalRepayable', 'collateralForcedSaleValue']

export const MAX_GUARANTORS = 2

export function isRatiosPilotProduct(productType) {
  return Boolean(RATIOS_PILOT_PRODUCTS[productType])
}

/** Map a saved / prefilled product name onto the canonical option for this loan type. */
export function canonicalizeRatiosProduct(value, productType) {
  const raw = String(value ?? '').trim()
  if (!raw) return ''
  const allowed = RATIOS_PILOT_PRODUCTS[productType] || []
  const exact = allowed.find((option) => option === raw)
  if (exact) return exact
  const ci = allowed.find((option) => option.toLowerCase() === raw.toLowerCase())
  if (ci) return ci
  return raw
}

export function isRatiosEditableStatus(status) {
  return RATIOS_EDITABLE_STATUSES.includes(status)
}

export const ENUM_OPTIONS = {
  loanType: [
    { value: 'CONSUMER', label: 'Consumer' },
    { value: 'BUSINESS', label: 'Business' },
  ],
  employment: [
    { value: 'EMPLOYED', label: 'Employed' },
    { value: 'SELF_EMPLOYED', label: 'Self-employed' },
    { value: 'DOES_NOT_WORK', label: 'Does not work — deny' },
  ],
  bureauStatus: [
    { value: 'CLEAR', label: 'Clear' },
    { value: 'IN_ARREARS', label: 'In arrears, 1–89 days now' },
    { value: 'DEFAULT', label: 'Default / write-off / 90+ days — deny' },
  ],
  references: [
    { value: 'GOOD', label: 'Good' },
    { value: 'AVERAGE', label: 'Average' },
    { value: 'POOR', label: 'Poor' },
  ],
  statementScope: [
    { value: 'PERSONAL', label: "Applicant’s own statements" },
    { value: 'BUSINESS', label: 'Business bank statements' },
    { value: 'BOTH', label: 'Both' },
  ],
  statementActivity: [
    { value: 'REGULAR', label: 'Regular' },
    { value: 'PARTIAL', label: 'Partial' },
    { value: 'NONE', label: 'None or not provided' },
  ],
  incomeStability: [
    { value: 'HIGH', label: 'High' },
    { value: 'MEDIUM', label: 'Medium' },
    { value: 'LOW', label: 'Low' },
  ],
  sales: [
    { value: 'HIGH', label: 'High' },
    { value: 'MEDIUM', label: 'Medium' },
    { value: 'LOW', label: 'Low' },
  ],
  cashFlow: [
    { value: 'EXCELLENT', label: 'Excellent' },
    { value: 'AVERAGE', label: 'Average' },
    { value: 'POOR', label: 'Poor' },
  ],
  market: [
    { value: 'GROWING', label: 'Growing' },
    { value: 'NORMAL', label: 'Normal' },
    { value: 'SATURATED', label: 'Saturated' },
  ],
  securityRequired: [
    { value: 'NONE', label: 'None' },
    { value: 'GUARANTOR', label: 'Guarantor' },
    { value: 'COLLATERAL', label: 'Collateral' },
    { value: 'BOTH', label: 'Both' },
  ],
  collateralEaseOfSale: [
    { value: 'EASY', label: 'Easy' },
    { value: 'MODERATE', label: 'Moderate' },
    { value: 'DIFFICULT', label: 'Difficult' },
  ],
}

export const ENUM_FIELDS = Object.keys(ENUM_OPTIONS)

/** Whole-number counts at the top level of `inputs`. */
export const INTEGER_FIELDS = ['residenceMonths', 'currentJobMonths', 'worstDaysPastDue24Months']

export const AMOUNT_GROUPS = {
  assets: ['cashAndDeposits', 'land', 'housing', 'vehicles', 'sharesAndOther'],
  liabilities: ['personalLoans', 'overdrafts', 'otherDebts'],
  income: ['salary', 'commissions', 'professionalFees', 'investmentInterest', 'rent', 'other', 'spouseIncome'],
  expenses: [
    'food',
    'education',
    'basicServices',
    'transport',
    'housingRent',
    'vehicle',
    'other',
    'saccoMfiRepayments',
    'bankRepayments',
    'otherRepayments',
  ],
}

export const GUARANTOR_FINANCE_FIELDS = [
  'salary',
  'businessProfit',
  'otherIncome',
  'spouseSalary',
  'spouseBusinessProfit',
  'spouseOtherIncome',
  'food',
  'education',
  'basicServices',
  'transport',
  'housingRent',
  'vehicle',
  'otherExpenses',
  'saccoMfiRepayments',
  'bankRepayments',
  'otherRepayments',
  'installmentsGuaranteedForOthers',
]

export const FIELD_LABELS = {
  ratiosProduct: 'Scoring product',
  loanType: 'Loan type',
  residenceMonths: 'Months at current address',
  employment: 'Employment status',
  currentJobMonths: 'Months at current job or business',
  borrowedBefore: 'Has borrowed before',
  worstDaysPastDue24Months: 'Worst days past due (last 24 months)',
  bureauStatus: 'Current CRB status',
  references: 'References',
  statementScope: 'Statements reviewed',
  statementActivity: 'Statement activity (6 months)',
  householdComposition: 'Household composition',
  incomeStability: 'Income stability',
  sales: 'Sales',
  cashFlow: 'Cash flow',
  market: 'Market',
  securityRequired: 'Security required',
  collateralEaseOfSale: 'Collateral ease of sale',
  business: 'Business annex',
  'assets.cashAndDeposits': 'Cash and deposits',
  'assets.land': 'Land',
  'assets.housing': 'Housing',
  'assets.vehicles': 'Vehicles',
  'assets.sharesAndOther': 'Shares and other',
  'liabilities.personalLoans': 'Personal loans (balance)',
  'liabilities.overdrafts': 'Overdrafts (balance)',
  'liabilities.otherDebts': 'Other debts (balance)',
  'income.salary': 'Salary',
  'income.commissions': 'Commissions',
  'income.professionalFees': 'Professional fees',
  'income.investmentInterest': 'Investment interest',
  'income.rent': 'Rent received',
  'income.other': 'Other income',
  'income.spouseIncome': 'Spouse income',
  'income.spouseIncomeVerifiedWithConsent': 'Spouse income verified with consent',
  'expenses.food': 'Food',
  'expenses.education': 'Education',
  'expenses.basicServices': 'Basic services',
  'expenses.transport': 'Transport',
  'expenses.housingRent': 'Housing rent',
  'expenses.vehicle': 'Vehicle',
  'expenses.other': 'Other expenses',
  'expenses.saccoMfiRepayments': 'SACCO / MFI repayments',
  'expenses.bankRepayments': 'Bank repayments',
  'expenses.otherRepayments': 'Other repayments',
}

export const GUARANTOR_FINANCE_LABELS = {
  salary: 'Salary',
  businessProfit: 'Business profit',
  otherIncome: 'Other income',
  spouseSalary: 'Spouse salary',
  spouseBusinessProfit: 'Spouse business profit',
  spouseOtherIncome: 'Spouse other income',
  food: 'Food',
  education: 'Education',
  basicServices: 'Basic services',
  transport: 'Transport',
  housingRent: 'Housing rent',
  vehicle: 'Vehicle',
  otherExpenses: 'Other expenses',
  saccoMfiRepayments: 'SACCO / MFI repayments',
  bankRepayments: 'Bank repayments',
  otherRepayments: 'Other repayments',
  installmentsGuaranteedForOthers: 'Installments guaranteed for others',
}

export const RECOMMENDATION_LABELS = {
  DENY: 'Deny',
  INCOMPLETE: 'Incomplete',
  NOT_RECOMMENDED: 'Not recommended',
  REVIEW: 'Review',
  RECOMMEND: 'Recommend',
}

export const C_KEYS = ['character', 'capital', 'capacity', 'conditions', 'collateral']
export const C_CODES = ['CHARACTER', 'CAPITAL', 'CAPACITY', 'CONDITIONS', 'COLLATERAL']

// ---------------------------------------------------------------------------
// Form <-> inputs
// ---------------------------------------------------------------------------

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function numberToText(value) {
  if (value === null || value === undefined) return ''
  return String(value)
}

function boolToText(value) {
  if (value === true) return 'true'
  if (value === false) return 'false'
  return ''
}

function textToBool(text) {
  if (text === 'true') return true
  if (text === 'false') return false
  return null
}

function normalizeNumberText(text) {
  return String(text ?? '').replace(/[\s,_]/g, '')
}

/** '' → null; valid decimal → number; anything else → the raw text (validation reports it). */
export function parseAmountText(text) {
  const raw = normalizeNumberText(text)
  if (!raw) return null
  if (!/^-?\d+(\.\d+)?$/.test(raw)) return raw
  return Number(raw)
}

function emptyGuarantorForm() {
  return {
    hasOtherLoansOrGuarantees: '',
    finances: Object.fromEntries(GUARANTOR_FINANCE_FIELDS.map((key) => [key, ''])),
  }
}

export function newGuarantorForm() {
  return emptyGuarantorForm()
}

function householdMemberFromServer(row) {
  const next = newHouseholdMemberForm()
  if (!isPlainObject(row)) return next
  next.ageBand = normalizeHouseholdAgeBand(row.ageBand)
  next.sex = row.sex ?? ''
  return next
}

function householdMemberPayload(row) {
  const ageBand = normalizeHouseholdAgeBand(row?.ageBand)
  const sex = row?.sex || null
  if (!ageBand || !sex) return null
  return { ageBand, sex }
}

/** Server `inputs` (or null) → editable form state. Empty/unknown stays '' (distinct from 0). */
export function formFromInputs(inputs, { productType } = {}) {
  const source = isPlainObject(inputs) ? inputs : {}
  const form = {
    ratiosProduct: canonicalizeRatiosProduct(source.ratiosProduct, productType),
    borrowedBefore: boolToText(source.borrowedBefore),
    legacyHouseholdMembers: source.householdMembers ?? null,
  }
  for (const key of ENUM_FIELDS) form[key] = source[key] ?? ''
  for (const key of INTEGER_FIELDS) form[key] = numberToText(source[key])
  for (const [group, keys] of Object.entries(AMOUNT_GROUPS)) {
    const values = isPlainObject(source[group]) ? source[group] : {}
    form[group] = Object.fromEntries(keys.map((key) => [key, numberToText(values[key])]))
  }
  form.income.spouseIncomeVerifiedWithConsent = boolToText(source.income?.spouseIncomeVerifiedWithConsent)
  form.guarantors = (Array.isArray(source.guarantors) ? source.guarantors : []).map((row) => {
    const next = emptyGuarantorForm()
    next.hasOtherLoansOrGuarantees = boolToText(row?.hasOtherLoansOrGuarantees)
    const finances = isPlainObject(row?.finances) ? row.finances : {}
    for (const key of GUARANTOR_FINANCE_FIELDS) next.finances[key] = numberToText(finances[key])
    return next
  })
  form.householdComposition = (Array.isArray(source.householdComposition) ? source.householdComposition : []).map(
    householdMemberFromServer,
  )
  return form
}

function allNull(object) {
  return Object.values(object).every((value) => value === null)
}

/**
 * Form → `inputs` for PUT. Unknown keys from `base` (the server copy) are preserved;
 * derived server-only keys are always dropped.
 */
export function inputsFromForm(form, base = null, { productType } = {}) {
  const source = isPlainObject(base) ? base : {}
  const inputs = { ...source }
  for (const key of DERIVED_INPUT_KEYS) delete inputs[key]

  inputs.ratiosProduct =
    canonicalizeRatiosProduct(form.ratiosProduct, productType) ||
    String(form.ratiosProduct ?? '').trim() ||
    null
  for (const key of ENUM_FIELDS) inputs[key] = form[key] || null
  for (const key of INTEGER_FIELDS) inputs[key] = parseAmountText(form[key])
  inputs.borrowedBefore = textToBool(form.borrowedBefore)

  for (const [group, keys] of Object.entries(AMOUNT_GROUPS)) {
    const parsed = Object.fromEntries(keys.map((key) => [key, parseAmountText(form[group]?.[key])]))
    if (group === 'income') {
      parsed.spouseIncomeVerifiedWithConsent = textToBool(form.income?.spouseIncomeVerifiedWithConsent)
    }
    const existing = isPlainObject(source[group]) ? source[group] : null
    inputs[group] = !existing && allNull(parsed) ? (source[group] ?? null) : { ...(existing || {}), ...parsed }
  }

  const formGuarantors = Array.isArray(form.guarantors) ? form.guarantors : []
  const baseGuarantors = Array.isArray(source.guarantors) ? source.guarantors : []
  if (!formGuarantors.length && !baseGuarantors.length) {
    inputs.guarantors = source.guarantors ?? null
  } else {
    inputs.guarantors = formGuarantors.map((row, index) => {
      const prior = isPlainObject(baseGuarantors[index]) ? baseGuarantors[index] : {}
      const priorFinances = isPlainObject(prior.finances) ? prior.finances : {}
      return {
        ...prior,
        hasOtherLoansOrGuarantees: textToBool(row.hasOtherLoansOrGuarantees),
        finances: {
          ...priorFinances,
          ...Object.fromEntries(
            GUARANTOR_FINANCE_FIELDS.map((key) => [key, parseAmountText(row.finances?.[key])]),
          ),
        },
      }
    })
  }

  const formHousehold = Array.isArray(form.householdComposition) ? form.householdComposition : []
  const composition = formHousehold.map(householdMemberPayload).filter(Boolean)
  if (composition.length) {
    inputs.householdComposition = composition
    // Schema still includes headcount; keep it aligned with the member list.
    inputs.householdMembers = composition.length
  } else if (Array.isArray(source.householdComposition) && source.householdComposition.length) {
    inputs.householdComposition = null
    inputs.householdMembers = null
  } else {
    inputs.householdComposition = source.householdComposition ?? null
    if (form.legacyHouseholdMembers != null && form.legacyHouseholdMembers !== '') {
      inputs.householdMembers = Number(form.legacyHouseholdMembers)
      if (!Number.isFinite(inputs.householdMembers)) inputs.householdMembers = source.householdMembers ?? null
    } else {
      inputs.householdMembers = source.householdMembers ?? null
    }
  }

  // Business annex is no longer officer-edited in the UI; keep whatever the server already has.
  if (source.business !== undefined) inputs.business = source.business
  else if (!('business' in inputs)) inputs.business = null
  return inputs
}

// ---------------------------------------------------------------------------
// Validation (format only — the server owns every business rule)
// ---------------------------------------------------------------------------

export function amountError(text, { integer = false } = {}) {
  const raw = normalizeNumberText(text)
  if (!raw) return null
  if (raw.startsWith('-')) return 'Cannot be negative.'
  if (!/^\d+(\.\d+)?$/.test(raw)) return 'Enter a number.'
  const [whole, decimals = ''] = raw.split('.')
  if (integer && decimals.replace(/0+$/, '')) return 'Enter a whole number.'
  if (whole.replace(/^0+(?=\d)/, '').length > 15) return 'At most 15 digits before the decimal point.'
  if (decimals.length > 6) return 'At most 6 decimal places.'
  return null
}

/** Returns `{ [path]: message }`; empty object means the form can be sent. */
export function validateRatiosForm(form, { productType } = {}) {
  const errors = {}
  if (form.statementScope && !form.statementActivity) {
    errors.statementScope = 'Choose a statement activity rating or clear the statements reviewed field.'
  }
  const product = canonicalizeRatiosProduct(form.ratiosProduct, productType)
  const allowed = RATIOS_PILOT_PRODUCTS[productType]
  if (!product) errors.ratiosProduct = 'Choose the scoring product.'
  else if (product.length > 64) errors.ratiosProduct = 'At most 64 characters.'
  else if (allowed && !allowed.includes(product)) {
    errors.ratiosProduct = `Must be ${allowed.join(' or ')} for this application.`
  }

  for (const key of INTEGER_FIELDS) {
    const message = amountError(form[key], { integer: true })
    if (message) errors[key] = message
  }
  for (const [group, keys] of Object.entries(AMOUNT_GROUPS)) {
    for (const key of keys) {
      const message = amountError(form[group]?.[key])
      if (message) errors[`${group}.${key}`] = message
    }
  }

  const guarantors = Array.isArray(form.guarantors) ? form.guarantors : []
  if (guarantors.length > MAX_GUARANTORS) errors.guarantors = `At most ${MAX_GUARANTORS} guarantors.`
  guarantors.forEach((row, index) => {
    for (const key of GUARANTOR_FINANCE_FIELDS) {
      const message = amountError(row.finances?.[key])
      if (message) errors[`guarantors.${index}.finances.${key}`] = message
    }
  })

  const household = Array.isArray(form.householdComposition) ? form.householdComposition : []
  const allowedBands = new Set(HOUSEHOLD_AGE_BANDS.map((item) => item.value))
  const allowedSex = new Set(HOUSEHOLD_SEX_OPTIONS.map((item) => item.value))
  household.forEach((row, index) => {
    const band = normalizeHouseholdAgeBand(row.ageBand)
    const partial = Boolean(band || row.sex)
    if (!partial) return
    if (!band || !allowedBands.has(band)) {
      errors[`householdComposition.${index}.ageBand`] = 'Choose an age band.'
    }
    if (!row.sex || !allowedSex.has(row.sex)) {
      errors[`householdComposition.${index}.sex`] = 'Choose male or female.'
    }
  })

  return errors
}

/** Non-blocking hints shown next to the form. */
export function ratiosFormWarnings(form) {
  const warnings = []
  const spouse = parseAmountText(form.income?.spouseIncome)
  if (typeof spouse === 'number' && spouse > 0 && form.income?.spouseIncomeVerifiedWithConsent !== 'true') {
    warnings.push('Spouse income is only counted when it is verified with the spouse’s consent.')
  }
  if (form.borrowedBefore === 'false' && String(form.worstDaysPastDue24Months ?? '').trim()) {
    warnings.push('First-time borrower: worst days past due is not needed.')
  }
  const household = Array.isArray(form.householdComposition) ? form.householdComposition : []
  const hasComposition = household.some((row) => row.ageBand || row.sex)
  if (!hasComposition && form.legacyHouseholdMembers != null && form.legacyHouseholdMembers !== '') {
    warnings.push(
      'Capacity now needs each household member by age band and sex. A headcount alone leaves Capacity incomplete under the current rule set.',
    )
  }
  return warnings
}

// ---------------------------------------------------------------------------
// Comparison
// ---------------------------------------------------------------------------

function flatten(value, prefix, out) {
  if (Array.isArray(value)) {
    if (!value.length) out[prefix] = '[]'
    value.forEach((item, index) => flatten(item, prefix ? `${prefix}.${index}` : String(index), out))
  } else if (isPlainObject(value)) {
    const keys = Object.keys(value)
    if (!keys.length && prefix) out[prefix] = '{}'
    for (const key of keys) flatten(value[key], prefix ? `${prefix}.${key}` : key, out)
  } else if (prefix) {
    out[prefix] = value === undefined ? null : value
  }
  return out
}

/**
 * Paths whose values differ between two `inputs` objects (nulls and missing keys are equal).
 * Server-derived keys are ignored because they are never sent.
 */
export function diffInputPaths(a, b) {
  const left = flatten(a ?? {}, '', {})
  const right = flatten(b ?? {}, '', {})
  const paths = new Set([...Object.keys(left), ...Object.keys(right)])
  return [...paths]
    .filter((path) => !DERIVED_INPUT_KEYS.includes(path.split('.')[0]))
    .filter((path) => (left[path] ?? null) !== (right[path] ?? null))
    .sort()
}

export function labelForPath(path) {
  if (FIELD_LABELS[path]) return FIELD_LABELS[path]
  const match = /^guarantors\.(\d+)\.(?:finances\.)?(\w+)$/.exec(path)
  if (match) {
    const label = GUARANTOR_FINANCE_LABELS[match[2]] || (match[2] === 'hasOtherLoansOrGuarantees'
      ? 'Has other loans or guarantees'
      : match[2])
    return `Guarantor ${Number(match[1]) + 1} · ${label}`
  }
  const household = /^householdComposition\.(\d+)\.(ageBand|sex)$/.exec(path)
  if (household) {
    const field = household[2] === 'ageBand' ? 'Age band' : 'Sex'
    return `Household member ${Number(household[1]) + 1} · ${field}`
  }
  if (path.startsWith('business')) return `Business annex (${path.replace(/^business\.?/, '') || 'all'})`
  return path
}

/** True when the inputs were saved after the displayed result was evaluated. */
export function isResultStale(view, resultResponse) {
  const entered = Date.parse(view?.enteredAt ?? '')
  const evaluated = Date.parse(resultResponse?.evaluatedAt ?? '')
  if (!Number.isFinite(entered) || !Number.isFinite(evaluated)) return false
  return entered > evaluated
}

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

const ERROR_KINDS = {
  RATIOS_DISABLED: {
    kind: 'disabled',
    readOnly: true,
    message: 'Credit scoring is unavailable right now. Past results remain visible.',
  },
  RATIOS_RULES_NOT_APPROVED: {
    kind: 'rulesNotApproved',
    readOnly: true,
    message: 'Credit scoring is unavailable until the scoring rules are approved. Contact support.',
  },
  RATIOS_LOAN_NOT_APPRAISABLE: {
    kind: 'notAppraisable',
    readOnly: true,
    message: 'This loan is past pending review. Scoring history is read-only.',
  },
  RATIOS_PRODUCT_NOT_IN_PILOT: {
    kind: 'productNotInPilot',
    readOnly: true,
    message: 'Credit scoring is not available for this product.',
  },
  RATIOS_INPUTS_CHANGED: {
    kind: 'conflict',
    readOnly: false,
    message: 'Another officer saved appraisal facts for this loan. Your unsaved edits are kept below.',
  },
  RATIOS_INPUTS_MISSING: {
    kind: 'inputsMissing',
    readOnly: false,
    message: 'Save the appraisal inputs before running the analysis.',
  },
  RATIOS_INVALID_INPUT: { kind: 'invalid', readOnly: false, message: null },
  VALIDATION_FAILED: { kind: 'invalid', readOnly: false, message: null },
}

const META_KEYS = new Set([
  'success',
  'message',
  'code',
  'status',
  'error',
  'errorCode',
  'timestamp',
  'path',
  'blockers',
  'pendingMandatoryConditionIds',
  'requiredAuthority',
  'currentVersion',
  'data',
])

/** Field-level messages from a 400 body, e.g. `["expenses.food: cannot be negative"]`. */
export function fieldErrorsFromError(error) {
  const details = error?.details
  const sources = [details, details?.data, details?.errors, details?.fieldErrors]
  const lines = []
  for (const source of sources) {
    if (Array.isArray(source)) {
      for (const item of source) {
        if (typeof item === 'string') lines.push(item)
        else if (item?.field && (item.message || item.defaultMessage)) {
          lines.push(`${item.field}: ${item.message || item.defaultMessage}`)
        }
      }
    } else if (isPlainObject(source)) {
      for (const [key, value] of Object.entries(source)) {
        if (!META_KEYS.has(key) && typeof value === 'string') lines.push(`${key}: ${value}`)
      }
    }
  }
  return [...new Set(lines)]
}

/**
 * Map an API error to `{ kind, code, message, readOnly, fieldErrors }`.
 * `kind`: forbidden | notFound | disabled | rulesNotApproved | notAppraisable |
 * productNotInPilot | conflict | inputsMissing | invalid | unavailable | other
 */
function safeErrorMessage(error, fallback) {
  const text = typeof error === 'string' ? error : error?.message
  if (!text || typeof text !== 'string') return fallback
  if (
    /\/api\//i.test(text) ||
    /\b(GET|POST|PUT|PATCH|DELETE)\s+\//i.test(text) ||
    /\b[A-Z]{3,}_[A-Z0-9_]{3,}\b/.test(text)
  ) {
    return fallback
  }
  return text.trim() || fallback
}

export function describeRatiosError(error) {
  const status = error?.status || 0
  const code = error?.code || null
  if (status === 403) {
    return {
      kind: 'forbidden',
      code,
      readOnly: true,
      message: 'Credit scoring is not available to your account.',
      fieldErrors: [],
    }
  }
  if (status === 404) {
    return { kind: 'notFound', code, readOnly: true, message: 'This loan was not found.', fieldErrors: [] }
  }
  const known = code ? ERROR_KINDS[code] : null
  if (known) {
    return {
      kind: known.kind,
      code,
      readOnly: known.readOnly,
      message: known.message || safeErrorMessage(error, 'Please check the appraisal inputs.'),
      fieldErrors: known.kind === 'invalid' ? fieldErrorsFromError(error) : [],
    }
  }
  if (status === 400) {
    return {
      kind: 'invalid',
      code,
      readOnly: false,
      message: safeErrorMessage(error, 'Please check the appraisal inputs.'),
      fieldErrors: fieldErrorsFromError(error),
    }
  }
  if (!status || status >= 500) {
    return {
      kind: 'unavailable',
      code,
      readOnly: false,
      message: 'Credit scoring did not respond. No score is shown until analysis completes.',
      fieldErrors: [],
    }
  }
  return {
    kind: 'other',
    code,
    readOnly: false,
    message: 'Credit scoring could not be completed.',
    fieldErrors: [],
  }
}

/**
 * Save inputs, then optionally evaluate. Evaluation never runs if the save fails.
 * An evaluation failure is returned (not thrown) so the caller keeps the saved state.
 *
 * D10: every successful PUT may already score and return `latestResult`. Prefer that
 * and only call POST /evaluate when the save response has no result (older servers)
 * or the caller is re-analysing after loan/collateral changes.
 */
export async function saveThenEvaluate({ save, evaluate, version, inputs, evaluateAfter = false }) {
  const saved = await save({ version: version ?? null, inputs })
  if (!evaluateAfter) return { saved, evaluated: null, evaluateError: null }
  if (saved?.latestResult) {
    return { saved, evaluated: saved.latestResult, evaluateError: null }
  }
  try {
    const evaluated = await evaluate()
    return { saved, evaluated, evaluateError: null }
  } catch (evaluateError) {
    return { saved, evaluated: null, evaluateError }
  }
}

// ---------------------------------------------------------------------------
// Display formatting (presentation only)
// ---------------------------------------------------------------------------

function finite(value) {
  if (value === null || value === undefined || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

/** 0.584 → "58.4%"; null → "—". */
export function formatFraction(value) {
  const n = finite(value)
  if (n === null) return '—'
  const pct = Math.round(n * 1000) / 10
  return `${Number.isInteger(pct) ? pct : pct.toFixed(1)}%`
}

/** 0.9339 → "0.93x". */
export function formatCoverage(value) {
  const n = finite(value)
  return n === null ? '—' : `${n.toFixed(2)}x`
}

/** Whole RWF, e.g. 402500.0 → "RWF 402,500". */
export function formatWholeRwf(value) {
  const n = finite(value)
  return n === null ? '—' : `RWF ${Math.round(n).toLocaleString('en-US')}`
}

const FRACTION_FIGURES = new Set([
  'currentIndebtedness',
  'indebtednessWithLoan',
  'installmentToNetIncome',
  'expensesToIncomeBeforeLoan',
  'expensesToIncomeWithLoan',
])
const COVERAGE_FIGURES = new Set(['guarantorCoverage', 'collateralValueCoverage'])
const MONEY_FIGURES = new Set([
  'installment',
  'expectedInstallment',
  'loanAmount',
  'totalRepayable',
  'totalAssets',
  'totalLiabilities',
  'equity',
  'totalEligibleIncome',
  'totalExpenses',
  'netIncome',
  'businessProfit',
  'livingCosts',
  'basicExpensesPerPerson',
  'livingCostFloor',
  'livingCostMinimum',
  'householdLivingCostMinimum',
  'povertyLinePerAdultEquivalent',
])

export const FIGURE_LABELS = {
  totalAssets: 'Total assets',
  totalLiabilities: 'Total liabilities',
  equity: 'Equity',
  currentIndebtedness: 'Current indebtedness',
  indebtednessWithLoan: 'Indebtedness with this loan',
  totalEligibleIncome: 'Total eligible income',
  totalExpenses: 'Total expenses',
  netIncome: 'Net income',
  installmentToNetIncome: 'Installment / net income',
  expensesToIncomeBeforeLoan: 'Expenses / income before loan',
  expensesToIncomeWithLoan: 'Expenses / income with loan',
  businessSectionApplies: 'Business section applies',
  guarantorCoverage: 'Guarantor coverage',
  collateralValueCoverage: 'Collateral value coverage',
  productInScope: 'Product in scope',
  exposure: 'Exposure',
  businessProfit: 'Business profit',
  livingCosts: 'Living costs',
  unexpectedExpenseMargin: 'Unexpected expense margin',
  basicExpensesPerPerson: 'Basic expenses per person',
  monthsToRepayCurrentDebts: 'Months to repay current debts',
  adultEquivalents: 'Adult equivalents',
  livingCostFloor: 'Living-cost floor',
  livingCostMinimum: 'Living-cost minimum',
  householdLivingCostMinimum: 'Household living-cost minimum',
  povertyLinePerAdultEquivalent: 'Poverty line per adult equivalent',
}

export function formatFigure(key, value) {
  if (value === null || value === undefined) return '—'
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (Array.isArray(value)) {
    if (!value.length) return '—'
    return value.map((item) => formatFigure(key, item)).join(', ')
  }
  if (COVERAGE_FIGURES.has(key)) return formatCoverage(value)
  if (FRACTION_FIGURES.has(key)) return formatFraction(value)
  if (MONEY_FIGURES.has(key)) return formatWholeRwf(value)
  if (typeof value === 'number') return String(Math.round(value * 10000) / 10000)
  return String(value)
}

function driverHaystack(driver) {
  return [driver?.code, driver?.input, driver?.label, driver?.title, driver?.check, driver?.whatToCheck]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
}

function pctFromDriverOrFigure(driver, figureValue) {
  if (figureValue != null && figureValue !== '') return formatFraction(figureValue)
  const fromLabel = String(driver?.label || driver?.title || '').match(/(\d+(?:\.\d+)?)\s*%/)
  if (fromLabel) return `${fromLabel[1]}%`
  if (driver?.value != null && typeof driver.value === 'number' && driver.value <= 1.5) {
    return formatFraction(driver.value)
  }
  return null
}

/**
 * Brief plain-language copy for a scoring driver card.
 * Uses server labels + figures when present; does not change scores.
 */
export function plainDriverCopy(driver, figures = {}) {
  if (!driver || typeof driver !== 'object') return { title: 'Factor', body: null }
  const hay = driverHaystack(driver)
  const serverTitle = driver.label || driver.title || driver.input || driver.code || 'Factor'
  const fallbackBody = driver.check || driver.whatToCheck || null

  if (
    hay.includes('expenses and installment') ||
    hay.includes('expenses/income with') ||
    hay.includes('expensestoincomewithloan') ||
    (hay.includes('installment') && hay.includes('share of income') && !hay.includes('before'))
  ) {
    const pct = pctFromDriverOrFigure(driver, figures.expensesToIncomeWithLoan)
    return {
      title: pct ? `Burden with this loan (${pct})` : 'Burden with this loan',
      body: pct
        ? `After living costs, other repayments, and this loan’s installment, about ${pct} of income is spoken for — too high for a strong Capacity score.`
        : 'After living costs, other repayments, and this loan’s installment, too much of income is already spoken for.',
    }
  }

  if (
    hay.includes('before the loan') ||
    hay.includes('before loan') ||
    hay.includes('expensestoincomebeforeloan') ||
    (hay.includes('expenses as a share') && hay.includes('before'))
  ) {
    const pct = pctFromDriverOrFigure(driver, figures.expensesToIncomeBeforeLoan)
    return {
      title: pct ? `Burden before this loan (${pct})` : 'Burden before this loan',
      body: pct
        ? `Even without this loan, expenses and other repayments already take about ${pct} of income — affordability was already tight.`
        : 'Even without this loan, expenses and other repayments already take a large share of income.',
    }
  }

  if (hay.includes('installment') && (hay.includes('net income') || hay.includes('installmenttonetincome'))) {
    const pct = pctFromDriverOrFigure(driver, figures.installmentToNetIncome)
    return {
      title: pct ? `Installment vs net income (${pct})` : 'Installment vs net income',
      body: pct
        ? `This loan’s installment would use about ${pct} of net income after living costs.`
        : 'This loan’s installment would use a large share of net income after living costs.',
    }
  }

  if (hay.includes('indebtedness') && hay.includes('with')) {
    const pct = pctFromDriverOrFigure(driver, figures.indebtednessWithLoan)
    return {
      title: pct ? `Debts with this loan (${pct})` : 'Debts with this loan',
      body: pct
        ? `With this loan, debts would be about ${pct} of assets — high indebtedness.`
        : 'With this loan, debts would be high relative to assets.',
    }
  }

  if (hay.includes('living cost') || hay.includes('poverty') || hay.includes('basket')) {
    return {
      title: serverTitle,
      body: 'Declared living costs look low for this household size — confirm the expense figures.',
    }
  }

  return { title: serverTitle, body: fallbackBody }
}

/** Pair each C result with its explanation component by code (fallback: order). */
export function componentFor(explanations, index) {
  const components = Array.isArray(explanations?.components) ? explanations.components : []
  return components.find((item) => item?.code === C_CODES[index]) || components[index] || null
}

/** Officer-facing question for each appraisal input. Presentation only — does not change scoring. */
export const INPUT_QUESTIONS = {
  ratiosProduct: 'Which scoring product applies for this loan?',
  loanType: 'Is this a consumer or business loan?',
  residenceMonths: 'How many months has the applicant lived at the current address?',
  employment: 'What is the applicant’s employment status?',
  currentJobMonths: 'How many months has the applicant been in the current job or business?',
  borrowedBefore: 'Has the applicant borrowed before?',
  worstDaysPastDue24Months: 'What was the worst days past due in the last 24 months?',
  bureauStatus: 'What is the current CRB / bureau status?',
  references: 'How would you rate the applicant’s references?',
  statementActivity: 'What does 6-month statement activity show?',
  householdComposition: 'Who lives in the household (each member by age band and sex, including the applicant)?',
  householdMembers: 'Who lives in the household (each member by age band and sex, including the applicant)?',
  incomeStability: 'How stable is the applicant’s income?',
  sales: 'How would you rate sales? (needed for business files)',
  cashFlow: 'How would you rate cash flow? (needed for business files)',
  market: 'How would you describe the market? (needed for business files)',
  securityRequired: 'What security is required for this loan?',
  collateralEaseOfSale: 'How easy is the collateral to sell?',
  'assets.cashAndDeposits': 'What is the cash and deposits balance?',
  'assets.land': 'What is the land value?',
  'assets.housing': 'What is the housing value?',
  'assets.vehicles': 'What is the vehicles value?',
  'assets.sharesAndOther': 'What is the shares and other assets value?',
  'liabilities.personalLoans': 'What is the outstanding personal-loan balance?',
  'liabilities.overdrafts': 'What is the outstanding overdraft balance?',
  'liabilities.otherDebts': 'What is the outstanding other-debts balance?',
  'income.salary': 'What is monthly salary?',
  'income.commissions': 'What is monthly commission income?',
  'income.professionalFees': 'What is monthly professional-fee income?',
  'income.investmentInterest': 'What is monthly investment interest?',
  'income.rent': 'What is monthly rent received?',
  'income.other': 'What is other monthly income?',
  'income.spouseIncome': 'What is monthly spouse income?',
  'income.spouseIncomeVerifiedWithConsent': 'Was spouse income verified with consent?',
  'expenses.food': 'What is monthly food spend?',
  'expenses.education': 'What is monthly education spend?',
  'expenses.basicServices': 'What is monthly basic-services spend?',
  'expenses.transport': 'What is monthly transport spend?',
  'expenses.housingRent': 'What is monthly housing rent?',
  'expenses.vehicle': 'What is monthly vehicle spend?',
  'expenses.other': 'What is other monthly expenses?',
  'expenses.saccoMfiRepayments': 'What is monthly SACCO / MFI repayments?',
  'expenses.bankRepayments': 'What is monthly bank repayments?',
  'expenses.otherRepayments': 'What is other monthly repayments?',
}

/**
 * Server / workbook phrases and derived figure keys → real form field or `section.*`.
 * Used so unanswered "Go" jumps land on an editable control.
 */
const APPRAISAL_JUMP_ALIASES = {
  totalassets: 'section.capital',
  totalliabilities: 'section.capital',
  equity: 'section.capital',
  balancesheet: 'section.capital',
  'total assets': 'section.capital',
  'total assets (balance sheet)': 'section.capital',
  'total liabilities': 'section.capital',
  'total liabilities (balance sheet)': 'section.capital',
  householdmembers: 'householdComposition',
  householdcomposition: 'householdComposition',
  'household members': 'householdComposition',
  'household members (age band and sex of each)': 'householdComposition',
  'who lives in the household (each member by age band and sex, including the applicant)?':
    'householdComposition',
  incomestability: 'incomeStability',
  'income stability': 'incomeStability',
  'stability of main income': 'incomeStability',
  'how stable is the applicant’s income?': 'incomeStability',
  'how stable is the applicant\'s income?': 'incomeStability',
}

export function normalizeInputKey(name) {
  const raw = String(name || '').trim()
  if (!raw) return ''
  if (INPUT_QUESTIONS[raw] || FIELD_LABELS[raw]) return raw
  const needle = raw.toLowerCase().replace(/\s+/g, ' ')
  const compact = needle.replace(/[^a-z0-9]+/g, '')
  const alias = APPRAISAL_JUMP_ALIASES[needle] || APPRAISAL_JUMP_ALIASES[compact]
  if (alias && !alias.startsWith('section.')) return alias
  const fromLabel = Object.keys(FIELD_LABELS).find((key) => String(FIELD_LABELS[key]).toLowerCase() === needle)
  if (fromLabel) return fromLabel
  const fromQuestion = Object.keys(INPUT_QUESTIONS).find((key) => INPUT_QUESTIONS[key].toLowerCase() === needle)
  if (fromQuestion) return fromQuestion
  const loose = Object.keys(FIELD_LABELS).find((key) => {
    const label = String(FIELD_LABELS[key]).toLowerCase()
    return needle.includes(label) || label.includes(needle)
  })
  return loose || raw
}

/**
 * Resolve an unanswered-question name to a `data-ratios-field` path or `section.*` target.
 */
export function resolveAppraisalJumpPath(name) {
  const raw = String(name || '').trim()
  if (!raw) return ''
  if (raw.startsWith('section.')) return raw
  const needle = raw.toLowerCase().replace(/\s+/g, ' ')
  const compact = needle.replace(/[^a-z0-9]+/g, '')
  const alias = APPRAISAL_JUMP_ALIASES[needle] || APPRAISAL_JUMP_ALIASES[compact]
  if (alias) return alias
  const normalized = normalizeInputKey(raw)
  if (normalized && (INPUT_QUESTIONS[normalized] || FIELD_LABELS[normalized] || normalized.includes('.'))) {
    return normalized
  }
  if (normalized === 'householdMembers') return 'householdComposition'
  if (normalized === 'totalAssets' || normalized === 'totalLiabilities' || normalized === 'equity') {
    return 'section.capital'
  }
  return normalized || raw
}

export function questionForInput(name) {
  const raw = String(name || '').trim()
  if (!raw) return ''
  const key = normalizeInputKey(raw)
  if (INPUT_QUESTIONS[key]) return INPUT_QUESTIONS[key]
  if (INPUT_QUESTIONS[raw]) return INPUT_QUESTIONS[raw]
  const jump = resolveAppraisalJumpPath(raw)
  if (jump && INPUT_QUESTIONS[jump]) return INPUT_QUESTIONS[jump]
  if (FIGURE_LABELS[key] || FIGURE_LABELS[raw]) {
    const figure = FIGURE_LABELS[key] || FIGURE_LABELS[raw]
    return key === 'totalAssets' || raw.toLowerCase().includes('total assets')
      ? 'Total assets (balance sheet)'
      : figure
  }
  const labelled = labelForPath(key === raw ? raw : key)
  if (raw.endsWith('?')) return raw
  return labelled && labelled !== raw ? labelled : raw
}

function isBlankAnswer(value) {
  return value == null || value === ''
}

/**
 * Unanswered appraisal questions the server listed on a RATIOS result.
 * Uses `missingInputs` and blank `items[].value` only — does not infer extra gaps.
 */
export function collectUnansweredQuestions(result) {
  if (!result || typeof result !== 'object') return []
  const groups = []
  for (const key of C_KEYS) {
    const c = result[key]
    if (!c || typeof c !== 'object') continue
    const seen = new Set()
    const questions = []
    const add = (name) => {
      const question = questionForInput(name)
      if (!question || seen.has(question)) return
      seen.add(question)
      questions.push({ input: name, question })
    }
    for (const name of Array.isArray(c.missingInputs) ? c.missingInputs : []) add(name)
    for (const item of Array.isArray(c.items) ? c.items : []) {
      if (isBlankAnswer(item?.value)) add(item.input)
    }
    if (!questions.length) continue
    groups.push({
      key,
      name: c.name || key,
      status: c.status || null,
      questions,
    })
  }
  return groups
}

/** Normalized input paths the last score still lists as unanswered. */
export function collectUnansweredInputKeys(result) {
  const keys = new Set()
  for (const group of collectUnansweredQuestions(result)) {
    for (const item of group.questions) {
      const path = resolveAppraisalJumpPath(item.input) || normalizeInputKey(item.input) || item.input
      if (!path) continue
      keys.add(path)
      // Keep original key too so field-level missing styles still match server names.
      const normalized = normalizeInputKey(item.input)
      if (normalized && normalized !== path) keys.add(normalized)
      if (item.input && item.input !== path) keys.add(item.input)
    }
  }
  return keys
}

/** True when any unanswered path belongs to this appraisal C section. */
export function isAppraisalSectionIncomplete(sectionKey, missingFields) {
  if (!sectionKey || !missingFields) return false
  const missing = missingFields instanceof Set ? missingFields : new Set(missingFields)
  if (missing.has(`section.${sectionKey}`)) return true
  for (const raw of missing) {
    const path = resolveAppraisalJumpPath(raw) || String(raw)
    if (path === `section.${sectionKey}`) return true
    if (sectionKey === 'character') {
      if (
        [
          'residenceMonths',
          'employment',
          'currentJobMonths',
          'borrowedBefore',
          'worstDaysPastDue24Months',
          'bureauStatus',
          'references',
          'statementActivity',
        ].includes(path)
      ) {
        return true
      }
    }
    if (sectionKey === 'capital' && (path.startsWith('assets.') || path.startsWith('liabilities.'))) {
      return true
    }
    if (
      sectionKey === 'capacity' &&
      (path.startsWith('income.') ||
        path.startsWith('expenses.') ||
        path === 'householdComposition' ||
        path === 'householdMembers' ||
        path.startsWith('householdComposition.'))
    ) {
      return true
    }
    if (sectionKey === 'conditions' && ['incomeStability', 'sales', 'cashFlow', 'market'].includes(path)) {
      return true
    }
    if (sectionKey === 'collateral' && ['securityRequired', 'collateralEaseOfSale'].includes(path)) {
      return true
    }
  }
  return false
}

export function scoringText(value) {
  const text = String(value ?? '')
    .replace(/\bRATIOS\b/g, 'credit scoring')
    .replace(/\s*\((?:R\d+|[A-Z]|pilot|computed by the server)\)/g, '')
    .replace(/^R\d+\s+/, '')
    .replace(/\b[A-Z]+(?:_[A-Z0-9]+)+\b/g, code => enumLabel(code))
    .trim()
  return /^[A-Z]{3,}$/.test(text) && !['RWF', 'CRB', 'KYC'].includes(text) ? enumLabel(text) : text
}

export function scoreExplanation(response) {
  const result = response?.result || {}
  const explanations = response?.explanations
  const decision = explanations?.recommendation
  const outcome = RECOMMENDATION_LABELS[result.recommendation] || decision?.title || 'Assessment'
  const issue = explanations?.denyReasons?.[0] || explanations?.riskFactors?.[0]
  const missing = collectUnansweredInputKeys(result)
  const reason = result.totalScore == null && missing.has('householdComposition')
    ? "Capacity can't be scored until household members are added."
    : issue?.explanation || issue?.title || decision?.explanation || (Array.isArray(result.explanation) && result.explanation[0]) ||
      (missing.size ? 'Some appraisal questions are unanswered.' : '')
  return scoringText(reason ? `${outcome} — ${reason}` : outcome)
}

export function scoringInstallment(view, prefill) {
  const figures = view?.latestResult?.result?.figures
  return figures?.installment ?? figures?.expectedInstallment ?? view?.inputs?.installment ??
    prefill?.installment ?? prefill?.inputs?.installment
}

export function advisoryScoreText(summary) {
  if (summary?.scored === false) return 'Not scored yet'
  if (!summary?.scored) return 'Score unavailable'
  return [
    'Advisory score ' + formatFraction(summary.totalScore),
    summary.gradeLabel || summary.grade,
    RECOMMENDATION_LABELS[summary.recommendation],
    summary.parameterVersion != null ? `Parameters v${summary.parameterVersion}` : null,
    summary.parameterStatus && enumLabel(summary.parameterStatus),
    summary.evaluatedAt && formatDateTime(summary.evaluatedAt),
    summary.stale && 'Officer inputs changed since this score',
  ].filter(Boolean).join(' \u00b7 ')
}
