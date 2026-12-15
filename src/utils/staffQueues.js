/**
 * "Your work" queues for the staff dashboard and the Applications list.
 * Follows docs/KREDIX-USER-JOURNEYS.md ("Staff dashboard 'my work' queues").
 * Pure: the loader takes its API calls as arguments so Node tests can run it.
 */
import {
  canApprove,
  canDisburse,
  canRecommend,
  canRecordGovernance,
  canReferToCommittee,
} from '../auth/roles.js'

export const QUEUE_IDS = {
  OFFICER: 'officer',
  MD_REFERRAL: 'md-referral',
  MD_DISBURSE: 'md-disburse',
  COMMITTEE: 'committee',
}

export const QUEUES = {
  [QUEUE_IDS.OFFICER]: {
    id: QUEUE_IDS.OFFICER,
    label: 'Needs your recommendation',
    description: 'Pending files with no recommendation yet, or one that is out of date.',
  },
  [QUEUE_IDS.MD_REFERRAL]: {
    id: QUEUE_IDS.MD_REFERRAL,
    label: 'Awaiting your referral',
    description: 'Recommended files that have not been referred to the committee.',
  },
  [QUEUE_IDS.MD_DISBURSE]: {
    id: QUEUE_IDS.MD_DISBURSE,
    label: 'Ready to disburse',
    description: 'Accepted offers waiting for payout confirmation.',
  },
  [QUEUE_IDS.COMMITTEE]: {
    id: QUEUE_IDS.COMMITTEE,
    label: 'Awaiting committee',
    description: 'Files the managing director referred to the committee.',
  },
}

/** Most requests the loader makes to look up referrals one loan at a time. */
export const DEFAULT_REFERRAL_LOOKUP_CAP = 20
const LIST_LIMIT = 100
const DAY_MS = 24 * 60 * 60 * 1000

export function queueHref(id) {
  return `/staff/applications?queue=${encodeURIComponent(id)}`
}

/** Queue ids this user works, from permissions (not role names). */
export function queuesForUser(user) {
  const ids = []
  if (canRecommend(user)) ids.push(QUEUE_IDS.OFFICER)
  if (canReferToCommittee(user)) ids.push(QUEUE_IDS.MD_REFERRAL)
  if (canDisburse(user)) ids.push(QUEUE_IDS.MD_DISBURSE)
  if (canRecordGovernance(user) || canApprove(user)) ids.push(QUEUE_IDS.COMMITTEE)
  return ids
}

export function isQueueId(value) {
  return Object.values(QUEUE_IDS).includes(value)
}

function upper(value) {
  return String(value ?? '').toUpperCase()
}

export function isRecommendationStale(loan) {
  if (!loan) return false
  const flag = loan.recommendationStale ?? loan.currentRecommendationStale ?? loan.creditRecommendationStale
  if (flag === true) return true
  const status = upper(
    loan.currentRecommendationStatus || loan.recommendationStatus || loan.currentRecommendation?.status,
  )
  return status.includes('STALE')
}

export function hasRecommendation(loan) {
  return Boolean(loan?.currentRecommendation || loan?.currentRecommendationStatus || loan?.creditRecommendation)
}

/**
 * True when the list response can't tell us whether there is a recommendation.
 * The live loan list returns `currentRecommendation: null` even for recommended loans
 * (seen 2026-12-15; the single-loan response has it), so null counts as unknown until
 * the loan has been looked up (`recommendationChecked`).
 */
export function recommendationUnknown(loan) {
  if (!loan || typeof loan !== 'object') return true
  if (loan.recommendationChecked === true) return false
  if (hasRecommendation(loan)) return false
  return !(loan.currentRecommendationStatus || loan.creditRecommendation)
}

/** Referral as the API or our lookup gave it: true, false, or null when unknown. */
export function referralState(loan, referral) {
  if (referral === true || referral === false) return referral
  if (referral && typeof referral === 'object') return true
  if (referral === null) return false
  const flag = loan?.referredToCommittee ?? loan?.hasCurrentReferral ?? loan?.committeeReferred
  if (flag === true || flag === false) return flag
  if (loan?.committeeReferral && typeof loan.committeeReferral === 'object') return true
  return null
}

/**
 * Queues this loan belongs to for this user (usually zero or one).
 * `referral`: the referral object, true/false, or null for "none"; undefined means unknown,
 * and an unknown referral keeps the file out of the MD referral queue.
 */
