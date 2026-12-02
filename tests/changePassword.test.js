import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { changePasswordProblem } from '../src/utils/changePassword.js'

const good = { current: 'Old-Password-1', next: 'New-Password-12', confirm: 'New-Password-12' }

describe('change password', () => {
  it('accepts a strong, matching, different password', () => assert.equal(changePasswordProblem(good), ''))

  it('names the first problem', () => {
    const check = (change, text) => assert.match(changePasswordProblem({ ...good, ...change }), text)
    check({ current: '' }, /current/)
    check({ next: 'Short-1a' }, /12 and 128/)
    check({ next: `Aa1-${'x'.repeat(125)}` }, /12 and 128/)
    check({ next: 'alllowercase-1' }, /upper and lower/)
    check({ next: good.current }, /different/)
    check({ confirm: 'New-Password-13' }, /do not match/)
  })
})
