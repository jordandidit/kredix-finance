const sorted = (rows, text) => (Array.isArray(rows) ? rows : []).map(text).sort()

/** What matters for a decision. The API has no last-updated time on a loan. */
export function loanSnapshot(loan, documents, reviews) {
  return JSON.stringify([
    loan?.status ?? null,
    loan?.activeInformationRequestId ?? null,
    loan?.informationRequestStatus ?? null,
    loan?.currentRecommendation?.id ?? null,
    loan?.outstandingTotal ?? null,
    sorted(loan?.approvalConditions, (row) => `${row.id}:${row.status}`),
    sorted(documents, (row) => `${row.id}:${row.status}`),
    sorted(reviews, (row) => String(row.id)),
  ])
}
