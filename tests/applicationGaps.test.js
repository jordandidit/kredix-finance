import test from 'node:test'
import assert from 'node:assert/strict'
import { defaultApplication } from '../src/types/loanApplication.js'
import { mapApplicationToApplyRequest as request } from '../src/services/applicationMapper.js'
import { mapDraftToFormValues as restore, mapFormToDraftUpdate as patch } from '../src/services/draftMapper.js'

const form = () => structuredClone(defaultApplication)

test('guarantor acknowledgement survives apply and draft round trip', () => {
  for (const declarationAck of [true, false]) {
    const v = form()
    Object.assign(v.guarantor, { included: 'yes', declarationAck })
    const body = request(v)
    assert.equal(body.guarantors[0].declarationAccepted, declarationAck)
    assert.equal(restore(body).guarantor.declarationAck, declarationAck)
    assert.equal(restore(patch(v, 1)).guarantor.declarationAck, declarationAck)
  }
})

import { createStepSchema } from '../src/schemas/loanApplicationSchema.js'
import { totalMonths, prefillWork, loanFields, pendingApplication, businessApplicant } from '../src/utils/applicationWork.js'

test('whole years and remaining months preserve precision in job drafts', () => {
  const v = form()
  Object.assign(v.employment, { status: 'employed', durationYears: '1', durationMonths: '6', employerName: 'Sample', position: 'Tester', monthlyIncome: 100 })
  Object.assign(v.residentialAddress, { yearsAtResidence: '0', monthsAtResidence: '6' })
  assert.equal(request(v).employment.employmentOrBusinessDurationMonths, 18)
  assert.equal(request(v).personal.yearsAtCurrentResidence, 0)
  assert.equal(restore(patch(v, 0)).employment.durationMonths, '6')
  assert.equal(totalMonths(0, 0), 0)
  for (const bad of ['', '3 years', '1.5', -1]) assert.equal(totalMonths(bad, 0), null)
  v.employment.durationMonths = 12
  assert.equal(createStepSchema('employment', k => k).safeParse(v).success, false)
  v.employment.status = 'notEmployed'
  assert.equal(createStepSchema('employment', k => k).safeParse(v).success, true)
})
test('one income, live residential address, guarantor employment and declaration', () => {
  const v = form()
  Object.assign(v.employment, { monthlyIncome: 125, otherIncome: 7 })
  Object.assign(v.financialPosition, { salaryIncome: 1, otherIncome: 2 })
  Object.assign(v.workAddress, { sameAsResidential: true, village: 'Stale' })
  v.residentialAddress.village = 'Updated'
  Object.assign(v.guarantor, { included: 'yes', occupation: 'Tester', employerName: 'Sample', declarationAck: true,
    fullName: 'Synthetic Person', telephone: '00000000', nationalId: 'TEST', relationship: 'Friend' })
  const body = request(v)
  assert.equal(body.employment.workOrBusinessAddress, 'Updated')
  assert.equal(body.financialPosition.monthlySalaryOrBusinessIncome, 125)
  assert.equal(body.financialPosition.otherMonthlyIncome, 7)
  assert.equal(body.employment.otherMonthlyIncome, 7)
  assert.equal(body.guarantors[0].employmentOrBusiness, 'Tester at Sample')
  assert.equal(restore(body).guarantor.employerName, 'Sample')
  assert.ok(createStepSchema('guarantor', k => k).safeParse(v).success)
  assert.ok(!createStepSchema('review', k => k).safeParse(v).success)
  assert.ok(businessApplicant('selfEmployed'))
  assert.equal(businessApplicant('employed'), false)
})
test('prior work prefill, pending loan priority and repayment sync', () => {
  const mapped = restore({ employment: { averageMonthlyIncome: 500, employmentOrBusinessDurationMonths: 21 } })
  const v = prefillWork(form(), mapped)
  assert.equal(v.employment.durationMonths, '9')
  assert.equal(v.financialPosition.salaryIncome, '500')
  assert.equal(loanFields('no', 20).answer, 'yes')
  assert.equal(loanFields('no', 20, 'answer').repayments, 0)
  assert.equal(loanFields('yes', '', 'answer', [{ monthlyInstallment: 10 }]).repayments, 10)
  assert.equal(pendingApplication([{ status: 'PENDING' }, { status: 'OFFERED' }]).status, 'OFFERED')
})

