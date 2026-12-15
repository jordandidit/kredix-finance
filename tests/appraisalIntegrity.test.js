import test from 'node:test'
import assert from 'node:assert/strict'
import { formatDateTime, formatMoney } from '../src/lib/format.js'
import { enumLabel, productLabel, loanStatusLabel, repaymentFrequencyLabel } from '../src/utils/displayLabels.js'
import { duplicateWarnings, findDuplicateDocuments, scoringPromptHref, requestVerification } from '../src/utils/documentIntegrity.js'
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
test('only flag different types with matching evidence', () => {
  assert.deepEqual(findDuplicateDocuments([a, { ...a }, { ...b, originalFileName: 'other' }]), [])
  assert.deepEqual(findDuplicateDocuments([{}, {}]), [])
  const groups = findDuplicateDocuments([a,b])
  assert.equal(groups[0].keyUsed, 'originalFileName')
  assert.match(duplicateWarnings(groups, String).get(a), /Same file name also attached as B/)
})

test('hash overrides filename and size, size distinguishes names', () => {
  for (const key of ['fileSize', 'contentHash']) {
    assert.deepEqual(findDuplicateDocuments([{ ...a, [key]: '1' }, { ...b, [key]: '2' }]), [])
  }
  assert.equal(findDuplicateDocuments([{ ...a, fileSize: 0 }, { ...b, fileSize: 0 }])[0].keyUsed, 'fileSize+originalFileName')
  const groups = findDuplicateDocuments([{ ...a, contentHash: 'x' }, { ...b, contentHash: 'x', originalFileName: 'other' }])
  assert.equal(groups[0].keyUsed, 'contentHash')
  assert.match(duplicateWarnings(groups, String).get(groups[0].documents[1]), /Same file also/)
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

test('employment filters and deferred post-appraisal items', () => {
  const salaried = { ...question, section: 'Salaried' }
  const self = { ...question, subsection: 'Self-employed' }
  const rows = [salaried, self, { section: '8', answerable: false }, { section: '9', answerable: false }]
  assert.deepEqual(applicableSections(rows, { employmentStatus: 'EMPLOYED' }).items, [salaried])
  assert.deepEqual(applicableSections(rows, { employmentStatus: 'SELF_EMPLOYED' }).items, [self])
  assert.equal(applicableSections(rows).deferred.length, 2)
  assert.equal(applicableSections(rows).items.length, 2)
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

test('single and bulk verification preserve the action until confirmation', () => {
  const warnings = duplicateWarnings(findDuplicateDocuments([a, b]), String)
  let calls = 0
  for (const docs of [[a], [a, b, {}]]) {
    let plan
    requestVerification(docs, warnings, () => calls++, pending => { plan = pending })
    assert.equal(plan.flagged.length, Math.min(docs.length, 2))
    assert.equal(calls, 0)
    plan.verify()
    assert.equal(calls, 1)
    calls = 0
  }
  requestVerification([{}], warnings, () => calls++, assert.fail)
  assert.equal(calls, 1)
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
