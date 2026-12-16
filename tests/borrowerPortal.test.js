import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveKycView } from '../src/utils/kycDisplay.js'
import { acceptGate, keyFactsView, agreementLabel, reviewKey, agreementContent } from '../src/utils/offerFacts.js'
import { borrowerSnapshot, borrowerRequests } from '../src/utils/loanSnapshot.js'
import { notificationLink, requestResolved } from '../src/utils/borrowerMessages.js'
import { incomeFields, loanFields, pendingApplication, prefillWork } from '../src/utils/applicationWork.js'
import { loanStatusLabel } from '../src/utils/displayLabels.js'
import { borrowerDocumentGroups } from '../src/utils/documentLabels.js'
import { formatDateTime } from '../src/utils/money.js'

const user = { firstname: 'Example', lastname: 'Test', dateOfBirth: '1990-01-01', kycVerified: true }
test('identity reconciles status and verified fields', () => {
  const details = { personaVerifiedName: ' TÉST   Example ', verifiedDateOfBirth: '1990-01-01T00:00:00Z' }
  const view = resolveKycView({ status: 'VERIFIED', details })
  assert.equal(view.state, 'verified')
  assert.equal(view.prefill.dateOfBirth, user.dateOfBirth)
  assert.equal(view.maskedName, 'TÉST •••')
  assert.equal(resolveKycView({}).state, 'not_started')
  assert.equal(resolveKycView({ status: 'PENDING' }).state, 'in_progress')
  assert.equal(resolveKycView({ status: 'FAILED' }).action, 'retry')
})

test('verification wins over a later failure and conflicting ID details', () => {
  const details = { personaVerifiedName: 'Different Name', verifiedDateOfBirth: '1991-01-01', status: 'FAILED' }
  for (const status of [{ status: 'FAILED', resultCode: 'PROVIDER_ERROR', kycVerified: true },
    { status: 'VERIFIED', resultCode: 'APPROVED_AFTER_REVIEW' }, { status: 'PENDING', kycVerified: true }]) {
    const view = resolveKycView({ user, status, details })
    assert.equal(view.state, 'verified')
    assert.equal(view.action, 'apply')
    assert.doesNotMatch(view.body, /unavailable/)
  }
})

test('only status determines review, rejection and retry actions', () => {
  const resolve = (status, resultCode) => resolveKycView({
    user, status: { status, resultCode }, details: { kycVerified: true },
  })
  for (const code of ['IDENTITY_MISMATCH', 'OTHER']) {
    const view = resolve('UNDER_REVIEW', code)
    assert.equal(view.action, null)
    assert.match(view.body, code === 'IDENTITY_MISMATCH' ? /will contact you/ : /reviewing your documents/)
  }
  assert.equal(resolve('FAILED', 'IDENTITY_REJECTED').action, 'contact')
  for (const code of ['DECLINED', 'ABANDONED', 'EXPIRED', 'KYC_EXPIRED', 'PROVIDER_ERROR', 'UNKNOWN']) {
    assert.equal(resolve('FAILED', code).action, 'retry')
  }
  assert.match(resolve('FAILED', 'UNKNOWN').body, /temporarily unavailable/)
  assert.equal(resolve('PENDING').action, 'continue')
  assert.equal(resolve('NOT_STARTED').action, 'start')
})

const loan = { status: 'OFFERED', reference: 'LN-TEST', id: 'synthetic' }
test('acceptance requires acknowledgement and review of this version', () => {
  const keyFacts = { kfsStatus: 'ACKNOWLEDGED', agreementVersion: 2 }
  assert.equal(acceptGate({ loan, agreementOpened: true }).canAccept, false)
  assert.equal(acceptGate({ loan, keyFacts }).canAccept, false)
  assert.equal(acceptGate({ loan, keyFacts, agreementOpened: true }).canAccept, true)
  assert.equal(acceptGate({ loan, keyFacts, agreement: { version: 2, openedAt: '2026-01-01' } }).canAccept, true)
  assert.equal(acceptGate({ loan, keyFacts, agreement: { version: 1, openedAt: '2026-01-01' } }).canAccept, false)
  assert.equal(agreementLabel('GENERATED'), 'Ready to sign')
})
test('offer uses the scheduled total, explicit fees and monthly unit', () => {
  const facts = keyFactsView({ approvedPrincipal: 350000, interestRate: 5, interestRateUnit: 'PERCENT_PER_MONTH',
    tenureMonths: 12, interestCalculationMethod: 'DECLINING_BALANCE', regularInstallmentAmount: 39489,
    totalAmountToRepay: 473866, totalKnownFees: 0, schedule: [{ dueDate: '2027-01-14' }],
    payoutDetails: { accountNumber: 'example1234' } })
  assert.equal(facts.totalInterest, 123866)
  assert.equal(facts.instalment, 39489)
  assert.equal(facts.annualRateNominal, 60)
  assert.equal(facts.firstDueDate, '2027-01-14')
  assert.equal(facts.payoutAccount, '****1234')
  assert.equal(keyFactsView({ interestRate: 5 }).annualRateNominal, null)
  assert.equal(keyFactsView({ totalAmountToRepay: 150, approvedPrincipal: 100 }).totalInterest, null)
  assert.equal(keyFactsView({ totalAmountToRepay: 150, approvedPrincipal: 100, totalFees: 10 }).totalInterest, 40)
})

