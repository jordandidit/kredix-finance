import test from 'node:test'
import assert from 'node:assert/strict'
import { acceptSuggestions, firstMissing, needsAttention, remainingYes, applyBulkAnswer, reviewRequired, checklistChanges } from '../src/utils/appraisalChecklist.js'
import { crbPayload } from '../src/utils/affordability.js'
import { inputsFromForm, formFromInputs, validateRatiosForm } from '../src/components/staff/review/ratiosForm.js'

const row = (code, answer = 'YES') => ({ code, answerable: true, suggestion: { answer } })

test('only definite facts become suggestions, without replacing drafts or saved rows', () => {
  const fact = (code, status) => ({ ...row(code), systemFact: { status } })
  const items = [fact('yes', 'SATISFIED'), fact('no', 'NOT_SATISFIED'), fact('unknown', 'INDETERMINATE'),
    row('noFact'), { ...fact('later', 'SATISFIED'), answerable: false },
    { ...fact('saved', 'SATISFIED'), currentAnswer: { answer: 'NO' } }, fact('draft', 'SATISFIED')]
  const drafts = { draft: { answer: 'NO', remarks: 'Reviewed' } }
  const next = acceptSuggestions(items, drafts)
  assert.deepEqual(next, { ...drafts, yes: { answer: 'YES', remarks: '' }, no: { answer: 'NO', remarks: '' } })
  assert.deepEqual(remainingYes(items, drafts).map(item => item.code), ['yes', 'unknown', 'noFact'])
  assert.equal(needsAttention(items[1], next.no), true)
  assert.equal(needsAttention(items[0], { answer: 'NO' }), true)
  assert.equal(needsAttention({ ...row('x'), disagreement: true }), true)
  assert.equal(needsAttention(items[2]), false)
})

test('section shortcuts respect eligibility and section saves validate only their batch', () => {
  const rows = [row('a'), { ...row('b'), conditional: true }]
  assert.deepEqual(remainingYes(rows, {}), [rows[0]])
  const drafts = { a: { answer: 'YES' }, b: { answer: 'NOT_APPLICABLE' } }
  assert.equal(checklistChanges(rows, drafts).problems.length, 1)
  assert.equal(checklistChanges([rows[0]], drafts).problems.length, 0)
  assert.equal(checklistChanges([row('b')], { b: { ...drafts.b, remarks: 'why' } }).problems.length, 1)
})

test('jump uses the first exact missing code from the response, falling back to saved progress', () => {
  const rows = [row('S1_01'), row('S7_02'), { ...row('S8_01'), answerable: false }]
  assert.equal(firstMissing(rows, 'Missing [S8_01, S7_02, S1_01]').code, 'S7_02')
  assert.equal(firstMissing(rows, 'S7_020').code, 'S1_01')
})

test('CRB review preserves zero, requires differences and omits hidden fields', () => {
  const send = review => crbPayload('CLEAR', 'ref', '', review)
  assert.equal(send({ standing: 'DEFAULT' }), null)
  assert.equal(send({ days: -1 }), null)
  assert.equal(send({ days: '0.5' }), null)
  assert.equal(send({ result: 'DIFFERENCES_FOUND', differences: '  ' }), null)
  assert.equal(send({ days: '0' }).worstDaysPastDue24Months, 0)
  assert.deepEqual(send({ result: 'MATCHES', differences: 'old' }).liabilitiesCheck, { result: 'MATCHES' })
  assert.equal(crbPayload('PENDING', '', '', { days: '12' }).worstDaysPastDue24Months, undefined)
  assert.deepEqual(crbPayload('FLAGGED', 'ref', '', {
    result: 'DIFFERENCES_FOUND', differences: ' new loan ', standing: 'IN_ARREARS', days: 45,
  }), { status: 'FLAGGED', reference: 'ref', notes: undefined, currentStanding: 'IN_ARREARS',
    worstDaysPastDue24Months: 45, liabilitiesCheck: { result: 'DIFFERENCES_FOUND', notes: 'new loan' } })
})

test('statement scope starts blank and requires activity when selected', () => {
  const form = formFromInputs(null)
  assert.equal(form.statementScope, '')
  form.statementScope = 'BOTH'
  assert.ok(validateRatiosForm(form).statementScope)
  form.statementActivity = 'NONE'
  assert.equal(validateRatiosForm(form).statementScope, undefined)
  assert.equal(inputsFromForm(form).statementScope, 'BOTH')
})

test('bulk answers preserve completed rows and enforce each remark independently', () => {
  const rows = [{ ...row('a'), conditional: true }, { ...row('b'), conditional: true }]
  const drafts = { c: { answer: 'NO', remarks: 'Existing' } }
  const mixed = [...rows, row('c'), { ...row('d'), currentAnswer: { answer: 'YES' } }, { ...row('e'), answerable: false }]
  assert.equal(applyBulkAnswer(mixed, drafts, 'NOT_APPLICABLE'), drafts)
  const next = applyBulkAnswer(mixed, drafts, 'NO')
  assert.deepEqual(Object.keys(next).sort(), ['a', 'b', 'c'])
  assert.equal(next.c, drafts.c)
  const na = applyBulkAnswer(rows, drafts, 'NOT_APPLICABLE')
  assert.equal(checklistChanges(rows, na).problems.length, 2)
  na.a.remarks = 'Reason'
  assert.equal(checklistChanges(rows, na).problems[0].code, 'b')
  assert.equal(reviewRequired(rows[0], next.a), true)
  assert.equal(reviewRequired(rows[0], { answer: 'YES' }), false)
  assert.equal(reviewRequired({ ...rows[0], evidenceChangedSinceAnswer: true }, { answer: 'YES' }), true)
})