export function queueFor(user, loan, { referral } = {}) {
  if (!loan) return []
  const status = upper(loan.status)
  const userQueues = queuesForUser(user)
  const out = []
  const recommended = hasRecommendation(loan) && !isRecommendationStale(loan)
  const referralKnown = referralState(loan, referral)
  const referred = referralKnown === true

  for (const id of userQueues) {
    if (id === QUEUE_IDS.OFFICER && status === 'PENDING' && !recommended && !referred) out.push(id)
    // Only when we know there is no referral: an unchecked file may already be with the committee.
    if (id === QUEUE_IDS.MD_REFERRAL && status === 'PENDING' && recommended && referralKnown === false) out.push(id)
    if (id === QUEUE_IDS.COMMITTEE && status === 'PENDING' && referred) out.push(id)
    if (id === QUEUE_IDS.MD_DISBURSE && status === 'READY_TO_DISBURSE' && loan.readyForCurrentActor !== false) {
      out.push(id)
    }
  }
  return out
}

function receivedAt(loan) {
  return loan?.createdAt || loan?.submittedAt || loan?.applicationDate || null
}

/** Whole days since `value`; null when there's no usable date. */
export function ageInDays(value, now = Date.now()) {
  const at = Date.parse(value ?? '')
  if (!Number.isFinite(at)) return null
  return Math.max(0, Math.floor((now - at) / DAY_MS))
}

export function formatAge(days) {
  if (days == null) return '—'
  // Whole 24-hour periods, so 0 can mean yesterday afternoon: don't call it "Today".
  if (days === 0) return 'Under 1 day'
  if (days === 1) return '1 day'
  return `${days} days`
}

/**
 * One summary per queue: count, oldest age, the loans (oldest first) and whether it
 * may be missing items.
 */
export function summarizeQueues(user, loans = [], { referrals = {}, incomplete = {}, now = Date.now() } = {}) {
  const ids = queuesForUser(user)
  const buckets = Object.fromEntries(ids.map((id) => [id, []]))
  for (const loan of loans) {
    for (const id of queueFor(user, loan, { referral: referrals[loan.id] })) {
      if (buckets[id] && !buckets[id].some((item) => item.id === loan.id)) buckets[id].push(loan)
    }
  }
  return ids.map((id) => {
    const items = [...buckets[id]].sort(
      (a, b) => (Date.parse(receivedAt(a) ?? '') || 0) - (Date.parse(receivedAt(b) ?? '') || 0),
    )
    const ages = items.map((loan) => ageInDays(receivedAt(loan), now)).filter((age) => age != null)
    return {
      ...QUEUES[id],
      href: queueHref(id),
      count: items.length,
      oldestAgeDays: ages.length ? Math.max(...ages) : null,
      loans: items,
      incomplete: Boolean(incomplete[id]),
    }
  })
}

function content(page) {
  if (Array.isArray(page)) return page
  return Array.isArray(page?.content) ? page.content : []
}

function truncated(page) {
  const list = content(page)
  const total = Array.isArray(page) ? list.length : Number(page?.totalElements ?? list.length)
  return total > list.length
}

/** Runs `fn` over `items` with at most `limit` in flight. */
async function mapLimit(items, limit, fn) {
  const results = new Array(items.length)
  let next = 0
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next
      next += 1
      results[index] = await fn(items[index], index)
    }
  })
  await Promise.all(workers)
  return results
}

/**
 * Loads the loans behind this user's queues.
 *
 * Referral state comes from the documented `referredToCommittee` list filter. When that
 * filter is unavailable, or the response shows it was ignored (a referred loan must have
 * a recommendation), it falls back to `GET …/committee-referral` for PENDING loans with a
 * recommendation, at most `cap` requests; the queues are marked incomplete past the cap.
 *
 * @param {object} deps `{ listLoans(params), getReferral(loanId), getLoan?(loanId) }`; `getLoan` confirms
 *   recommendations the list leaves null, at most `cap` requests.
 */