for (const status of ['PENDING', 'AWAITING_BORROWER_INFORMATION', 'OFFERED', 'READY_TO_DISBURSE', 'DECLINED', 'EXPIRED', 'CANCELLED']) {
  test(status + ' hides balances and instalment counts', () => {
    const rows = borrowerSnapshot({ status, nextPaymentDate: '2027-01-14', outstandingTotal: 123, installmentsPaid: 0 })
    assert.deepEqual(rows.map(row => row.label), ['Projected first payment'])
  })
}
for (const status of ['DISBURSED', 'ACTIVE', 'OVERDUE', 'DEFAULTED', 'PAID']) {
  test(status + ' shows the server balance', () => {
    assert.equal(borrowerSnapshot({ status, outstandingTotal: 55 })[0].value, 'RWF 55')
  })
}
test('only open requests during review appear', () => {
  const requests = [{ message: 'Upload proof', status: 'OPEN' }, { status: 'CLOSED' }]
  assert.deepEqual(borrowerRequests(loan, requests), [])
  assert.deepEqual(borrowerRequests({ status: 'PENDING' }, requests), ['Upload proof'])
})
test('messages resolve by loan and chronology', () => {
  const request = { title: 'More information required', content: 'See LN-TEST.', createdAt: '2026-01-01' }
  const approval = { title: 'Loan approved', payload: { loanReference: loan.reference }, createdAt: '2026-01-02' }
  assert.equal(notificationLink(request, [loan]), '/loans/synthetic/documents')
  assert.equal(notificationLink({ title: 'Agreement ready', loanId: 'example' }), '/loans/example/agreement')
  assert.equal(notificationLink(approval), '/loans/LN-TEST/agreement')
  assert.equal(notificationLink({}), null)
  assert.equal(requestResolved(request, [approval]), true)
  assert.equal(requestResolved(request, [{ ...approval, createdAt: '2025-01-01' }]), false)
  assert.equal(requestResolved(request, [{ ...approval, payload: { loanReference: 'LN-OTHER' } }]), false)
  assert.equal(requestResolved(request, [], [loan]), true)
  assert.equal(formatDateTime('2026-01-01T22:30:00Z'), '2 Jan 2026, 00:30')
})
test('borrower status labels', () => {
  assert.deepEqual(['PENDING', 'OFFERED', 'READY_TO_DISBURSE', 'ACTIVE', 'PAID'].map(s => loanStatusLabel(s, 'borrower')),
    ['Under review', 'Your offer is ready', 'Accepted. Waiting for payout', 'Active', 'Paid off'])
})
test('work prefill preserves draft values and binds income once', () => {
  const mapped = { employment: { monthlyIncome: 50, otherIncome: 5 }, financialPosition: { existingLoanRepayments: 4 } }
  const next = prefillWork({ employment: { monthlyIncome: 60 } }, mapped)
  assert.equal(next.hasLiabilities, 'yes')
  assert.deepEqual(incomeFields(next.employment), { salaryIncome: 60, otherIncome: 5 })
  assert.equal(next.financialPosition.salaryIncome, 60)
  assert.equal(pendingApplication([{ status: 'PENDING' }, loan]), loan)
})
test('repayment amount and liability answer stay in sync', () => {
  assert.equal(loanFields('no', 12).answer, 'yes')
  assert.equal(loanFields('yes', 0).answer, 'no')
  assert.equal(loanFields('no', 12, 'answer').repayments, 0)
  assert.equal(loanFields('yes', 0, 'answer', [{ monthlyInstallment: 12 }]).repayments, 12)
})
test('picker prioritises requested types and removes combined ID', () => {
  const groups = borrowerDocumentGroups(['NATIONAL_ID_OR_PASSPORT', 'NATIONAL_ID_FRONT', 'NATIONAL_ID_BACK'], ['NATIONAL_ID_BACK'])
  assert.deepEqual(groups, [{ label: 'Requested', types: ['NATIONAL_ID_BACK'] }, { label: 'Other', types: ['NATIONAL_ID_FRONT'] }])
})

test('agreement review belongs to one loan and revision, metadata is not a document', () => {
  assert.notEqual(reviewKey('a', 1, 'v1'), reviewKey('a', 2, 'v2'))
  assert.notEqual(reviewKey('a', 1, 'v1'), reviewKey('b', 1, 'v1'))
  assert.equal(reviewKey('a', 1, null), null)
  assert.equal(agreementContent({ agreementNumber: 'test', terms: {} }), null)
  assert.equal(agreementContent({}, { termsText: 'Example terms' }), 'Example terms')
})
test('borrower can review structured agreement terms from the agreement endpoint', () => {
  const terms = {
    loan: { approvedPrincipal: 2000000, monthlyInterestRate: 2.5, currency: 'RWF' },
    fees: [{ amount: 0 }, { amount: 500 }],
    repayment: { earlyPaymentPenalty: false },
    governingLaw: 'Republic of Rwanda',
  }
  const fields = agreementContent({ terms }, { termsText: 'Offer summary' })
  assert.deepEqual(fields[0].content[0], { label: 'Approved Principal', content: 2000000 })
  assert.equal(fields[0].content[1].content, 2.5)
  assert.deepEqual(fields[1].content.map(item => item.content[0].content), [0, 500])
  assert.equal(fields[2].content[0].content, false)
  assert.equal(fields[3].content, 'Republic of Rwanda')
  assert.equal(agreementContent({ terms: { loan: {}, fees: [], text: ' ' } }), null)
})