test('salary basis is explicit and net deductions are exclusive', () => {
  const v = form()
  v.employment.status = 'employed'
  assert.ok(!('incomeBasis' in request(v).financialPosition))
  v.hasLiabilities = 'yes'
  v.liabilities = [{ lender: 'Sample', deducted: 'yes', monthlyInstallment: 9 }]
  Object.assign(v.financialPosition, { incomeBasis: 'NET_SALARY', deductedTotal: 5, existingLoanRepayments: 9 })
  const body = request(v)
  const key = 'monthlyLoanRepaymentsAlreadyDeductedFromNetSalary'
  assert.equal(body.financialPosition.incomeBasis, 'NET_SALARY')
  assert.equal(body.existingLiabilities[0].deductedFromReportedNetSalary, true)
  assert.equal(restore(body).liabilities[0].deducted, 'yes')
  assert.ok(!(key in body.financialPosition))
  // The repayment total is always the sum of the rows, whatever the form field says.
  assert.equal(body.financialPosition.monthlyExistingLoanRepayments, 9)
  v.liabilities[0].deducted = ''
  assert.ok(!createStepSchema('financial', k => k).safeParse(v).success)
  v.liabilities[0].deducted = 'yes'
  v.financialPosition.incomeBasis = 'UNSPECIFIED'
  assert.equal(request(v).financialPosition.incomeBasis, 'UNSPECIFIED')
  assert.ok(!('deductedFromReportedNetSalary' in request(v).existingLiabilities[0]))
  v.employment.status = 'businessOwner'
  v.financialPosition.incomeBasis = 'NET_SALARY'
  assert.ok(!('incomeBasis' in request(v).financialPosition))
  assert.ok(!('deductedFromReportedNetSalary' in request(v).existingLiabilities[0]))
})
test('residential street and house number round trip', () => {
  const v = form()
  Object.assign(v.residentialAddress, { street: 'Test Lane', houseNumber: '2A' })
  assert.equal(restore(patch(v, 2)).residentialAddress.street, 'Test Lane')
  assert.equal(request(v).personal.houseNumber, '2A')
})

import { loanTypeFromPurpose, loanUse, LOAN_USES, purposeFields, LOAN_USE_LABELS } from '../src/utils/applicationConfig.js'
test('all purpose defaults, ambiguous uses and changes', () => {
  const groups = [
    ['CONSUMER', ['personalConsumption', 'health', 'education', 'housePurchase']],
    ['BUSINESS', ['retailTrade', 'manufacturingHandicraft', 'services', 'workingCapital']],
    [null, ['transport', 'equipment', 'vehicle', 'constructionRenovation', 'land', 'other']],
  ]
  assert.deepEqual(groups.flatMap(group => group[1]).sort(), [...LOAN_USES].sort())
  for (const [type, keys] of groups) {
    for (const purpose of keys) {
      assert.equal(loanTypeFromPurpose(purpose), type)
      assert.equal(purposeFields(LOAN_USE_LABELS[purpose]).purpose, purpose)
      assert.equal(loanUse({ purpose }).loanTypeSource, type ? 'DERIVED' : undefined)
      assert.equal(loanUse({ purpose, loanType: 'BUSINESS' }).loanTypeSource, 'ANSWERED')
    }
  }
})

import { ageBands, applicationFacts, businessStep, factErrors, incomeTotal } from '../src/utils/applicationFacts.js'
import { APPLICATION_EXTENDED_FIELDS, GUARANTOR_SELF_CONFIRM } from '../src/constants/lending.js'