export async function loadStaffQueues(user, deps, { cap = DEFAULT_REFERRAL_LOOKUP_CAP, now = Date.now() } = {}) {
  const ids = queuesForUser(user)
  if (!ids.length) return { queues: [], loans: [], referrals: {}, incomplete: {} }

  const needsPending = ids.some((id) => id !== QUEUE_IDS.MD_DISBURSE)
  const needsReferral = ids.includes(QUEUE_IDS.MD_REFERRAL) || ids.includes(QUEUE_IDS.COMMITTEE)
  const incomplete = {}
  const referrals = {}
  const markPendingQueuesIncomplete = () => {
    for (const id of ids) if (id !== QUEUE_IDS.MD_DISBURSE) incomplete[id] = true
  }

  const oldestFirst = { sortBy: 'createdAt', order: 'asc', page: 0, limit: LIST_LIMIT }
  const [pendingResult, referredResult, readyResult] = await Promise.allSettled([
    needsPending ? deps.listLoans({ ...oldestFirst, status: 'PENDING' }) : Promise.resolve([]),
    needsPending && needsReferral
      ? deps.listLoans({ ...oldestFirst, status: 'PENDING', referredToCommittee: 'true' })
      : Promise.resolve(null),
    ids.includes(QUEUE_IDS.MD_DISBURSE)
      ? deps.listLoans({ ...oldestFirst, status: 'READY_TO_DISBURSE' })
      : Promise.resolve([]),
  ])

  if (needsPending && pendingResult.status === 'rejected') throw pendingResult.reason
  let pending = pendingResult.status === 'fulfilled' ? content(pendingResult.value) : []
  if (pendingResult.status === 'fulfilled' && truncated(pendingResult.value)) markPendingQueuesIncomplete()

  // The list can't say whether a loan is recommended: confirm from the single-loan response.
  const checked = new Map()
  const withChecked = (loan) => (checked.has(loan.id) ? { ...loan, ...checked.get(loan.id) } : loan)
  if (typeof deps.getLoan === 'function') {
    const unknown = pending.filter(recommendationUnknown)
    if (unknown.length > cap) markPendingQueuesIncomplete()
    await mapLimit(unknown.slice(0, cap), 4, async (loan) => {
      try {
        const detail = await deps.getLoan(loan.id)
        const body = detail?.data ?? detail
        checked.set(loan.id, {
          currentRecommendation: body?.currentRecommendation ?? null,
          recommendationStale: body?.recommendationStale ?? loan.recommendationStale,
          currentRecommendationStatus: body?.currentRecommendationStatus ?? loan.currentRecommendationStatus,
          recommendationChecked: true,
        })
      } catch {
        markPendingQueuesIncomplete()
      }
    })
    pending = pending.map(withChecked)
  }
  if (pending.some(recommendationUnknown)) markPendingQueuesIncomplete()

  let ready = []
  if (readyResult.status === 'fulfilled') {
    ready = content(readyResult.value)
    if (truncated(readyResult.value)) incomplete[QUEUE_IDS.MD_DISBURSE] = true
  } else {
    incomplete[QUEUE_IDS.MD_DISBURSE] = true
  }

  if (needsPending && needsReferral) {
    const referred = referredResult.status === 'fulfilled' ? content(referredResult.value).map(withChecked) : null
    // A loan can only be referred after a recommendation. If the "referred" page holds a
    // loan without one, the server ignored the filter, so don't trust it.
    const filterTrusted =
      referred !== null && !referred.some((loan) => !recommendationUnknown(loan) && !hasRecommendation(loan))

    if (filterTrusted) {
      const referredIds = new Set(referred.map((loan) => loan.id))
      for (const loan of pending) referrals[loan.id] = referredIds.has(loan.id)
      if (truncated(referredResult.value)) markPendingQueuesIncomplete()
    } else {
      const candidates = pending.filter((loan) => hasRecommendation(loan) && !isRecommendationStale(loan))
      const lookups = candidates.slice(0, cap)
      if (candidates.length > cap) markPendingQueuesIncomplete()
      for (const loan of pending) if (!hasRecommendation(loan)) referrals[loan.id] = false
      await mapLimit(lookups, 4, async (loan) => {
        try {
          const referral = await deps.getReferral(loan.id)
          referrals[loan.id] = Boolean(referral && (typeof referral !== 'object' || Object.keys(referral).length))
        } catch (err) {
          if (Number(err?.status) === 404) referrals[loan.id] = false
          else markPendingQueuesIncomplete()
        }
      })
    }
  }

  const loans = [...pending, ...ready]
  return {
    queues: summarizeQueues(user, loans, { referrals, incomplete, now }),
    loans,
    referrals,
    incomplete,
  }
}
