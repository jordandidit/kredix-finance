import test from 'node:test'
import assert from 'node:assert/strict'
import { formatDateTime, formatMoney } from '../src/lib/format.js'
import { enumLabel, productLabel, loanStatusLabel, repaymentFrequencyLabel } from '../src/utils/displayLabels.js'
import { duplicateWarnings, findDuplicateDocuments, scoringPromptHref } from '../src/utils/documentIntegrity.js'
import { applicableSections, suggestedAnswer, suggestedDrafts, completion, checklistChanges } from '../src/utils/appraisalChecklist.js'
import { affordability, compareDeclaredVsScoring, crbPayload, crbValidation } from '../src/utils/affordability.js'
import { maskId } from '../src/utils/maskId.js'
import { scoreExplanation, scoringInstallment, scoringText, formatFigure } from '../src/components/staff/review/ratiosForm.js'

test('staff display labels and nullable values', () => {
  assert.equal(formatMoney('500000'), 'RWF 500,000')
  assert.equal(formatMoney(null), '—')
  assert.equal(formatDateTime(null), '—')
  assert.match(formatDateTime('2026-12-14T15:00:25.682825Z'), /Dec 2026/)
  assert.equal(enumLabel(null), '—')
  assert.equal(enumLabel('REQUESTED'), 'Requested')
  assert.equal(enumLabel('LEASING_ASSET_QUOTATION'), 'Leasing asset quotation')
  for (const label of [productLabel, loanStatusLabel, repaymentFrequencyLabel, enumLabel]) {
    assert.equal(label('NEW_OPTION'), 'New Option')
  }
})

const a = { originalFileName: 'sample.jpg', documentType: 'A' }
const b = { ...a, documentType: 'B' }
test('only matching hashes identify the same file, even across names or under the same type', () => {
  assert.deepEqual(findDuplicateDocuments([a, b]), [])
  assert.deepEqual(findDuplicateDocuments([{ ...a, contentHash: 'ab' }, { ...b, contentHash: 'cd' }]), [])
  const first = { ...a, contentHash: 'ab'.repeat(32) }
  const second = { ...b, originalFileName: 'other', contentHash: first.contentHash.toUpperCase() }
  const warnings = duplicateWarnings(findDuplicateDocuments([first, second]), String)
  assert.equal(warnings.get(first), 'Same file as B.')
  assert.equal(warnings.get(second), 'Same file as A.')
  assert.equal(duplicateWarnings(findDuplicateDocuments([first, { ...first }]), String).get(first), 'Same file as A.')
})

const question = { code: 'q', answerable: true, systemFact: { status: 'SATISFIED' } }
test('suggestions are drafts, preserve saved answers and require remarks for disagreements', () => {
  const saved = { ...question, code: 'saved', currentAnswer: { answer: 'NO', remarks: 'Reviewed' } }
  const items = [question, saved]
  assert.equal(suggestedAnswer(question), 'YES')
  assert.equal(suggestedAnswer({ systemFact: { status: 'NOT_SATISFIED' } }), 'NO')
  assert.equal(suggestedAnswer({}), '')
  const drafts = suggestedDrafts(items, {})
  assert.deepEqual(completion(items), { answered: 1, total: 2 })
  assert.deepEqual(completion(items, drafts), { answered: 2, total: 2 })
  assert.deepEqual(checklistChanges(items, drafts).answers, [{ itemCode: 'q', answer: 'YES', remarks: undefined }])
  const changed = suggestedDrafts(items, { q: { answer: 'NO' } })
  assert.equal(checklistChanges(items, changed).problems.length, 1)
})

test('all answerable rows are visible, including S7_02', () => {
  const items = [{ ...question, section: 'Self-employed' }, { ...question, code: 'S7_02' }]
  const deferred = [{ section: '8', answerable: false }]
  assert.deepEqual(applicableSections([...items, ...deferred]), { items, deferred })
})

test('flag missing income lines in either direction and differences over ten percent', () => {
  const app = { financialPosition: { monthlySalaryOrBusinessIncome: 200000 } }
  const compare = income => compareDeclaredVsScoring(app, { income })
  assert.deepEqual(compare({ salary: 220000 }), [])
  assert.deepEqual(compareDeclaredVsScoring(app, null), [])
  assert.equal(compare({ salary: 179999 }).length, 1)
  assert.match(compare({})[0], /missing from scoring/)
  assert.match(compare({ salary: 200000, spouseIncome: 100000 })[0], /Spouse income of RWF 100,000/)
  assert.equal(affordability({ disposableIncome: 0, expectedInstallment: 1 }).tone, 'bad')
  assert.equal(affordability({ disposableIncome: 1, expectedInstallment: 1 }).tone, 'ok')
  assert.equal(affordability({}).tone, 'muted')
})

test('a deliberate CRB status and reference are required for a result', () => {
  assert.equal(crbValidation('', 'test').valid, false)
  assert.equal(crbValidation('PENDING', '').valid, true)
  for (const status of ['CLEAR', 'FLAGGED']) {
    assert.equal(crbValidation(status, '  ').valid, false)
    assert.equal(crbValidation(status, 'sample').valid, true)
  }
})

test('scoring uses stored figures first and explains missing scores', () => {
  const result = { recommendation: 'INCOMPLETE', capacity: { missingInputs: ['householdComposition'] }, figures: { installment: 50000 } }
  assert.match(scoreExplanation({ result }), /Incomplete.*household members/)
  assert.equal(scoringText('R4 Employment (E) (R4)'), 'Employment')
  assert.equal(scoringInstallment({ latestResult: { result } }, { installment: 1 }), 50000)
  assert.equal(scoringInstallment(null, { inputs: { installment: 10 } }), 10)
  assert.equal(formatFigure('installment', 50000), 'RWF 50,000')
})

test('mask identity numbers including short values', () => {
  assert.equal(maskId('TEST0000'), '•••• 0000')
  assert.equal(maskId('123'), '••••')
  assert.equal(maskId(null), '—')
})

test('only prompt for scoring when available and confirmed not yet run', () => {
  assert.equal(scoringPromptHref(null, false), null)
  assert.equal(scoringPromptHref('/score', true), null)
  assert.equal(scoringPromptHref('/score', undefined), null)
  assert.equal(scoringPromptHref('/score', false), '/score')
})

test('CRB request retains existing field names and trims entered values', () => {
  assert.equal(crbPayload('CLEAR', ' ', ''), null)
  assert.deepEqual(crbPayload('FLAGGED', ' ref ', ' note '), {
    status: 'FLAGGED', reference: 'ref', notes: 'note',
  })
})