function extendedForm() {
  const v = form()
  v.employment.status = 'employed'
  v.personal.maritalStatus = 'married'
  v.financing.purpose = 'retailTrade'
  v.hasLiabilities = 'yes'
  v.liabilities = [{ lender: 'Sample', lenderType: 'BANK' }]
  Object.assign(v.guarantor, { included: 'yes', monthlyIncome: 250, monthlyObligations: 15, guaranteesOthers: 'no' })
  Object.assign(v.facts, {
    householdComposition: [{ ageBand: 'AGE_30_59', sex: 'FEMALE' }],
    assets: { land: 250 }, business: { monthlySales: 800 }, vehicleExpense: 9,
    incomeLines: [{ type: 'rent', amount: 100 }, { type: 'commissions', amount: 50 }],
    borrowedBefore: 'yes', lateOver30: 'yes', worstDaysPastDue24Months: '45',
    spouseIncome: 1000, spouseIncomeSource: 'Sample', spouseConsent: true,
    references: [1, 2].map(i => ({ name: 'Example ' + i, phone: '00000000', relationship: 'Test' })),
  })
  return v
}
test('flags off: exact apply and draft keys, including nested sections', () => {
  assert.equal(APPLICATION_EXTENDED_FIELDS, false)
  assert.equal(GUARANTOR_SELF_CONFIRM, false)
  const v = extendedForm()
  const body = request(v)
  const keys = (obj, list) => assert.deepEqual(Object.keys(obj).sort(), list.split(' ').sort())
  const sections = 'personal employment loanRequest financialPosition existingLiabilities collateral guarantors'
  keys(body, sections)
  keys(patch(v, 1), sections + ' version confirmedSteps')
  keys(body.personal, 'fullName gender dateOfBirth nationality maritalStatus nationalIdOrPassport tinNumber primaryPhone secondaryPhone email street houseNumber residenceVillage residenceCell residenceSector residenceDistrict residenceProvince yearsAtCurrentResidence')
  keys(body.employment, 'employmentStatus employerOrBusinessName positionOrBusinessActivity employmentOrBusinessDurationMonths averageMonthlyIncome otherMonthlyIncome otherIncomeSource workOrBusinessAddress workOrBusinessPhone')
  keys(body.financialPosition, 'monthlySalaryOrBusinessIncome otherMonthlyIncome monthlyRent monthlyUtilities monthlySchoolFees monthlyFoodHousehold monthlyTransport monthlyExistingLoanRepayments monthlyOtherExpenses')
  keys(body.loanRequest, 'requestedAmount purpose productType requestedTenureMonths repaymentFrequency disbursementMethod disbursementDestination disbursementBankName disbursementAccountHolderName')
  keys(body.existingLiabilities[0], 'lenderName originalAmount outstandingBalance monthlyInstallment')
  keys(body.guarantors[0], 'fullName nationalIdOrPassport phone email employmentOrBusiness residenceAddress relationshipToApplicant declarationAccepted')
})
test('extended apply and draft map raw facts, excluding staff-only verification', () => {
  const v = extendedForm()
  const b = request(v, true)
  assert.equal(b.loanRequest.loanType, 'BUSINESS')
  assert.equal(b.loanRequest.loanTypeSource, 'DERIVED')
  const info = b.additionalInformation
  assert.deepEqual(Object.keys(info).sort(),
    ['assets', 'business', 'creditHistory', 'expenses', 'household', 'incomeLines', 'references', 'spouseIncome'])
  assert.equal(info.household.members, 1)
  assert.deepEqual(info.household.composition, v.facts.householdComposition)
  assert.equal(info.assets.land, 250)
  assert.deepEqual(info.spouseIncome, { amount: 1000, source: 'Sample', consentDeclared: true })
  assert.ok(!JSON.stringify(b).includes('spouseIncomeVerifiedWithConsent'))
  assert.deepEqual(info.creditHistory, { borrowedBefore: true, lateOver30Days24Months: true, worstDaysPastDue24Months: 45 })
  assert.equal(b.existingLiabilities[0].lenderType, 'BANK')
  assert.equal(b.guarantors[0].applicantDeclaredFinances.monthlyObligations, 15)
  assert.equal(info.business.monthlySales, 800)
  assert.equal(info.expenses.vehicle, 9)
  assert.equal(info.references.length, 2)
  assert.equal(incomeTotal(info.incomeLines), 150)
  for (const key of ['household', 'assets', 'spouseIncome', 'business', 'references']) assert.ok(!(key in b))
  assert.equal(b.employment.otherMonthlyIncome, 150)
  assert.equal(b.financialPosition.otherMonthlyIncome, 150)
  const d = patch(v, 2, true)
  assert.deepEqual(d, { ...b, version: 2, confirmedSteps: d.confirmedSteps })
  const restored = restore(d, form(), true)
  assert.deepEqual(request(restored, true), b)
})
test('hidden sections and unconsented spouse income are omitted', () => {
  const v = extendedForm()
  v.facts.spouseConsent = false
  assert.ok(factErrors(v, 'workMoney').length)
  assert.ok(!('spouseIncome' in request(v, true).additionalInformation))
  v.facts.spouseConsent = true
  v.personal.maritalStatus = 'single'
  v.financing.purpose = 'education'
  v.facts.borrowedBefore = 'no'
  v.facts.noAssets = true
  const b = request(v, true).additionalInformation
  assert.ok(!('spouseIncome' in b || 'business' in b))
  assert.deepEqual(b.creditHistory, { borrowedBefore: false })
  assert.equal(b.assets.land, 0)
  v.financing.loanType = 'BUSINESS'
  assert.equal(businessStep(v), 'loanSecurity')
  assert.equal(request(v, true).loanRequest.loanTypeSource, 'ANSWERED')
  v.employment.status = 'selfEmployed'
  v.financing.loanType = 'CONSUMER'
  assert.equal(businessStep(v), 'workMoney')
  assert.equal(applicationFacts(v).business.monthlySales, 800)
})
test('household bands, history, ambiguous purpose and two referees are validated', () => {
  const v = extendedForm()
  for (const band of ageBands) {
    v.facts.householdComposition[0].ageBand = band
    assert.deepEqual(factErrors(v, 'workMoney'), [])
  }
  v.facts.householdComposition[0].ageBand = 'UNKNOWN'
  v.facts.worstDaysPastDue24Months = 20
  assert.equal(factErrors(v, 'workMoney').length, 2)
  v.financing.purpose = 'vehicle'
  v.facts.references.pop()
  assert.equal(factErrors(v, 'loanSecurity').length, 4)
})

