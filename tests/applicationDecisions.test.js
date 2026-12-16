import test from 'node:test'
import assert from 'node:assert/strict'
import { defaultApplication } from '../src/types/loanApplication.js'
import { DECLARATION_RECORDS, GUARANTOR_OFFICER_RECORD } from '../src/constants/lending.js'
import { mapApplicationToApplyRequest as request, declarationRecords } from '../src/services/applicationMapper.js'
import { mapDraftToFormValues as restore, mapFormToDraftUpdate as patch } from '../src/services/draftMapper.js'
import { createStepSchema } from '../src/schemas/loanApplicationSchema.js'
import { repaymentsTotal } from '../src/utils/applicationWork.js'
import { restoreFacts } from '../src/utils/applicationFacts.js'
import {
  buildOfficerGuarantorRecord,
  emptyOfficerRecord,
  guarantorStatusLabel,
  officerRecordErrors,
  reconfirmationNeeded,
} from '../src/utils/guarantorRecord.js'
import { recordGuarantorConfirmation } from '../src/services/guarantorConfirmation.js'

const form = () => structuredClone(defaultApplication)
const consented = () => {
  const v = form()
  Object.assign(v.declaration, {
    acknowledged: true, thirdPartyVerification: true, creditBureauConsent: true,
    signedName: 'Example Applicant', language: 'rw',
  })
  return v
}

test('flags for consent records and officer guarantor entry start off', () => {
  assert.equal(DECLARATION_RECORDS, false)
  assert.equal(GUARANTOR_OFFICER_RECORD, false)
  assert.ok(!('declarations' in request(consented())))
})

test('three separate versioned consents, no client timestamp', () => {
  const body = request(consented(), false, true)
  assert.deepEqual(body.declarations, {
    applicationAccuracy: { accepted: true, version: '1.0' },
    thirdPartyVerification: { accepted: true, version: '1.0' },
    creditBureauConsent: { accepted: true, version: '1.0' },
  })
  assert.equal(body.signedName, 'Example Applicant')
  assert.equal(body.language, 'rw')
  assert.ok(!/signedAt|signedDate|acceptedAt/.test(JSON.stringify(body)))
  assert.equal(declarationRecords({}).declarations.creditBureauConsent.accepted, false)
})

test('a draft save never carries consents', () => {
  assert.ok(!('declarations' in patch(consented(), 1)))
})

test('review step needs every consent and the name, but no date', () => {
  const schema = createStepSchema('review', k => k)
  assert.ok(schema.safeParse(consented()).success)
  for (const key of ['acknowledged', 'thirdPartyVerification', 'creditBureauConsent']) {
    const v = consented()
    v.declaration[key] = false
    const result = schema.safeParse(v)
    assert.ok(!result.success)
    assert.deepEqual(result.error.issues.map(i => i.path.join('.')), ['declaration.' + key])
  }
  assert.ok(!('signedDate' in form().declaration))
})

test('existing-loan repayments always come from the loan rows', () => {
  assert.equal(repaymentsTotal('no', [{ monthlyInstallment: 99 }]), 0)
  assert.equal(repaymentsTotal('', []), '')
  assert.equal(repaymentsTotal('yes', [{ monthlyInstallment: '10' }, { monthlyInstallment: 15 }]), 25)
  const v = form()
  v.hasLiabilities = 'yes'
  v.liabilities = [{ lender: 'Sample', originalAmount: 100, outstandingBalance: 50, monthlyInstallment: 12 }]
  v.financialPosition.existingLoanRepayments = 999
  assert.equal(request(v).financialPosition.monthlyExistingLoanRepayments, 12)
  assert.equal(request(v).existingLiabilities.length, 1)
})

test('a legacy summary-only draft restores to listed loans and never resends the summary', () => {
  const legacy = {
    employment: { employmentStatus: 'EMPLOYED' },
    financialPosition: {
      incomeBasis: 'NET_SALARY',
      monthlyExistingLoanRepayments: 40,
      monthlyLoanRepaymentsAlreadyDeductedFromNetSalary: 40,
    },
    existingLiabilities: [],
  }
  const v = restore(legacy)
  assert.equal(v.hasLiabilities, 'yes')
  assert.ok(!('summaryOnly' in v.financialPosition))
  assert.ok(!createStepSchema('financial', k => k).safeParse(v).success)
  const body = request(v)
  assert.ok(!('monthlyLoanRepaymentsAlreadyDeductedFromNetSalary' in body.financialPosition))
})

