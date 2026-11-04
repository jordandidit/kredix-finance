/**
 * Illustrative amortised repayment calculation.
 * This is a generic formula for demonstration only — it does not represent
 * official Kredix pricing, rates or terms.
 */
export function calculateRepayment({ principal, annualRate, months }) {
  if (!Number.isFinite(principal) || principal <= 0 || !Number.isFinite(months) || months < 1) {
    return { monthly: 0, total: 0, interest: 0 }
  }

  const r = annualRate / 12
  let monthly

  if (r === 0) {
    monthly = principal / months
  } else {
    const factor = Math.pow(1 + r, months)
    monthly = (principal * r * factor) / (factor - 1)
  }

  const total = monthly * months
  return {
    monthly,
    total,
    interest: total - principal,
  }
}
