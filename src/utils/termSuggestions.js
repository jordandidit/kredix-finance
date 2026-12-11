/** Term-suggestion helpers (no React imports — safe for Node tests). */

/**
 * Copies a suggested option into the officer's recommendation form. The option was scored at the RATIOS
 * pilot rate, so that rate fills an empty rate field; a rate the officer already entered is kept. The
 * officer can still change the rate before submitting.
 */
export function applyOptionToRecommendation(current, option) {
  const rateEmpty = String(current?.recommendedInterestRate ?? '').trim() === ''
  return {
    ...current,
    recommendation: 'RECOMMEND_APPROVAL',
    recommendedAmount: option?.amount != null ? String(option.amount) : current.recommendedAmount,
    recommendedInterestRate:
      rateEmpty && option?.monthlyRatePercent != null
        ? String(option.monthlyRatePercent)
        : current.recommendedInterestRate,
    recommendedTenureMonths:
      option?.tenureMonths != null ? String(option.tenureMonths) : current.recommendedTenureMonths,
    recommendedRepaymentFrequency: 'MONTHLY',
  }
}

/** True when the officer can still submit a (new) recommendation on this loan. */
export function canStillRecommend(loan) {
  if (String(loan?.status || '').toUpperCase() !== 'PENDING') return false
  const stale =
    loan.recommendationStale === true ||
    loan.currentRecommendationStale === true ||
    loan.creditRecommendationStale === true ||
    String(
      loan.currentRecommendationStatus || loan.recommendationStatus || loan.currentRecommendation?.status || '',
    )
      .toUpperCase()
      .includes('STALE')
  return stale || !loan.currentRecommendation
}
