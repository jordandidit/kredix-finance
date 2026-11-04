/**
 * Lightweight password strength for UI feedback (not a security guarantee).
 * Returns score 0–4 and a short label.
 */
export function scorePassword(password) {
  const value = String(password || '')
  if (!value) {
    return { score: 0, label: '', percent: 0 }
  }

  let score = 0
  if (value.length >= 8) score += 1
  if (value.length >= 12) score += 1
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score += 1
  if (/\d/.test(value)) score += 1
  if (/[^A-Za-z0-9]/.test(value)) score += 1

  // Cap at 4 for meter segments
  score = Math.min(4, score)

  const labels = ['', 'Weak', 'Fair', 'Good', 'Strong']
  return {
    score,
    label: labels[score],
    percent: (score / 4) * 100,
  }
}

export function passwordStrengthTone(score) {
  if (score <= 1) return { bar: 'bg-[#B42318]', text: 'text-[#B42318]' }
  if (score === 2) return { bar: 'bg-[#B54708]', text: 'text-[#B54708]' }
  if (score === 3) return { bar: 'bg-[#0F6B4F]', text: 'text-[#0F6B4F]' }
  return { bar: 'bg-[#073D2D]', text: 'text-[#073D2D]' }
}