test('facts restore from the grouped section and from the earlier flat proposal', () => {
  const base = defaultApplication.facts
  const grouped = restoreFacts({
    additionalInformation: {
      household: { members: 1, composition: [{ ageBand: 'AGE_18_29', sex: 'MALE' }] },
      spouseIncome: { amount: 10, source: 'Sample', consentDeclared: true },
      creditHistory: { borrowedBefore: true, lateOver30Days24Months: false, worstDaysPastDue24Months: 0 },
      expenses: { vehicle: 7 },
    },
  }, base)
  assert.equal(grouped.householdComposition[0].ageBand, 'AGE_18_29')
  assert.equal(grouped.spouseIncome, 10)
  assert.equal(grouped.spouseConsent, true)
  assert.equal(grouped.borrowedBefore, 'yes')
  assert.equal(grouped.lateOver30, 'no')
  assert.equal(grouped.worstDaysPastDue24Months, '0')
  assert.equal(grouped.vehicleExpense, 7)
  const flat = restoreFacts({ householdComposition: [{ ageBand: 'AGE_1', sex: 'FEMALE' }], vehicleExpense: 3 }, base)
  assert.equal(flat.householdComposition[0].ageBand, 'AGE_1')
  assert.equal(flat.vehicleExpense, 3)
})

test('officer guarantor record: declined needs evidence only, confirmed needs the guarantor’s own answers', () => {
  assert.deepEqual(Object.keys(officerRecordErrors(emptyOfficerRecord())).sort(), ['evidenceNotes', 'method', 'outcome'])
  const declined = { ...emptyOfficerRecord(), outcome: 'DECLINED', method: 'PHONE_CALL', evidenceNotes: 'Called the guarantor on the listed number.' }
  assert.deepEqual(officerRecordErrors(declined), {})
  assert.deepEqual(buildOfficerGuarantorRecord(declined), {
    outcome: 'DECLINED', source: 'OFFICER_RECORDED', method: 'PHONE_CALL', evidenceNotes: declined.evidenceNotes,
  })
  const confirmed = { ...declined, outcome: 'CONFIRMED', method: 'IN_PERSON' }
  assert.deepEqual(Object.keys(officerRecordErrors(confirmed)).sort(),
    ['declarationByGuarantor', 'guaranteesOthers', 'monthlyIncome', 'monthlyObligations'])
  Object.assign(confirmed, { declarationByGuarantor: true, monthlyIncome: '300,000', monthlyObligations: '0', guaranteesOthers: 'yes' })
  assert.deepEqual(Object.keys(officerRecordErrors(confirmed)), ['installmentsGuaranteedForOthers'])
  confirmed.installmentsGuaranteedForOthers = '20000'
  assert.deepEqual(officerRecordErrors(confirmed), {})
  const record = buildOfficerGuarantorRecord(confirmed)
  assert.equal(record.source, 'OFFICER_RECORDED')
  assert.equal(record.declarationAcceptedByGuarantor, true)
  assert.deepEqual(record.finances, {
    monthlyIncome: 300000, monthlyObligations: 0, guaranteesOthers: true, installmentsGuaranteedForOthers: 20000,
  })
})

test('guarantor status wording, reconfirmation rule and no live endpoint', async () => {
  assert.equal(guarantorStatusLabel('CONFIRMED', 'OFFICER_RECORDED'), 'Confirmed · recorded by an officer')
  assert.equal(guarantorStatusLabel('CONFIRMED', 'GUARANTOR_EMAIL'), 'Confirmed · by the guarantor (email link)')
  assert.equal(guarantorStatusLabel('PENDING', 'GUARANTOR_EMAIL'), 'Invitation sent')
  assert.equal(guarantorStatusLabel(undefined), 'Not invited yet')
  const agreed = { amount: 500000, tenureMonths: 12, installment: 56413 }
  assert.equal(reconfirmationNeeded(agreed, { amount: 400000, tenureMonths: 12, installment: 45000 }), false)
  assert.equal(reconfirmationNeeded(agreed, { amount: 500000, tenureMonths: 18, installment: 40000 }), true)
  assert.equal(reconfirmationNeeded(agreed, { amount: 600000 }), true)
  await assert.rejects(recordGuarantorConfirmation('id', {}), /not available yet/)
})
