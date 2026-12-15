import { formatMoney } from './money.js'

export function compareDeclaredVsScoring(application, ratiosInputs) {
  if (!application || !ratiosInputs?.income) return []
  const financial = application.financialPosition || {}
  const employment = application.employment || {}
  const lines = [
    ['salary', 'Salary or business income', financial.monthlySalaryOrBusinessIncome ?? employment.averageMonthlyIncome],
    ['other', 'Other income', financial.otherMonthlyIncome ?? employment.otherMonthlyIncome],
    ['spouseIncome', 'Spouse income'],
    ['commissions', 'Commissions'],
    ['professionalFees', 'Professional fees'],
    ['investmentInterest', 'Investment interest'],
    ['rent', 'Rent received'],
  ]
  const differences = []
  for (const [key, label, fallback] of lines) {
    const declared = Number(financial[key] ?? employment[key] ?? fallback ?? 0)
    const scored = Number(ratiosInputs.income[key] ?? 0)
    if (Math.abs(scored - declared) <= Math.abs(declared) * 0.1) continue
    if (!declared) differences.push(`${label} of ${formatMoney(scored)} is not listed separately in the application.`)
    else if (!scored) differences.push(`${label} of ${formatMoney(declared)} is missing from scoring.`)
    else differences.push(`${label} is ${formatMoney(declared)} in the application and ${formatMoney(scored)} in scoring.`)
  }
  return differences
}

export function affordability(assessment) {
  const { disposableIncome, expectedInstallment } = assessment || {}
  const known = [disposableIncome, expectedInstallment].every(value =>
    value != null && value !== '' && Number.isFinite(Number(value)))
  const covers = known && Number(disposableIncome) >= Number(expectedInstallment)
  const result = !known ? 'Not assessed' : covers ? 'Covered' : 'Shortfall'
  return {
    tone: !known ? 'muted' : covers ? 'ok' : 'bad',
    value: `${result} · ${formatMoney(disposableIncome)} disposable vs ${formatMoney(expectedInstallment)} instalment`,
  }
}

export function crbValidation(status, reference) {
  const required = status === 'CLEAR' || status === 'FLAGGED'
  return { required, valid: status === 'PENDING' || (required && Boolean(reference?.trim())) }
}

export function crbPayload(status, reference, notes, review = {}) {
  const { valid, required } = crbValidation(status, reference)
  if (!valid) return null
  const payload = { status, reference: reference.trim() || undefined, notes: notes.trim() || undefined }
  if (!required) return payload
  const { standing, days, result, differences } = review
  if (standing) {
    if (!['CLEAR', 'IN_ARREARS', 'DEFAULT'].includes(standing) || (status === 'CLEAR' && standing !== 'CLEAR')) return null
    payload.currentStanding = standing
  }
  if (days != null && days !== '') {
    if (!/^\d+$/.test(days) || !Number.isSafeInteger(Number(days))) return null
    payload.worstDaysPastDue24Months = Number(days)
  }
  if (result === 'MATCHES') payload.liabilitiesCheck = { result }
  else if (result === 'DIFFERENCES_FOUND') {
    if (!differences?.trim() || differences.length > 4000) return null
    payload.liabilitiesCheck = { result, notes: differences.trim() }
  } else if (result) return null
  return payload
}
