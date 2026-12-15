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
