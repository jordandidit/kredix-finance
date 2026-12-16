import test from 'node:test'
import assert from 'node:assert/strict'
import { selectedSuggestions } from '../src/utils/appraisalChecklist.js'
import { crbPayload } from '../src/utils/affordability.js'
import { inputsFromForm, formFromInputs, validateRatiosForm } from '../src/components/staff/review/ratiosForm.js'

const row = (code, answer = 'YES') => ({ code, answerable: true, suggestion: { answer } })

test('accept only selected server suggestions without manual edits or saved answers', () => {
  const items = [row('yes'), row('na', 'NOT_APPLICABLE'), row('invalid', 'NO'), row('excluded'), row('draft'),
    { ...row('later'), answerable: false }, { ...row('answered'), currentAnswer: { answer: 'YES' } },
    { code: 'legacy', answerable: true, systemFact: { status: 'SATISFIED' } }]
  assert.deepEqual(selectedSuggestions(items, { draft: { answer: 'NO' } }, new Set(['excluded'])), ['yes', 'na'])
  assert.equal(selectedSuggestions(Array.from({ length: 101 }, (_, i) => row(String(i))), {}, new Set()).length, 100)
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
