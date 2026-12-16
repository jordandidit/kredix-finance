import { loanUse } from './applicationConfig.js'
import { businessApplicant, wholePart } from './applicationWork.js'
import { parseAmount, formatRwfDisplay } from './currency.js'

export const ageBands = ['UNDER_1', 'AGE_1', 'AGE_2_4', 'AGE_5_9', 'AGE_10_14', 'AGE_15_17', 'AGE_18_29', 'AGE_30_59', 'AGE_60_PLUS']
export const assetKeys = ['cashAndDeposits', 'land', 'housing', 'vehicles', 'sharesAndOther']
export const businessKeys = ['monthlySales', 'monthlyCosts', 'stock', 'receivables', 'equipment', 'businessLoans']
export const incomeTypes = ['commissions', 'professionalFees', 'investmentInterest', 'rent', 'other']
export const lenderTypes = ['BANK', 'SACCO_MFI', 'MOBILE_LOAN', 'OVERDRAFT', 'OTHER']

export function businessStep(values) {
  if (businessApplicant(values.employment?.status)) return 'workMoney'
  return loanUse(values.financing).loanType === 'BUSINESS' ? 'loanSecurity' : null
}

export function incomeTotal(lines = []) {
  const amounts = lines.map(line => parseAmount(line.amount)).filter(value => value !== '')
  return amounts.length ? amounts.reduce((sum, value) => sum + value, 0) : ''
}

function amounts(source, keys, none = false) {
  return Object.fromEntries(keys.flatMap(key => {
    const amount = none ? 0 : parseAmount(source?.[key])
    return amount === '' ? [] : [[key, amount]]
  }))
}

export function declaredFinances(g) {
  const result = amounts(g, ['monthlyIncome', 'monthlyObligations'])
  if (g.guaranteesOthers) {
    result.guaranteesOthers = g.guaranteesOthers === 'yes'
    if (result.guaranteesOthers) Object.assign(result, amounts(g, ['installmentsGuaranteedForOthers']))
  }
  return result
}

// Proposed `additionalInformation` section (backend dependency 7), grouped so the
// backend can map each group to RATIOS prefill. Applicant-declared facts only:
// no officer evaluations or verification flags.
export function applicationFacts(values) {
  const x = values.facts || {}
  const composition = (x.householdComposition || []).map(({ ageBand, sex }) => ({ ageBand, sex }))
  const result = {
    household: { members: composition.length, composition },
    assets: amounts(x.assets, assetKeys, x.noAssets),
    incomeLines: (x.incomeLines || []).map(({ type, amount }) => ({ type, amount: parseAmount(amount) })),
    expenses: amounts({ vehicle: x.vehicleExpense }, ['vehicle']),
    references: (x.references || []).map(({ name, phone, relationship }) => ({ name, phone, relationship })),
  }
  if (x.borrowedBefore) {
    const history = { borrowedBefore: x.borrowedBefore === 'yes' }
    if (history.borrowedBefore && x.lateOver30) {
      history.lateOver30Days24Months = x.lateOver30 === 'yes'
      if (wholePart(x.worstDaysPastDue24Months)) history.worstDaysPastDue24Months = Number(x.worstDaysPastDue24Months)
    }
    result.creditHistory = history
  }
  if (values.personal?.maritalStatus === 'married' && x.spouseConsent && parseAmount(x.spouseIncome) !== '') {
    result.spouseIncome = {
      amount: parseAmount(x.spouseIncome),
      source: x.spouseIncomeSource,
      consentDeclared: true,
    }
  }
  if (businessStep(values)) result.business = amounts(x.business, businessKeys)
  return result
}

/** Form `facts` from a draft. Reads the grouped section; falls back to the earlier flat proposal. */
export function restoreFacts(draft, base) {
  const info = draft.additionalInformation || {}
  const facts = { ...base }
  const household = info.household?.composition ?? draft.householdComposition
  if (household != null) facts.householdComposition = household
  for (const key of ['assets', 'incomeLines', 'references', 'business']) {
    const value = info[key] ?? draft[key]
    if (value != null) facts[key] = value
  }
  const vehicle = info.expenses?.vehicle ?? draft.vehicleExpense
  if (vehicle != null) facts.vehicleExpense = vehicle
  const spouse = info.spouseIncome || (draft.spouseIncome != null
    ? { amount: draft.spouseIncome, source: draft.spouseIncomeSource, consentDeclared: draft.spouseIncomeConsentDeclared }
    : null)
  if (spouse) {
    if (spouse.amount != null) facts.spouseIncome = spouse.amount
    if (spouse.source != null) facts.spouseIncomeSource = spouse.source
  }
  facts.spouseConsent = spouse?.consentDeclared === true
  if (!facts.householdComposition?.length) facts.householdComposition = [{ ageBand: '', sex: '' }]
  if (!facts.incomeLines?.length && parseAmount(draft.employment?.otherMonthlyIncome) > 0) {
    facts.incomeLines = [{ type: 'other', amount: draft.employment.otherMonthlyIncome }]
  }
  if (facts.assets && Object.keys(facts.assets).length) {
    facts.noAssets = assetKeys.every(key => facts.assets[key] === 0)
  }
  const history = info.creditHistory || draft
  if (history.borrowedBefore != null) facts.borrowedBefore = history.borrowedBefore ? 'yes' : 'no'
  if (history.lateOver30Days24Months != null) facts.lateOver30 = history.lateOver30Days24Months ? 'yes' : 'no'
  if (history.worstDaysPastDue24Months != null) facts.worstDaysPastDue24Months = String(history.worstDaysPastDue24Months)
  return facts
}

