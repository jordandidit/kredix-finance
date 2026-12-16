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
  currentRecommendation: { id: 'r2' },
  recommendationStale: true,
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
    }
    const result = await loadStaffQueues(committee, deps, { now: NOW })
    assert.equal(result.queues[0].id, QUEUE_IDS.COMMITTEE)
    assert.equal(result.queues[0].count, 1)
    assert.equal(result.queues[0].incomplete, false)
    assert.equal(calls.length, 1)
    assert.ok(calls.every((params) => params.limit <= 100))
  })

  it('uses one pending list for more than 20 unrecommended files and preserves server order', async () => {
    const files = Array.from({ length: 25 }, (_, id) => ({ ...pendingNoRec, id, principal: 100 - id }))
    const calls = []
    const result = await loadStaffQueues(officer, {
      listLoans: async (params) => {
        calls.push(params)
        return page([pendingStale, ...files, pendingRec])
      },
    }, { sortBy: 'principal', order: 'desc', now: NOW })
    assert.equal(calls.length, 1)
    assert.equal(calls[0].sortBy, 'principal')
    assert.equal(calls[0].order, 'desc')
    assert.deepEqual(result.queues[0].loans, [pendingStale, ...files])
    assert.equal(result.queues[0].incomplete, false)
  })

  it('uses list recommendations and excludes current referrals from the MD queue', async () => {
    const referred = { ...pendingRec, id: 'referred' }
    const result = await loadStaffQueues(md, {
      listLoans: async (params) => {
        if (params.status === 'READY_TO_DISBURSE') return page([ready])
        if (params.referredToCommittee) return page([referred])
        return page([pendingNoRec, pendingRec, referred, pendingStale])
      },
    })
    assert.deepEqual(result.queues[0].loans, [pendingRec])
    assert.deepEqual(result.queues[1].loans, [ready])
  })

  it('marks queues incomplete when the list has more loans than one page', async () => {
    const deps = {
      listLoans: async (params) =>
        params.referredToCommittee ? page([], 0) : page([pendingNoRec], 250),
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
    }
    const result = await loadStaffQueues(accountant, deps)
    assert.deepEqual(result.queues, [])
  })
})
