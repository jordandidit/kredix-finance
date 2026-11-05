/**
 * Lightweight password strength for UI feedback (not a security guarantee).
 * Returns score 0–4 and a short label.
 *
 * Required policy (must all pass before Good/Strong / green):
 * - 8+ characters
 * - mixed case
 * - a number
 * - a symbol
 */
export function scorePassword(password) {
  const value = String(password || '')
  if (!value) {
    return { score: 0, label: '', percent: 0, meetsPolicy: false }
  }

  const hasMinLength = value.length >= 8
  const hasMixedCase = /[a-z]/.test(value) && /[A-Z]/.test(value)
  const hasNumber = /\d/.test(value)
  const hasSymbol = /[^A-Za-z0-9]/.test(value)
  const hasLongLength = value.length >= 12

  const requirements = [hasMinLength, hasMixedCase, hasNumber, hasSymbol]
  const metCount = requirements.filter(Boolean).length
  const meetsPolicy = metCount === 4

  let score = 0
  let label = ''

  if (!meetsPolicy) {
    // Never green until every required criterion (including symbol) is met.
    score = metCount <= 1 ? 1 : 2
    label = score === 1 ? 'Weak' : 'Fair'
  } else if (hasLongLength) {
    score = 4
    label = 'Strong'
  } else {
    score = 3
    label = 'Good'
  }

  return {
    score,
    label,
    percent: (score / 4) * 100,
    meetsPolicy,
  }
}

export function passwordStrengthTone(score) {
  if (score <= 1) return { bar: 'bg-[#B42318]', text: 'text-[#B42318]' }
  if (score === 2) return { bar: 'bg-[#B54708]', text: 'text-[#B54708]' }
  if (score === 3) return { bar: 'bg-[#0F6B4F]', text: 'text-[#0F6B4F]' }
  return { bar: 'bg-[#073D2D]', text: 'text-[#073D2D]' }
}
