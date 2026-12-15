import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  QUEUE_IDS,
  ageInDays,
  formatAge,
  loadStaffQueues,
  queueFor,
  queuesForUser,
  summarizeQueues,
} from '../src/utils/staffQueues.js'

const officer = { roles: [{ name: 'LOAN_OFFICER', permissions: ['VIEW_ALL_LOANS', 'RECOMMEND_LOAN', 'APPRAISE_LOAN_SECURITY'] }] }
const md = { roles: [{ name: 'MANAGING_DIRECTOR', permissions: ['VIEW_ALL_LOANS', 'REFER_LOAN_TO_COMMITTEE', 'DISBURSE_LOAN'] }] }
const committee = {
  roles: [{ name: 'CREDIT_COMMITTEE', permissions: ['VIEW_ALL_LOANS', 'RECORD_COMMITTEE_EVIDENCE', 'APPROVE_LOAN', 'REJECT_LOAN'] }],
}
const accountant = { roles: [{ name: 'ACCOUNTANT', permissions: ['VIEW_LOAN_FINANCIALS'] }] }

const NOW = Date.parse('2026-12-15T12:00:00Z')
const pendingNoRec = { id: 'a', status: 'PENDING', createdAt: '2026-12-12T09:00:00Z', currentRecommendation: null }
const pendingRec = { id: 'b', status: 'PENDING', createdAt: '2026-12-10T09:00:00Z', currentRecommendation: { id: 'r1' } }
const pendingStale = {
  id: 'c',
  status: 'PENDING',
  createdAt: '2026-12-14T09:00:00Z',
  currentRecommendation: { id: 'r2', status: 'STALE' },
}
const ready = { id: 'd', status: 'READY_TO_DISBURSE', createdAt: '2026-12-01T09:00:00Z', currentRecommendation: null }

describe('queuesForUser', () => {
  it('gives each role its own queues from permissions', () => {
    assert.deepEqual(queuesForUser(officer), [QUEUE_IDS.OFFICER])
    assert.deepEqual(queuesForUser(md), [QUEUE_IDS.MD_REFERRAL, QUEUE_IDS.MD_DISBURSE])
    assert.deepEqual(queuesForUser(committee), [QUEUE_IDS.COMMITTEE])
    assert.deepEqual(queuesForUser(accountant), [])
  })
})

describe('queueFor', () => {
  it('puts files without a current recommendation in the officer queue, including stale ones', () => {
    assert.deepEqual(queueFor(officer, pendingNoRec), [QUEUE_IDS.OFFICER])
    assert.deepEqual(queueFor(officer, pendingStale), [QUEUE_IDS.OFFICER])
    assert.deepEqual(queueFor(officer, pendingRec), [])
  })

  it('puts recommended, unreferred files in the MD referral queue', () => {
    assert.deepEqual(queueFor(md, pendingRec, { referral: null }), [QUEUE_IDS.MD_REFERRAL])
    assert.deepEqual(queueFor(md, pendingRec, { referral: { id: 'ref' } }), [])
    assert.deepEqual(queueFor(md, pendingNoRec, { referral: null }), [])
    assert.deepEqual(queueFor(md, pendingStale, { referral: null }), [])
  })

  it('puts READY_TO_DISBURSE in the MD queue unless the API says it is not theirs', () => {
    assert.deepEqual(queueFor(md, ready), [QUEUE_IDS.MD_DISBURSE])
    assert.deepEqual(queueFor(md, { ...ready, readyForCurrentActor: false }), [])
  })

  it('puts referred files in the committee queue only', () => {
    assert.deepEqual(queueFor(committee, pendingRec, { referral: true }), [QUEUE_IDS.COMMITTEE])
    assert.deepEqual(queueFor(committee, pendingRec, { referral: false }), [])
    assert.deepEqual(queueFor(committee, { ...pendingRec, referredToCommittee: true }), [QUEUE_IDS.COMMITTEE])
  })
})

describe('summarizeQueues', () => {
  it('counts each queue and reports the oldest item age', () => {
    const [referral, disburse] = summarizeQueues(md, [pendingNoRec, pendingRec, ready], {
      referrals: { b: false },
      now: NOW,
    })
    assert.equal(referral.count, 1)
    assert.equal(referral.oldestAgeDays, 5)
    assert.equal(referral.href, '/staff/applications?queue=md-referral')
    assert.equal(disburse.count, 1)
    assert.equal(disburse.oldestAgeDays, 14)
  })
})

describe('ageInDays / formatAge', () => {
  it('formats whole days', () => {
    assert.equal(ageInDays('2026-12-12T12:00:00Z', NOW), 3)
    assert.equal(formatAge(3), '3 days')
    assert.equal(formatAge(1), '1 day')
    assert.equal(formatAge(0), 'Under 1 day')
    assert.equal(formatAge(null), '—')
    assert.equal(ageInDays('not a date', NOW), null)
  })
})

/** Single-loan lookup returning the fixture's own recommendation (the list may not carry it). */
const fixtureLoan = (...loans) => async (id) => loans.flat().find((loan) => loan.id === id) ?? { id, currentRecommendation: null }

function page(content, totalElements = content.length) {
  return { content, totalElements, totalPages: 1, number: 0 }
}

