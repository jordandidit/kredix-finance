import { toNumber } from './currency.js'

export function incomeFields(employment) {
  return { salaryIncome: employment.monthlyIncome, otherIncome: employment.otherIncome }
}

export function loanFields(answer, repayments, changed, liabilities = []) {
  if (changed === 'answer') {
    if (answer === 'no') return { answer, repayments: 0 }
    const sum = liabilities.reduce((total, item) => total + toNumber(item.monthlyInstallment), 0)
    return { answer, repayments: toNumber(repayments) || sum || '' }
  }
  return { answer: toNumber(repayments) > 0 ? 'yes' : repayments === '' ? '' : 'no', repayments }
}

export function prefillWork(values, mapped) {
  const result = { ...values }
  for (const section of ['employment', 'workAddress', 'financialPosition']) {
    result[section] = { ...mapped[section] }
    for (const [key, value] of Object.entries(values[section] || {})) {
      if (value !== '' && value != null) result[section][key] = value
    }
  }
  const { employment, financialPosition } = result
  if (employment.monthlyIncome === '') employment.monthlyIncome = financialPosition.salaryIncome
  if (employment.otherIncome === '') employment.otherIncome = financialPosition.otherIncome
  Object.assign(financialPosition, incomeFields(employment))
  if (!values.hasLiabilities && !values.liabilities?.length) {
    result.liabilities = mapped.liabilities
    result.hasLiabilities = mapped.hasLiabilities ||
      loanFields('', financialPosition.existingLoanRepayments).answer
  }
  if (result.hasLiabilities === 'no') financialPosition.existingLoanRepayments = 0
  return result
}

export function pendingApplication(rows) {
  return rows.find(row => row.status === 'OFFERED') ||
    rows.find(row => ['PENDING', 'AWAITING_BORROWER_INFORMATION', 'READY_TO_DISBURSE'].includes(row.status))
}

export function wholePart(value, max = Number.MAX_SAFE_INTEGER) {
  return /^\d+$/.test(String(value ?? '')) && Number(value) <= max
}

export function totalMonths(years, months) {
  return wholePart(years) && wholePart(months, 11) ? Number(years) * 12 + Number(months) : null
}

export function splitMonths(value) {
  if (!wholePart(value)) return {}
  return { durationYears: String(Math.floor(value / 12)), durationMonths: String(value % 12) }
}

export function businessApplicant(status) {
  return ['selfEmployed', 'businessOwner'].includes(status)
}

export function payBasis(values) {
  const basis = values.financialPosition?.incomeBasis
  return values.employment?.status === 'employed' && ['NET_SALARY', 'UNSPECIFIED'].includes(basis) ? basis : null
}

// Every outstanding loan is listed as its own row, so the payroll deduction is
// recorded per liability. The summary-only field
// (monthlyLoanRepaymentsAlreadyDeductedFromNetSalary) is never sent.
export function deductionFields(values) {
  const basis = payBasis(values)
  return basis ? { incomeBasis: basis } : {}
}

/** Monthly repayments are the sum of the liability rows; borrowers don't type a separate total. */
export function repaymentsTotal(hasLiabilities, liabilities = []) {
  if (hasLiabilities === 'no') return 0
  if (hasLiabilities !== 'yes') return ''
  return liabilities.reduce((sum, row) => sum + toNumber(row.monthlyInstallment), 0)
}

// Take-home pay already reflects payroll deductions. Keep the full repayment
// in the request and subtract only the unpaid portion in the form summary.
export function expenseTotal(position, liabilities, net, vehicleExpense) {
  const costs = ['rent', 'utilities', 'schoolFees', 'food', 'transport', 'otherExpenses']
    .reduce((sum, key) => sum + toNumber(position[key]), toNumber(vehicleExpense))
  const repayments = toNumber(position.existingLoanRepayments)
  const deducted = liabilities.reduce(
    (sum, row) => sum + (row.deducted === 'yes' ? toNumber(row.monthlyInstallment) : 0), 0)
  return costs + Math.max(0, repayments - (net ? deducted : 0))
}
