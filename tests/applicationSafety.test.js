import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'node:test'
import { defaultApplication } from '../src/types/loanApplication.js'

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

function jsonResponse(status, body) {
  const text = body == null ? '' : JSON.stringify(body)
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => null },
    text: async () => text,
    blob: async () => new Blob(),
  }
}

const emptyForm = {
  ...defaultApplication,
  personal: {
    ...defaultApplication.personal,
    fullName: 'Ada',
    telephone: '+250780000000',
    email: 'ada@example.com',
  },
  financing: { ...defaultApplication.financing, amount: '500000', period: '3', productType: 'assetFinance' },
}

describe('application submit safety', () => {
  let calls
  let fetchImpl

  beforeEach(() => {
    calls = []
    globalThis.sessionStorage = memoryStorage()
    globalThis.localStorage = memoryStorage()
    fetchImpl = async (url, options = {}) => {
      const href = String(url)
      const method = options.method || 'GET'
      calls.push({ href, method })
      throw new Error(`unmocked ${method} ${href}`)
    }
    globalThis.fetch = (url, options) => fetchImpl(url, options)
  })

  afterEach(() => {
    delete globalThis.fetch
  })

  it('does not call legacy apply after a draft mutation when submit 404s', async () => {
    const { submitLoanApplication } = await import('../src/services/applicationService.js')
    fetchImpl = async (url, options = {}) => {
      const href = String(url)
      const method = options.method || 'GET'
      calls.push({ href, method })
      if (href.endsWith('/application-drafts/current')) {
        return jsonResponse(200, { id: 'draft-1', version: 1 })
      }
      if (href.endsWith('/application-drafts/draft-1') && method === 'PATCH') {
        return jsonResponse(200, { id: 'draft-1', version: 2 })
      }
      if (href.endsWith('/application-drafts/draft-1/submit')) {
        return jsonResponse(404, { success: false, message: 'missing', code: 'NOT_FOUND' })
      }
      return jsonResponse(500, { message: 'unexpected' })
    }

    await assert.rejects(() => submitLoanApplication(emptyForm), (error) => error.status === 404)
    assert.equal(
      calls.some((item) => item.href.includes('/loans/apply')),
      false,
    )
  })

  it('uses legacy apply only when the draft collection is missing (405) before any save', async () => {
    const { submitLoanApplication } = await import('../src/services/applicationService.js')
    fetchImpl = async (url, options = {}) => {
      const href = String(url)
      const method = options.method || 'GET'
      calls.push({ href, method })
      if (href.endsWith('/application-drafts/current')) {
        return jsonResponse(405, { message: 'Method Not Allowed' })
      }
      if (href.endsWith('/loans/apply') && method === 'POST') {
        return jsonResponse(200, { id: 'loan-1', reference: 'KX-1', status: 'PENDING' })
      }
      return jsonResponse(500, { message: 'unexpected' })
    }

    const result = await submitLoanApplication(emptyForm)
    assert.equal(result.via, 'legacy-apply')
    assert.equal(result.loanId, 'loan-1')
  })

  it('does not overwrite a conflicted draft without consent', async () => {
    const { syncApplicationDraft, DraftConflictError } = await import('../src/services/applicationService.js')
    let patchCount = 0
    fetchImpl = async (url, options = {}) => {
      const href = String(url)
      const method = options.method || 'GET'
      calls.push({ href, method })
      if (method === 'PATCH') {
        patchCount += 1
        return jsonResponse(409, {
          success: false,
          code: 'DRAFT_VERSION_CONFLICT',
          message: 'conflict',
          data: { currentVersion: 4 },
        })
      }
      if (href.endsWith('/application-drafts/draft-1') && method === 'GET') {
        return jsonResponse(200, { id: 'draft-1', version: 4, personal: { fullName: 'Server' } })
      }
      return jsonResponse(500, { message: 'unexpected' })
    }

    await assert.rejects(
      () => syncApplicationDraft(emptyForm, { id: 'draft-1', version: 1 }),
      (error) => error instanceof DraftConflictError && error.currentVersion === 4,
    )
    assert.equal(patchCount, 1)
  })
})
