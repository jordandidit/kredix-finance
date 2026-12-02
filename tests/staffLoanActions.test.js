import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { checklistChanges, effectiveAnswer, groupBySection } from '../src/utils/appraisalChecklist.js'
import { bankOptionsFromApi, withCurrentBank } from '../src/utils/bankOptions.js'
import { LOAN_BOOK_FILTERS, loanBookFilter } from '../src/utils/loanBook.js'
import { payoutDetails } from '../src/utils/payoutDetails.js'

const row = (code, extra = {}) => ({ code, section: '1', text: code, answerable: true, ...extra })
const codes = (list) => list.map((item) => item.code)

describe('bank options', () => {
  it('reads the backend shape', () => {
    assert.deepEqual(bankOptionsFromApi({ banks: [{ code: 'BRD', name: 'BRD Bank' }, {}] }), [
      { value: 'BRD Bank', label: 'BRD Bank' },
    ])
    assert.deepEqual(bankOptionsFromApi(null), [])
  })

  it('keeps an older saved bank selectable without duplicating listed ones', () => {
    const options = [{ value: 'A', label: 'A' }]
    assert.equal(withCurrentBank(options, 'A'), options)
    assert.equal(withCurrentBank(options, ''), options)
    assert.deepEqual(withCurrentBank(options, 'Old')[0], { value: 'Old', label: 'Old' })
  })
})

describe('appraisal checklist', () => {
  it('sends only changed rows, trimmed', () => {
    const items = [
      row('A', { currentAnswer: { answer: 'YES', remarks: null } }),
      row('B', { currentAnswer: { answer: 'NO', remarks: 'x' } }),
      row('C'),
      row('D', { answerable: false }),
    ]
    const result = checklistChanges(items, {
      A: { answer: 'YES', remarks: '  ' },
      B: { answer: 'YES', remarks: ' y ' },
      C: { answer: 'NO', remarks: '' },
      D: { answer: 'YES', remarks: '' },
    })
    assert.deepEqual(result.answers, [
      { itemCode: 'B', answer: 'YES', remarks: 'y' },
      { itemCode: 'C', answer: 'NO', remarks: undefined },
    ])
    assert.deepEqual(result.problems, [])
  })

  it('needs a remark for not applicable and for contradicting a definite system record', () => {
    const items = [
      row('A', { conditional: true }),
      row('B', { systemFact: { status: 'NOT_SATISFIED' } }),
      row('C', { systemFact: { status: 'SATISFIED' } }),
      row('D', { systemFact: { status: 'INDETERMINATE' } }),
    ]
    const drafts = {
      A: { answer: 'NOT_APPLICABLE', remarks: ' ' },
      B: { answer: 'YES', remarks: '' },
      C: { answer: 'NO', remarks: '' },
      D: { answer: 'NO', remarks: '' },
    }
    assert.deepEqual(codes(checklistChanges(items, drafts).problems), ['A', 'B', 'C'])
    Object.values(drafts).forEach((draft) => (draft.remarks = 'why'))
    assert.deepEqual(checklistChanges(items, drafts).problems, [])
  })

  it('flags a remark without an answer', () => {
    const { problems } = checklistChanges([row('A')], { A: { answer: '', remarks: 'note' } })
    assert.deepEqual(codes(problems), ['A'])
  })

  it('shows the unsaved edit over the saved answer, including a cleared remark', () => {
    const item = row('A', { currentAnswer: { answer: 'YES', remarks: 'old' } })
    assert.deepEqual(effectiveAnswer(item, { answer: 'NO', remarks: '' }), { answer: 'NO', remarks: '' })
    assert.deepEqual(effectiveAnswer(item), { answer: 'YES', remarks: 'old' })
  })

  it('groups rows by section and subsection', () => {
    const groups = groupBySection([row('A'), row('B', { subsection: 'x' }), row('C', { subsection: 'x' })])
    assert.deepEqual(groups.map((group) => [group.title, codes(group.items)]), [
      ['1', ['A']],
      ['1 — x', ['B', 'C']],
    ])
  })
})

describe('loan book filter', () => {
  it('opens on all open loans and reads each status', () => {
    for (const value of [null, '', 'PENDING', 'junk']) assert.equal(loanBookFilter(value).value, 'OPEN')
    for (const item of LOAN_BOOK_FILTERS) assert.equal(loanBookFilter(item.value.toLowerCase()), item)
  })

  it('counts paid-out loans as active and never lists unpaid-out ones', () => {
    assert.deepEqual(loanBookFilter('ACTIVE').statuses, ['DISBURSED', 'ACTIVE'])
    const listed = new Set(LOAN_BOOK_FILTERS.flatMap((item) => item.statuses))
    assert.deepEqual([...listed].sort(), ['ACTIVE', 'DEFAULTED', 'DISBURSED', 'OVERDUE', 'PAID'])
  })
})

describe('payout details', () => {
  const empty = { method: '', bankName: '', destinationAccountMasked: '' }
  const bank = { disbursementMethod: 'BANK_TRANSFER', disbursementBankName: 'Equity', disbursementDestination: '12345678' }

  it('uses the borrower details from the application', () => {
    const result = payoutDetails(empty, bank)
    assert.deepEqual([result.bankName, result.accountMask, result.complete], ['Equity', '****5678', true])
  })

  it('never pairs the saved account with a different bank or method', () => {
    const other = payoutDetails({ ...empty, bankName: 'BK' }, bank)
    assert.deepEqual([other.bankChanged, other.accountMask, other.complete], [true, '', false])
    const momo = payoutDetails({ ...empty, method: 'MOBILE_MONEY' }, bank)
    assert.deepEqual([momo.methodChanged, momo.bankName, momo.accountMask, momo.complete], [true, '', '', false])
    assert.equal(payoutDetails({ ...empty, bankName: 'BK', destinationAccountMasked: '****1' }, bank).complete, true)
  })

  it('needs a bank on older loans that have none saved', () => {
    assert.equal(payoutDetails(empty, { ...bank, disbursementBankName: null }).complete, false)
    assert.equal(payoutDetails({ ...empty, bankName: 'BK' }, { ...bank, disbursementBankName: null }).complete, true)
  })
})