export function factErrors(values, step) {
  const errors = []
  const x = values.facts || {}
  const require = (path, valid) => { if (!valid) errors.push(path.split('.')) }
  if (step === 'workMoney') {
    require('facts.householdComposition.0.ageBand', x.householdComposition?.length)
    x.householdComposition?.forEach((row, i) => {
      require('facts.householdComposition.' + i + '.ageBand', ageBands.includes(row.ageBand))
      require('facts.householdComposition.' + i + '.sex', ['MALE', 'FEMALE'].includes(row.sex))
    })
    x.incomeLines?.forEach((row, i) => {
      require('facts.incomeLines.' + i + '.type', incomeTypes.includes(row.type))
      require('facts.incomeLines.' + i + '.amount', parseAmount(row.amount) > 0)
    })
    if (values.personal?.maritalStatus === 'married' && (parseAmount(x.spouseIncome) !== '' || x.spouseIncomeSource || x.spouseConsent)) {
      require('facts.spouseIncome', parseAmount(x.spouseIncome) !== '')
      require('facts.spouseIncomeSource', x.spouseIncomeSource?.trim())
      require('facts.spouseConsent', x.spouseConsent)
    }
    require('facts.borrowedBefore', x.borrowedBefore)
    if (x.borrowedBefore === 'yes') {
      require('facts.lateOver30', x.lateOver30)
      if (x.lateOver30) require('facts.worstDaysPastDue24Months', wholePart(x.worstDaysPastDue24Months) &&
        (Number(x.worstDaysPastDue24Months) > 30) === (x.lateOver30 === 'yes'))
    }
    if (values.hasLiabilities === 'yes') {
      values.liabilities?.forEach((row, i) => require('liabilities.' + i + '.lenderType', lenderTypes.includes(row.lenderType)))
    }
  }
  if (step === 'loanSecurity') {
    if (values.financing?.purpose) require('financing.loanType', loanUse(values.financing).loanType)
    for (const i of [0, 1]) {
      const row = x.references?.[i]
      for (const key of ['name', 'relationship']) require('facts.references.' + i + '.' + key, row?.[key]?.trim())
      require('facts.references.' + i + '.phone', /^[+0-9][0-9 -]{7,18}$/.test(row?.phone || ''))
    }
  }
  return errors
}

export function factReview(values, t, selfConfirm) {
  const x = applicationFacts(values)
  const rows = []
  const add = (key, value) => {
    if (value != null && value !== '') rows.push([t(key), value])
  }
  const money = (key, value) => { if (value != null && value !== '') add(key, formatRwfDisplay(value)) }
  const type = loanUse(values.financing).loanType
  if (type) add('loanUseLabel', t(type))
  add('peopleCount', x.household.members)
  for (const person of x.household.composition) {
    add('ageBand', [person.ageBand, person.sex].filter(Boolean).map(key => t(key)).join(' · '))
  }
  for (const [key, value] of Object.entries(x.assets)) money(key, value)
  for (const line of x.incomeLines) money(line.type || 'other', line.amount)
  money('spouseIncome', x.spouseIncome?.amount)
  add('spouseIncomeSource', x.spouseIncome?.source)
  if (x.spouseIncome?.consentDeclared) add('spouseConsent', t('yes'))
  const history = x.creditHistory || {}
  if (history.borrowedBefore != null) add('borrowedBefore', t(history.borrowedBefore ? 'yes' : 'no'))
  if (history.lateOver30Days24Months != null) add('lateOver30', t(history.lateOver30Days24Months ? 'yes' : 'no'))
  add('worstDaysPastDue24Months', history.worstDaysPastDue24Months)
  if (values.hasLiabilities === 'yes') {
    for (const row of values.liabilities) {
      if (row.lenderType) add('lenderType', [row.lender, t(row.lenderType)].join(' · '))
    }
  }
  for (const [key, value] of Object.entries(x.business || {})) money(key, value)
  money('vehicleExpense', x.expenses.vehicle)
  x.references.forEach((ref, i) => rows.push([t('referee', { number: i + 1 }), [ref.name, ref.phone, ref.relationship].filter(Boolean).join(' · ')]))
  if (!selfConfirm && values.guarantor?.included === 'yes') {
    add('sections.guarantor', t('declaredBy'))
    for (const [key, value] of Object.entries(declaredFinances(values.guarantor))) {
      if (typeof value === 'boolean') add(key, t(value ? 'yes' : 'no'))
      else money(key, value)
    }
  }
  return rows
}
