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
  return loan?.recommendationStale === true
}

export function hasRecommendation(loan) {
  return Boolean(loan?.currentRecommendation)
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
 * One summary per queue: count, oldest age, the loans (in list order) and whether it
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
    const items = buckets[id]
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

export async function loadStaffQueues(user, deps, { now = Date.now(), sortBy = 'createdAt', order = 'asc' } = {}) {
  const ids = queuesForUser(user)
  if (!ids.length) return { queues: [], loans: [], referrals: {}, incomplete: {} }

  const needsPending = ids.includes(QUEUE_IDS.OFFICER) || ids.includes(QUEUE_IDS.MD_REFERRAL)
  const needsReferral = ids.includes(QUEUE_IDS.MD_REFERRAL) || ids.includes(QUEUE_IDS.COMMITTEE)
  const listParams = { sortBy: sortBy === 'principal' ? 'principal' : 'createdAt', order, page: 0, limit: LIST_LIMIT }
  const [pendingPage, referredPage, readyPage] = await Promise.all([
    needsPending ? deps.listLoans({ ...listParams, status: 'PENDING' }) : null,
    needsReferral ? deps.listLoans({ ...listParams, status: 'PENDING', referredToCommittee: 'true' }) : null,
    ids.includes(QUEUE_IDS.MD_DISBURSE) ? deps.listLoans({ ...listParams, status: 'READY_TO_DISBURSE' }) : null,
  ])

  // Committee-only users need just the filtered page.
  const pending = content(needsPending ? pendingPage : referredPage)
  const ready = content(readyPage)
  const referrals = {}
  if (needsReferral) {
    const referredIds = new Set(content(referredPage).map((loan) => loan.id))
    for (const loan of pending) referrals[loan.id] = referredIds.has(loan.id)
  }

  const incomplete = {}
  if (truncated(pendingPage) || truncated(referredPage)) {
    for (const id of ids) if (id !== QUEUE_IDS.MD_DISBURSE) incomplete[id] = true
  }
  if (truncated(readyPage)) incomplete[QUEUE_IDS.MD_DISBURSE] = true

  const loans = [...pending, ...ready]
  return {
    queues: summarizeQueues(user, loans, { referrals, incomplete, now }),
    loans,
    referrals,
    incomplete,
  }
}