describe('loadStaffQueues', () => {
  it('uses the referredToCommittee filter when the response is consistent', async () => {
    const calls = []
    const deps = {
      listLoans: async (params) => {
        calls.push(params)
        if (params.status === 'READY_TO_DISBURSE') return page([ready])
        if (params.referredToCommittee === 'true') return page([pendingRec])
        return page([pendingNoRec, pendingRec])
      },
      getReferral: async () => {
        throw new Error('should not be called')
      },
      getLoan: fixtureLoan(pendingNoRec, pendingRec),
    }
    const result = await loadStaffQueues(committee, deps, { now: NOW })
    assert.equal(result.queues[0].id, QUEUE_IDS.COMMITTEE)
    assert.equal(result.queues[0].count, 1)
    assert.equal(result.queues[0].incomplete, false)
    assert.ok(calls.every((params) => params.limit <= 100))
  })

  it('falls back to per-loan referral lookups when the filter was ignored, within the cap', async () => {
    const recs = Array.from({ length: 5 }, (_, i) => ({ ...pendingRec, id: `r${i}` }))
    const all = [pendingNoRec, ...recs]
    const looked = []
    const deps = {
      // Ignores the filter: returns every pending loan, including one with no recommendation.
      listLoans: async (params) => (params.status === 'READY_TO_DISBURSE' ? page([]) : page(all)),
      getReferral: async (id) => {
        looked.push(id)
        if (id === 'r0') return { id: 'ref-0' }
        const err = new Error('not found')
        err.status = 404
        throw err
      },
      getLoan: fixtureLoan(all),
    }
    const result = await loadStaffQueues(md, deps, { cap: 3, now: NOW })
    assert.equal(looked.length, 3)
    const referral = result.queues.find((q) => q.id === QUEUE_IDS.MD_REFERRAL)
    assert.equal(referral.incomplete, true)
    assert.deepEqual(
      referral.loans.map((loan) => loan.id),
      ['r1', 'r2'],
    )
  })

  it('marks queues incomplete when the list has more loans than one page', async () => {
    const deps = {
      listLoans: async (params) =>
        params.referredToCommittee ? page([], 0) : page([pendingNoRec], 250),
      getReferral: async () => null,
    }
    const result = await loadStaffQueues(officer, deps, { now: NOW })
    assert.equal(result.queues[0].count, 1)
    assert.equal(result.queues[0].incomplete, true)
  })

  it('makes no calls for a user with no queues', async () => {
    const deps = {
      listLoans: async () => {
        throw new Error('no calls expected')
      },
      getReferral: async () => null,
    }
    const result = await loadStaffQueues(accountant, deps)
    assert.deepEqual(result.queues, [])
  })
})

describe('list returns currentRecommendation: null (seen live 2026-12-15)', () => {
  const recommendedInList = { id: 'x', status: 'PENDING', createdAt: '2026-12-14T15:50:00Z', currentRecommendation: null }
  const notRecommended = { id: 'y', status: 'PENDING', createdAt: '2026-12-13T09:00:00Z', currentRecommendation: null }
  const details = {
    x: { id: 'x', currentRecommendation: { id: 'rv', recommendation: 'RECOMMEND_DECLINE' } },
    y: { id: 'y', currentRecommendation: null },
  }
  const listing = async (params) => {
    if (params.status === 'READY_TO_DISBURSE') return page([])
    if (params.referredToCommittee) return page([])
    return page([recommendedInList, notRecommended])
  }

  it('keeps a recommended loan out of the officer queue after checking the loan', async () => {
    const looked = []
    const result = await loadStaffQueues(officer, {
      listLoans: listing,
      getReferral: async () => null,
      getLoan: async (id) => {
        looked.push(id)
        return details[id]
      },
    }, { now: NOW })
    const queue = result.queues.find((q) => q.id === QUEUE_IDS.OFFICER)
    assert.deepEqual(queue.loans.map((loan) => loan.id), ['y'])
    assert.equal(queue.incomplete, false)
    assert.deepEqual(looked.sort(), ['x', 'y'])
  })

  it('puts the recommended, unreferred loan in the MD referral queue', async () => {
    const result = await loadStaffQueues(md, {
      listLoans: listing,
      getReferral: async () => {
        const err = new Error('not found')
        err.status = 404
        throw err
      },
      getLoan: async (id) => details[id],
    }, { now: NOW })
    const queue = result.queues.find((q) => q.id === QUEUE_IDS.MD_REFERRAL)
    assert.deepEqual(queue.loans.map((loan) => loan.id), ['x'])
  })

  it('marks the queue incomplete when a loan lookup fails or the cap is hit', async () => {
    const failing = await loadStaffQueues(officer, {
      listLoans: listing,
      getReferral: async () => null,
      getLoan: async () => {
        throw new Error('boom')
      },
    }, { now: NOW })
    assert.equal(failing.queues[0].incomplete, true)

    const capped = await loadStaffQueues(officer, {
      listLoans: listing,
      getReferral: async () => null,
      getLoan: async (id) => details[id],
    }, { cap: 1, now: NOW })
    assert.equal(capped.queues[0].incomplete, true)
  })

  it('treats null as unknown when no loan lookup is available', async () => {
    const result = await loadStaffQueues(officer, { listLoans: listing, getReferral: async () => null }, { now: NOW })
    assert.equal(result.queues[0].incomplete, true)
  })
})
