import { loanUse } from './applicationConfig.js'
import { businessApplicant, wholePart, summaryMode } from './applicationWork.js'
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

// Proposed application fields only. No officer evaluations or verification flags.
export function applicationFacts(values) {
  const x = values.facts || {}
  const composition = (x.householdComposition || []).map(({ ageBand, sex }) => ({ ageBand, sex }))
  const result = {
    householdMembers: composition.length,
    householdComposition: composition,
    assets: amounts(x.assets, assetKeys, x.noAssets),
    incomeLines: (x.incomeLines || []).map(({ type, amount }) => ({ type, amount: parseAmount(amount) })),
    references: (x.references || []).map(({ name, phone, relationship }) => ({ name, phone, relationship })),
    ...amounts(x, ['vehicleExpense']),
  }
  if (x.borrowedBefore) {
    result.borrowedBefore = x.borrowedBefore === 'yes'
    if (result.borrowedBefore && x.lateOver30) {
      result.lateOver30Days24Months = x.lateOver30 === 'yes'
      if (wholePart(x.worstDaysPastDue24Months)) result.worstDaysPastDue24Months = Number(x.worstDaysPastDue24Months)
    }
  }
  if (values.personal?.maritalStatus === 'married' && x.spouseConsent && parseAmount(x.spouseIncome) !== '') {
    result.spouseIncome = parseAmount(x.spouseIncome)
    result.spouseIncomeSource = x.spouseIncomeSource
    result.spouseIncomeConsentDeclared = true
  }
  if (businessStep(values)) result.business = amounts(x.business, businessKeys)
  return result
}

export function restoreFacts(draft, base) {
  const facts = { ...base }
  for (const key of ['householdComposition', 'assets', 'incomeLines', 'references', 'business', 'vehicleExpense',
    'spouseIncome', 'spouseIncomeSource', 'worstDaysPastDue24Months']) {
    if (draft[key] != null) facts[key] = draft[key]
  }
  if (!facts.householdComposition?.length) facts.householdComposition = [{ ageBand: '', sex: '' }]
  if (!draft.incomeLines && parseAmount(draft.employment?.otherMonthlyIncome) > 0) {
    facts.incomeLines = [{ type: 'other', amount: draft.employment.otherMonthlyIncome }]
  }
  if (draft.assets) facts.noAssets = assetKeys.every(key => draft.assets[key] === 0)
  if (draft.borrowedBefore != null) facts.borrowedBefore = draft.borrowedBefore ? 'yes' : 'no'
  if (draft.lateOver30Days24Months != null) facts.lateOver30 = draft.lateOver30Days24Months ? 'yes' : 'no'
  facts.spouseConsent = draft.spouseIncomeConsentDeclared === true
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
    if (values.hasLiabilities === 'yes' && !summaryMode(values)) {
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
  add('peopleCount', x.householdMembers)
  for (const person of x.householdComposition) {
    add('ageBand', [person.ageBand, person.sex].filter(Boolean).map(key => t(key)).join(' · '))
  }
  for (const [key, value] of Object.entries(x.assets)) money(key, value)
  for (const line of x.incomeLines) money(line.type || 'other', line.amount)
  money('spouseIncome', x.spouseIncome)
  add('spouseIncomeSource', x.spouseIncomeSource)
  if (x.spouseIncomeConsentDeclared) add('spouseConsent', t('yes'))
  if (x.borrowedBefore != null) add('borrowedBefore', t(x.borrowedBefore ? 'yes' : 'no'))
  if (x.lateOver30Days24Months != null) add('lateOver30', t(x.lateOver30Days24Months ? 'yes' : 'no'))
  add('worstDaysPastDue24Months', x.worstDaysPastDue24Months)
  if (values.hasLiabilities === 'yes' && !summaryMode(values)) {
    for (const row of values.liabilities) {
      if (row.lenderType) add('lenderType', [row.lender, t(row.lenderType)].join(' · '))
    }
  }
  for (const [key, value] of Object.entries(x.business || {})) money(key, value)
  money('vehicleExpense', x.vehicleExpense)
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