import { factReview } from '../src/utils/applicationFacts.js'
import { questionsLeft } from '../src/schemas/loanApplicationSchema.js'
import { guarantorConfirmationAvailable } from '../src/services/guarantorConfirmation.js'
import en from '../src/i18n/application.en.js'
import rw from '../src/i18n/application.rw.js'
test('review uses applicable facts in both languages, confirmation has no endpoint', () => {
  const v = extendedForm()
  assert.equal(guarantorConfirmationAvailable(), false)
  assert.equal(questionsLeft('review', v, k => k), 4)
  for (const dict of [en, rw]) {
    const t = key => key.split('.').reduce((obj, part) => obj?.[part], dict)
    const rows = factReview(v, t, false)
    assert.ok(rows.every(([label]) => label))
    assert.ok(rows.some(([label]) => label === t('spouseIncome')))
    assert.ok(rows.some(([label]) => label === t('monthlyObligations')))
    assert.ok(!factReview(v, t, true).some(([label]) => label === t('monthlyObligations')))
    assert.ok(!JSON.stringify(dict).includes('FRW'))
  }
})

import { expenseTotal } from '../src/utils/applicationWork.js'
import { resolveKycView } from '../src/utils/kycDisplay.js'
test('borrower expense summary counts payroll deductions once', () => {
  const position = { rent: 30, existingLoanRepayments: 50 }
  const rows = [{ monthlyInstallment: 10, deducted: 'yes' }, { monthlyInstallment: 40, deducted: 'no' }]
  assert.equal(expenseTotal(position, rows, true, 5), 75)
  assert.equal(expenseTotal(position, rows, false, 5), 85)
})
test('verified identity prefill omits masked, failed and mismatched data', () => {
  const details = { verifiedName: 'Example Test', verifiedIdNumber: 'TEST-ID', verifiedDateOfBirth: '1991-01-01' }
  const status = { kycVerified: true, status: 'VERIFIED' }
  assert.deepEqual(resolveKycView({ status, details }).prefill, {
    fullName: 'Example Test', nationalId: 'TEST-ID', dateOfBirth: '1991-01-01',
  })
  assert.deepEqual(resolveKycView({ details, status: 'FAILED' }).prefill, {})
  assert.deepEqual(resolveKycView({ details, status: { status: 'UNDER_REVIEW', resultCode: 'IDENTITY_MISMATCH' } }).prefill, {})
  assert.equal(resolveKycView({ status, details: { ...details, verifiedIdNumber: '****' } }).prefill.nationalId, undefined)
})
test('draft restores business dropdown, custom activity and zero months', () => {
  const v = form()
  Object.assign(v.employment, { status: 'businessOwner', position: 'other', otherBusinessType: 'Testing', durationYears: 0, durationMonths: 0 })
  const next = restore(patch(v, 1))
  assert.equal(next.employment.position, 'other')
  assert.equal(next.employment.otherBusinessType, 'Testing')
  assert.equal(next.employment.durationMonths, '0')
})
test('extended step validation accepts matching fields and rejects incomplete ones', () => {
  const v = extendedForm()
  Object.assign(v.employment, { employerName: 'Test', position: 'Example', durationYears: 1, durationMonths: 6, monthlyIncome: 100 })
  v.financialPosition.incomeBasis = 'NET_SALARY'
  Object.assign(v.liabilities[0], { id: 'one', originalAmount: 200, outstandingBalance: 100, monthlyInstallment: 10, deducted: 'no' })
  const schema = createStepSchema('workMoney', k => k, [], true)
  assert.equal(schema.safeParse(v).success, true)
  v.facts.spouseConsent = false
  assert.equal(schema.safeParse(v).success, false)
  v.personal.maritalStatus = 'single'
  assert.equal(schema.safeParse(v).success, true)
})

test('draft values override earlier answers without carrying over payroll consent', async () => {
  const { createServer } = await import('vite')
  const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    appType: 'custom', optimizeDeps: { noDiscovery: true }, logLevel: 'error' })
  try {
    const { prefillPersonalDetails } = await vite.ssrLoadModule('/src/utils/applicationPrefill.js')
    const priorApplication = request(extendedForm(), true)
    priorApplication.employment.averageMonthlyIncome = 150
    priorApplication.financialPosition.incomeBasis = 'NET_SALARY'
    priorApplication.existingLiabilities[0].deductedFromReportedNetSalary = true
    const prior = prefillPersonalDetails(form(), { priorApplication, verified: { fullName: 'Sample Example' } })
    assert.equal(prior.personal.fullName, 'Sample Example')
    assert.equal(prior.employment.monthlyIncome, '150')
    assert.equal(prior.financialPosition.incomeBasis, '')
    assert.equal(prior.liabilities[0].deducted, '')
    const resumed = restore({ employment: { averageMonthlyIncome: 200 } }, prior)
    assert.equal(resumed.employment.monthlyIncome, '200')
  } finally {
    await vite.close()
  }
})
