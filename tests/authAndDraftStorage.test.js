import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import { APPLICATION_DRAFT_KEY } from '../src/utils/applicationConfig.js'
import { clearDraft, loadDraft, saveDraft } from '../src/utils/applicationDraft.js'
import { canReviewKycIdentity, isStaffUser, postLoginPathFor, sanitizeReturnPath } from '../src/auth/roles.js'
import { networkErrorFrom, isUncertainMutationError } from '../src/api/errors.js'

it('requires explicit identity review permission even for staff', () => {
  assert.equal(canReviewKycIdentity({ roleNames: ['LOAN_OFFICER'] }), false)
  const reviewer = { authorities: ['REVIEW_KYC_IDENTITY'] }
  assert.equal(canReviewKycIdentity(reviewer), true)
  assert.equal(isStaffUser(reviewer), true)
})

function memoryStorage() {
  const map = new Map()
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => {
      map.set(String(key), String(value))
    },
    removeItem: (key) => {
      map.delete(String(key))
    },
    clear: () => map.clear(),
    key: (index) => [...map.keys()][index] ?? null,
    get length() {
      return map.size
    },
  }
}

describe('return path validation', () => {
  it('rejects open redirects', () => {
    assert.equal(sanitizeReturnPath('https://evil.example/phish'), null)
    assert.equal(sanitizeReturnPath('//evil.example/phish'), null)
    assert.equal(sanitizeReturnPath('\\evil'), null)
  })

  it('keeps staff on staff home when next is a borrower or foreign path', () => {
    const staff = { roleNames: ['LOAN_OFFICER'], permissions: ['VIEW_ALL_LOANS'] }
    assert.equal(postLoginPathFor(staff, '/staff/applications'), '/staff/applications')
    assert.equal(postLoginPathFor(staff, '/loans'), '/staff/dashboard')
    assert.equal(postLoginPathFor(staff, 'https://evil.example'), '/staff/dashboard')
  })

  it('does not send borrowers to staff routes', () => {
    const borrower = { roleNames: ['USER'] }
    assert.equal(postLoginPathFor(borrower, '/staff/dashboard'), '/loans')
    assert.equal(postLoginPathFor(borrower, '/apply'), '/apply')
  })
})

describe('application draft pointer storage', () => {
  beforeEach(() => {
    globalThis.sessionStorage = memoryStorage()
    globalThis.localStorage = memoryStorage()
  })

  it('does not persist application field values', () => {
    saveDraft({
      userId: 'user-1',
      lang: 'en',
      step: 2,
      serverDraftId: 'draft-9',
    })
    const raw = sessionStorage.getItem(`${APPLICATION_DRAFT_KEY}:user-1`)
    const parsed = JSON.parse(raw)
    assert.equal(parsed.values, undefined)
    assert.equal(parsed.serverDraftId, 'draft-9')
    assert.equal(loadDraft('user-1').step, 2)
  })

  it('wipes a legacy full-form localStorage payload', () => {
    const key = `${APPLICATION_DRAFT_KEY}:user-1`
    localStorage.setItem(
      key,
      JSON.stringify({
        userId: 'user-1',
        savedAt: Date.now(),
        lang: 'rw',
        step: 1,
        values: { personal: { nationalId: '1199', telephone: '+2507' }, income: 900000 },
      }),
    )
    const pointer = loadDraft('user-1')
    assert.equal(pointer.lang, 'rw')
    assert.equal(pointer.step, 1)
    const leftover = localStorage.getItem(key)
    assert.equal(leftover, null)
    const session = JSON.parse(sessionStorage.getItem(key))
    assert.equal(session.values, undefined)
  })

  it('does not leak another user pointer', () => {
    saveDraft({ userId: 'user-a', lang: 'en', step: 1 })
    assert.equal(loadDraft('user-b'), null)
    clearDraft('user-a')
    assert.equal(loadDraft('user-a'), null)
  })
})

describe('mutation network classification', () => {
  it('treats aborted POST as uncertain, not a safe retry', () => {
    const error = networkErrorFrom({ name: 'AbortError' }, { method: 'POST' })
    assert.equal(error.code, 'UNCERTAIN_MUTATION')
    assert.equal(isUncertainMutationError(error), true)
  })

  it('treats aborted GET as a timeout', () => {
    const error = networkErrorFrom({ name: 'AbortError' }, { method: 'GET' })
    assert.equal(error.code, 'TIMEOUT')
    assert.equal(isUncertainMutationError(error), false)
  })
})
