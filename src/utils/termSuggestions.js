/** Term-suggestion helpers (no React imports — safe for Node tests). */

/** Copies a suggested option into the officer's recommendation form. The interest rate stays the officer's to enter. */
export function applyOptionToRecommendation(current, option) {
  return {
    ...current,
    recommendation: 'RECOMMEND_APPROVAL',
    recommendedAmount: option?.amount != null ? String(option.amount) : current.recommendedAmount,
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
