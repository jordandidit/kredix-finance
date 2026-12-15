import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  groupSearchResults,
  looksSensitive,
  searchDestination,
  searchQueryFrom,
} from '../src/utils/staffSearch.js'

describe('looksSensitive', () => {
  it('keeps phone numbers, IDs and emails out of URLs', () => {
    assert.equal(looksSensitive('0788 000 111'), true)
    assert.equal(looksSensitive('+250788000111'), true)
    assert.equal(looksSensitive('1199980000000001'), true)
    assert.equal(looksSensitive('someone@example.test'), true)
  })

  it('allows names and references', () => {
    assert.equal(looksSensitive('Test Borrower'), false)
    assert.equal(looksSensitive('LN-2026-0042'), false)
    assert.equal(looksSensitive('42'), false)
  })
})

describe('searchDestination / searchQueryFrom', () => {
  it('puts references in ?q= and sensitive text in router state', () => {
    assert.deepEqual(searchDestination('/staff/applications', 'LN-2026-0042'), {
      to: '/staff/applications?q=LN-2026-0042',
      state: null,
    })
    assert.deepEqual(searchDestination('/staff/applications', '0788000111'), {
      to: '/staff/applications',
      state: { q: '0788000111' },
    })
    assert.equal(searchQueryFrom(new URLSearchParams(''), { q: '0788000111' }), '0788000111')
    assert.equal(searchQueryFrom(new URLSearchParams('q=abc'), { q: 'x' }), 'abc')
    assert.equal(searchQueryFrom(new URLSearchParams(''), null), '')
  })
})

describe('groupSearchResults', () => {
  const loans = [
    { id: 'l1', reference: 'LN-1', status: 'PENDING', firstName: 'Test', lastName: 'Applicant' },
    { id: 'l2', reference: 'LN-2', status: 'ACTIVE', firstName: 'Test', lastName: 'Borrower' },
    { id: 'l3', reference: 'LN-3', status: 'OFFERED', firstName: 'Other', lastName: 'Person', phoneNumber: '0788000111' },
  ]
  const preApps = [
    { id: 'p1', fullName: 'Test Prospect', status: 'RECEIVED' },
    { id: 'p2', fullName: 'Test Closed', status: 'CLOSED' },
  ]

  it('groups hits into applications, pre-apps and loan book', () => {
    const groups = groupSearchResults({ loans, preApps }, 'test')
    const byId = Object.fromEntries(groups.map((g) => [g.id, g]))
    assert.deepEqual(byId.applications.items.map((r) => r.item.id), ['l1'])
    assert.deepEqual(byId['loan-book'].items.map((r) => r.item.id), ['l2'])
    assert.deepEqual(byId['pre-apps'].items.map((r) => r.item.id), ['p1'])
    assert.equal(byId['loan-book'].items[0].href, '/staff/loans/l2')
    assert.equal(byId['pre-apps'].items[0].href, '/staff/pre-applications?open=p1')
  })

  it('matches phone numbers across formats', () => {
    const groups = groupSearchResults({ loans, preApps }, '+250 788 000 111')
    assert.deepEqual(groups[0].items.map((r) => r.item.id), ['l3'])
    assert.equal(groups[0].allHref.to, '/staff/applications')
  })
})
