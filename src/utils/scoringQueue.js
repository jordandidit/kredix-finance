/**
 * Splits the credit scoring list into "Needs scoring" and "Scored".
 * Pure: safe for Node tests. `view` is the GET …/ratios response (null when not loaded).
 */

function isResultStale(view, latest) {
  const entered = Date.parse(view?.enteredAt ?? '')
  const evaluated = Date.parse(latest?.evaluatedAt ?? '')
  if (!Number.isFinite(entered) || !Number.isFinite(evaluated)) return false
  return entered > evaluated
}

/**
 * @returns {{ group: 'needs'|'scored'|'unknown', reason: string }}
 */
export function scoringStatus(view) {
  if (view === undefined) return { group: 'unknown', reason: 'Score status not checked' }
  const latest = view?.latestResult ?? null
  const result = latest?.result
  if (!result) return { group: 'needs', reason: 'Not scored yet' }
  const recommendation = String(result.recommendation || '').toUpperCase()
  if (recommendation === 'INCOMPLETE') return { group: 'needs', reason: 'Score incomplete: questions unanswered' }
  if (isResultStale(view, latest)) return { group: 'needs', reason: 'Inputs changed since the last score' }
  return { group: 'scored', reason: 'Scored' }
}

/**
 * @param loans pilot loans in list order
 * @param views `{ [loanId]: ratiosView | null }`; a missing key means "not checked"
 */
export function splitScoringQueue(loans = [], views = {}) {
  const needs = []
  const scored = []
  for (const loan of loans) {
    const status = scoringStatus(Object.hasOwn(views, loan.id) ? views[loan.id] : undefined)
    const row = { loan, ...status }
    if (status.group === 'scored') scored.push(row)
    else needs.push(row)
  }
  return { needs, scored }
}
