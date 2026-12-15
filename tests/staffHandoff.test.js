import assert from 'node:assert/strict'
import { test } from 'node:test'
import { canReferToCommittee } from '../src/auth/roles.js'
import { ApiError, userMessageFromError } from '../src/api/errors.js'
import { toQuery } from '../src/api/query.js'
import { latestCreditReview, returnReason, reviewText } from '../src/utils/staffReviews.js'
import { buildDecisionSteps } from '../src/utils/decisionTimeline.js'
import { approverLine } from '../src/components/staff/review/creditDecision.js'
import { advisoryScoreText } from '../src/components/staff/review/ratiosForm.js'
import { approvalRecord, keyFactsView } from '../src/utils/offerFacts.js'
import { applicationStatusSummary } from '../src/utils/applicationList.js'
import { queueFor, QUEUE_IDS } from '../src/utils/staffQueues.js'

test('checklist refusal preserves the missing item codes', () => {
  const message = 'Complete the missing appraisal checklist items: S1_01, S7_02.'
  const error = new ApiError({ status: 409, code: 'APPRAISAL_CHECKLIST_INCOMPLETE', message })
  assert.equal(userMessageFromError(error), message)
})

test('return access follows referral permission and unresolved policy errors are readable', () => {
  assert.equal(canReferToCommittee({ roleNames: ['MANAGING_DIRECTOR'] }), false)
  assert.equal(canReferToCommittee({ permissions: ['REFER_LOAN_TO_COMMITTEE'] }), true)
  const error = new ApiError({ status: 409, code: 'UNRESOLVED_APPROVAL_POLICY', message: 'BOARD_COMMITTEE' })
  assert.match(userMessageFromError(error), /no board approval path/)
})

test('return form requires a reason of at most 2000 characters', () => {
  assert.equal(returnReason('   '), null)
  assert.equal(returnReason('  Check income.  '), 'Check income.')
  assert.equal(returnReason('x'.repeat(2000)).length, 2000)
  assert.equal(returnReason('x'.repeat(2001)), null)
})

test('a return shows the reviewer and reason without becoming a credit review or approval', () => {
  const returned = {
    reviewType: 'RETURNED_TO_OFFICER', reviewerName: 'Director',
    notes: 'Check income.', recommendation: 'RECOMMEND_APPROVAL',
  }
  const credit = { reviewType: 'CREDIT_REVIEW', recommendation: 'RECOMMEND_APPROVAL' }
  assert.equal(reviewText(returned), 'Returned by Director: Check income.')
  assert.equal(latestCreditReview({}, [returned, credit]), credit)
  assert.equal(latestCreditReview({}, [returned]), null)
  assert.equal(approvalRecord({ reviews: [returned] }).by, null)
  const steps = buildDecisionSteps({ status: 'PENDING' }, { reviews: [returned] })
  assert.equal(steps.find(step => step.id === 'review').complete, false)
  const loan = { status: 'PENDING', currentRecommendation: credit, recommendationStale: true }
  const officer = { roles: [{ permissions: ['RECOMMEND_LOAN'] }] }
  assert.deepEqual(queueFor(officer, loan), [QUEUE_IDS.OFFICER])
  assert.equal(applicationStatusSummary(loan).detail, 'Needs a new recommendation')
  assert.deepEqual(queueFor(officer, { ...loan, recommendationStale: false }), [])
})

test('only the server flag determines whether a recommendation is stale', () => {
  const loan = {
    status: 'PENDING',
    currentRecommendation: { reviewType: 'CREDIT_REVIEW', status: 'STALE' },
    reviewHistory: [{ reviewType: 'RETURNED_TO_OFFICER' }],
    currentRecommendationStale: true,
  }
  const officer = { permissions: ['RECOMMEND_LOAN'] }
  const md = { permissions: ['REFER_LOAN_TO_COMMITTEE'] }
  for (const recommendationStale of [false, undefined, true]) {
    const file = { ...loan, recommendationStale }
    assert.deepEqual(queueFor(officer, file), recommendationStale ? [QUEUE_IDS.OFFICER] : [])
    assert.deepEqual(queueFor(md, file, { referral: false }), recommendationStale ? [] : [QUEUE_IDS.MD_REFERRAL])
  }
})

test('the current referral filter is sent only when enabled', () => {
  for (const value of [false, 'false', undefined]) {
    assert.equal(toQuery({ status: 'PENDING', referredToCommittee: value }), '?status=PENDING')
  }
  for (const value of [true, 'true']) {
    assert.equal(toQuery({ referredToCommittee: value }), '?referredToCommittee=true')
  }
})

test('RATIOS distinguishes a missing response, an unscored file and stale advice', () => {
  assert.equal(advisoryScoreText(null), 'Score unavailable')
  assert.equal(advisoryScoreText({ scored: false }), 'Not scored yet')
  const summary = { scored: true, totalScore: 0, gradeLabel: 'Low', recommendation: 'REVIEW' }
  assert.match(advisoryScoreText(summary), /Advisory score 0%.*Low.*Review/)
  assert.doesNotMatch(advisoryScoreText(summary), /changed/)
  assert.match(advisoryScoreText({ ...summary, stale: true }), /Officer inputs changed since this score/)
})

test('staff approver display prefers the name and falls back to the staff identifier', () => {
  const loan = { approvedBy: 'staff', approvedAt: '2026-12-15T08:00:00Z' }
  assert.equal(approverLine({ ...loan, approvedByName: 'Director' }), 'Approved by Director on 15 Dec 2026')
  assert.equal(approverLine(loan), 'Approved by staff on 15 Dec 2026')
  assert.equal(approverLine({ approvedBy: null }), null)
})

test('cost of credit uses only the interest and fee totals', () => {
  const terms = { totalInterestPayable: '120', totalFeesAndCharges: '30', scheduledTotalPayable: 9999 }
  assert.equal(keyFactsView(terms).totalCostOfCredit, 150)
  assert.equal(keyFactsView({ ...terms, totalFeesAndCharges: 0 }).totalCostOfCredit, 120)
  assert.equal(keyFactsView({ ...terms, totalInterestPayable: null }).totalCostOfCredit, null)
})
