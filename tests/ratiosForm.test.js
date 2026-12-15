import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  ADVISORY_LINE,
  DERIVED_INPUT_KEYS,
  HOUSEHOLD_COUNT_GUIDE,
  HOUSEHOLD_HELP_TEXT,
  describeRatiosError,
  diffInputPaths,
  formFromInputs,
  formatCoverage,
  formatFigure,
  formatFraction,
  formatWholeRwf,
  inputsFromForm,
  isRatiosEditableStatus,
  isRatiosPilotProduct,
  isResultStale,
  labelForPath,
  collectUnansweredQuestions,
  questionForInput,
  resolveAppraisalJumpPath,
  isAppraisalSectionIncomplete,
  newGuarantorForm,
  ratiosFormWarnings,
  saveThenEvaluate,
  validateRatiosForm,
} from '../src/components/staff/review/ratiosForm.js'

describe('RATIOS evidence used by the appraisal checklist', () => {
  const ratings = {
    statementActivity: 'NONE', cashFlow: 'POOR', incomeStability: 'LOW',
    worstDaysPastDue24Months: 0, references: 'POOR', bureauStatus: 'DEFAULT',
  }

  it('leaves untouched evidence blank and sends null even with financial prefill', () => {
    for (const source of [null, { income: { salary: 500000 }, liabilities: { personalLoans: 10000 } }]) {
      const form = formFromInputs(source)
      const payload = inputsFromForm(form, source)
      for (const key of [...Object.keys(ratings), 'borrowedBefore']) {
        assert.equal(form[key], '', key)
        assert.equal(payload[key], null, key)
      }
    }
  })

  it('preserves explicit adverse ratings and zero days past due on resave', () => {
    const payload = inputsFromForm(formFromInputs(ratings), ratings)
    for (const [key, value] of Object.entries(ratings)) assert.equal(payload[key], value, key)
  })
})

const savedInputs = {
  ratiosProduct: 'Asset Finance',
  loanType: 'INDIVIDUAL',
  residenceMonths: 24,
  employment: 'PERMANENT',
  currentJobMonths: 36,
  borrowedBefore: true,
  worstDaysPastDue24Months: 0,
  bureauStatus: 'PERFORMING',
  assets: { cashAndDeposits: 500000, land: null, housing: 0, vehicles: null, sharesAndOther: null },
  liabilities: null,
  income: { salary: 800000, spouseIncome: null, spouseIncomeVerifiedWithConsent: false },
  expenses: { food: 150000 },
  householdMembers: 2,
  householdComposition: [
    { ageBand: 'AGE_30_59', sex: 'FEMALE' },
    { ageBand: 'AGE_5_9', sex: 'MALE' },
  ],
  guarantors: [{ hasOtherLoansOrGuarantees: false, finances: { salary: 600000 }, serverNote: 'keep' }],
  business: null,
  futureServerField: { nested: 1 },
}

function apiError(status, code, details = null, message = 'Request failed') {
  return Object.assign(new Error(message), { status, code, details })
}

describe('pilot gating', () => {
  it('covers Asset financing / leasing, Mortgage finance, and Money lending', () => {
    assert.equal(isRatiosPilotProduct('ASSET_FINANCING_LEASING'), true)
    assert.equal(isRatiosPilotProduct('MORTGAGE_FINANCE'), true)
    assert.equal(isRatiosPilotProduct('MONEY_LENDING'), true)
    assert.equal(isRatiosPilotProduct('PERSONAL_LOAN'), false)
    assert.equal(isRatiosPilotProduct('SALARY_LOAN'), false)
    assert.equal(isRatiosPilotProduct(undefined), false)
  })

  it('only PENDING and AWAITING_BORROWER_INFORMATION are editable', () => {
    assert.equal(isRatiosEditableStatus('PENDING'), true)
    assert.equal(isRatiosEditableStatus('AWAITING_BORROWER_INFORMATION'), true)
    for (const status of ['RECOMMENDED', 'APPROVED', 'REJECTED', 'DISBURSED', 'OFFERED']) {
      assert.equal(isRatiosEditableStatus(status), false, status)
    }
  })
})

describe('form <-> inputs mapping', () => {
  it('round-trips saved inputs without reporting changes', () => {
    const form = formFromInputs(savedInputs)
    const inputs = inputsFromForm(form, savedInputs)
    assert.deepEqual(diffInputPaths(inputs, savedInputs), [])
  })

  it('keeps unknown server keys (top level and nested)', () => {
    const inputs = inputsFromForm(formFromInputs(savedInputs), savedInputs)
    assert.deepEqual(inputs.futureServerField, { nested: 1 })
    assert.equal(inputs.guarantors[0].serverNote, 'keep')
  })

  it('never sends server-derived keys', () => {
    const base = { ...savedInputs, loanAmount: 1, installment: 2, totalRepayable: 3, collateralForcedSaleValue: 4 }
    const inputs = inputsFromForm(formFromInputs(base), base)
    for (const key of DERIVED_INPUT_KEYS) assert.equal(key in inputs, false, key)
  })

  it('ignores derived keys when diffing so a saved copy is not reported as dirty', () => {
    const base = { ...savedInputs, loanAmount: 1 }
    const inputs = inputsFromForm(formFromInputs(base), base)
    assert.deepEqual(diffInputPaths(inputs, base), [])
  })

  it('keeps blank distinct from zero', () => {
    const form = formFromInputs(savedInputs)
    assert.equal(form.assets.housing, '0')
    assert.equal(form.assets.land, '')
    form.assets.land = ''
    form.assets.housing = '0'
    const inputs = inputsFromForm(form, savedInputs)
    assert.equal(inputs.assets.land, null)
    assert.equal(inputs.assets.housing, 0)
  })

  it('keeps null groups null when nothing is entered', () => {
    const inputs = inputsFromForm(formFromInputs(savedInputs), savedInputs)
    assert.equal(inputs.liabilities, null)
  })

  it('maps tri-state booleans', () => {
    const form = formFromInputs(null)
    assert.equal(form.borrowedBefore, '')
    assert.equal(inputsFromForm(form).borrowedBefore, null)
    form.borrowedBefore = 'false'
    assert.equal(inputsFromForm(form).borrowedBefore, false)
  })

  it('accepts thousands separators', () => {
    const form = formFromInputs(null)
    form.income.salary = '1,250,000'
    assert.equal(inputsFromForm(form).income.salary, 1250000)
  })

  it('preserves server business annex without a form editor', () => {
    const form = formFromInputs(savedInputs)
    const inputs = inputsFromForm(form, savedInputs)
    assert.equal(inputs.business, null)
    const withBusiness = { ...savedInputs, business: { grossMarginRate: 0.4 } }
    assert.deepEqual(inputsFromForm(formFromInputs(withBusiness), withBusiness).business, {
      grossMarginRate: 0.4,
    })
  })

  it('canonicalizes scoring product casing for Asset Finance', () => {
    const form = formFromInputs(
      { ...savedInputs, ratiosProduct: 'Asset finance' },
      { productType: 'ASSET_FINANCING_LEASING' },
    )
    assert.equal(form.ratiosProduct, 'Asset Finance')
    assert.equal(
      inputsFromForm(form, savedInputs, { productType: 'ASSET_FINANCING_LEASING' }).ratiosProduct,
      'Asset Finance',
    )
  })

  it('removing every guarantor sends an empty list', () => {
    const form = formFromInputs(savedInputs)
    form.guarantors = []
    assert.deepEqual(inputsFromForm(form, savedInputs).guarantors, [])
  })
})

describe('validation (format only)', () => {
  const valid = () => formFromInputs(savedInputs)

  it('accepts a valid form', () => {
    assert.deepEqual(validateRatiosForm(valid(), { productType: 'ASSET_FINANCING_LEASING' }), {})
  })

  it('requires a pilot product name for the product type', () => {
    const form = valid()
    form.ratiosProduct = ''
    assert.ok(validateRatiosForm(form).ratiosProduct)
    form.ratiosProduct = 'Salary Loan'
    assert.ok(validateRatiosForm(form, { productType: 'ASSET_FINANCING_LEASING' }).ratiosProduct)
  })

  it('rejects negatives, text, non-integers and too many digits', () => {
    const form = valid()
    form.expenses.food = '-1'
    form.income.salary = 'abc'
    form.residenceMonths = '2.5'
    form.assets.land = '1234567890123456'
    form.householdComposition = [{ ageBand: 'AGE_30_59', sex: '' }]
    const errors = validateRatiosForm(form, { productType: 'ASSET_FINANCING_LEASING' })
    assert.ok(errors['expenses.food'])
    assert.ok(errors['income.salary'])
    assert.ok(errors.residenceMonths)
    assert.ok(errors['assets.land'])
    assert.ok(errors['householdComposition.0.sex'])
  })

  it('limits guarantors to two and validates their finances', () => {
    const form = valid()
    form.guarantors = [newGuarantorForm(), newGuarantorForm(), newGuarantorForm()]
    form.guarantors[1].finances.salary = 'x'
    const errors = validateRatiosForm(form, { productType: 'ASSET_FINANCING_LEASING' })
    assert.ok(errors.guarantors)
    assert.ok(errors['guarantors.1.finances.salary'])
  })

  it('accepts asset finance product regardless of casing', () => {
    const form = valid()
    form.ratiosProduct = 'Asset finance'
    assert.deepEqual(validateRatiosForm(form, { productType: 'ASSET_FINANCING_LEASING' }), {})
  })

  it('warns about unconsented spouse income', () => {
    const form = valid()
    form.income.spouseIncome = '100000'
    form.income.spouseIncomeVerifiedWithConsent = 'false'
    assert.equal(ratiosFormWarnings(form).length, 1)
  })
})

describe('diff and staleness', () => {
  it('lists changed paths with readable labels', () => {
    const changed = { ...savedInputs, expenses: { food: 200000 } }
    const paths = diffInputPaths(changed, savedInputs)
    assert.deepEqual(paths, ['expenses.food'])
    assert.equal(labelForPath('expenses.food'), 'Food')
    assert.equal(labelForPath('guarantors.0.finances.salary'), 'Guarantor 1 · Salary')
  })

  it('treats missing keys and null as equal', () => {
    assert.deepEqual(diffInputPaths({ a: null }, {}), [])
  })

  it('flags a result evaluated before the latest save', () => {
    const view = { enteredAt: '2026-10-26T10:00:00Z' }
    assert.equal(isResultStale(view, { evaluatedAt: '2026-10-26T09:00:00Z' }), true)
    assert.equal(isResultStale(view, { evaluatedAt: '2026-10-26T11:00:00Z' }), false)
    assert.equal(isResultStale(view, null), false)
  })
})

describe('error mapping', () => {
  const cases = [
    ['RATIOS_DISABLED', 409, 'disabled', true],
    ['RATIOS_RULES_NOT_APPROVED', 409, 'rulesNotApproved', true],
    ['RATIOS_LOAN_NOT_APPRAISABLE', 409, 'notAppraisable', true],
    ['RATIOS_PRODUCT_NOT_IN_PILOT', 409, 'productNotInPilot', true],
    ['RATIOS_INPUTS_CHANGED', 409, 'conflict', false],
    ['RATIOS_INPUTS_MISSING', 409, 'inputsMissing', false],
    ['RATIOS_INVALID_INPUT', 400, 'invalid', false],
    ['VALIDATION_FAILED', 400, 'invalid', false],
  ]
  for (const [code, status, kind, readOnly] of cases) {
    it(`${code} -> ${kind}`, () => {
      const described = describeRatiosError(apiError(status, code))
      assert.equal(described.kind, kind)
      assert.equal(described.readOnly, readOnly)
      assert.ok(described.message)
    })
  }

  it('403 and 404', () => {
    assert.equal(describeRatiosError(apiError(403, null)).kind, 'forbidden')
    assert.equal(describeRatiosError(apiError(404, null)).kind, 'notFound')
  })

  it('5xx and network errors show no fallback score', () => {
    assert.equal(describeRatiosError(apiError(503, null)).kind, 'unavailable')
    assert.equal(describeRatiosError(new Error('offline')).kind, 'unavailable')
  })

  it('extracts field messages from a validation body', () => {
    const error = apiError(400, 'VALIDATION_FAILED', { 'expenses.food': 'must not be negative' })
    assert.deepEqual(describeRatiosError(error).fieldErrors, ['expenses.food: must not be negative'])
  })
})

describe('saveThenEvaluate', () => {
  it('uses latestResult from PUT and skips POST evaluate (D10)', async () => {
    const calls = []
    const outcome = await saveThenEvaluate({
      save: async (body) => {
        calls.push(['save', body])
        return { version: 2, latestResult: { id: 'from-put' } }
      },
      evaluate: async () => {
        calls.push(['evaluate'])
        return { id: 'from-post' }
      },
      version: 1,
      inputs: { a: 1 },
      evaluateAfter: true,
    })
    assert.deepEqual(calls, [['save', { version: 1, inputs: { a: 1 } }]])
    assert.deepEqual(outcome.evaluated, { id: 'from-put' })
  })

  it('falls back to POST evaluate when PUT has no latestResult', async () => {
    const calls = []
    const outcome = await saveThenEvaluate({
      save: async (body) => {
        calls.push(['save', body])
        return { version: 2 }
      },
      evaluate: async () => {
        calls.push(['evaluate'])
        return { id: 'r1' }
      },
      version: 1,
      inputs: { a: 1 },
      evaluateAfter: true,
    })
    assert.deepEqual(calls, [['save', { version: 1, inputs: { a: 1 } }], ['evaluate']])
    assert.deepEqual(outcome.evaluated, { id: 'r1' })
  })

  it('sends version null on the first save', async () => {
    let body
    await saveThenEvaluate({ save: async (b) => (body = b), evaluate: async () => null, inputs: {} })
    assert.equal(body.version, null)
  })

  it('never evaluates when the save fails', async () => {
    let evaluated = false
    await assert.rejects(
      saveThenEvaluate({
        save: async () => {
          throw apiError(409, 'RATIOS_INPUTS_CHANGED')
        },
        evaluate: async () => {
          evaluated = true
        },
        version: 1,
        inputs: {},
        evaluateAfter: true,
      }),
    )
    assert.equal(evaluated, false)
  })

  it('returns an evaluate failure without losing the saved view', async () => {
    const outcome = await saveThenEvaluate({
      save: async () => ({ version: 3 }),
      evaluate: async () => {
        throw apiError(409, 'RATIOS_RULES_NOT_APPROVED')
      },
      version: 2,
      inputs: {},
      evaluateAfter: true,
    })
    assert.deepEqual(outcome.saved, { version: 3 })
    assert.equal(outcome.evaluateError.code, 'RATIOS_RULES_NOT_APPROVED')
  })
})

describe('household composition', () => {
  it('round-trips householdComposition members', () => {
    const form = formFromInputs(savedInputs)
    assert.equal(form.householdComposition.length, 2)
    assert.equal(form.householdComposition[0].ageBand, 'AGE_30_59')
    const inputs = inputsFromForm(form, savedInputs)
    assert.deepEqual(inputs.householdComposition, savedInputs.householdComposition)
    assert.equal(inputs.householdMembers, 2)
  })

  it('normalizes legacy display age bands and skips empty rows', () => {
    const form = formFromInputs(null)
    form.ratiosProduct = 'Asset Finance'
    form.householdComposition = [
      { ageBand: '30-59', sex: 'FEMALE' },
      { ageBand: '', sex: '' },
      { ageBand: '60+', sex: 'MALE' },
    ]
    const inputs = inputsFromForm(form, null)
    assert.deepEqual(inputs.householdComposition, [
      { ageBand: 'AGE_30_59', sex: 'FEMALE' },
      { ageBand: 'AGE_60_PLUS', sex: 'MALE' },
    ])
    assert.equal(inputs.householdMembers, 2)
  })

  it('keeps legacy householdMembers when composition is empty', () => {
    const legacy = { ...savedInputs, householdMembers: 4 }
    delete legacy.householdComposition
    const inputs = inputsFromForm(formFromInputs(legacy), legacy)
    assert.equal(inputs.householdMembers, 4)
    assert.equal(inputs.householdComposition, null)
  })
})

describe('display formatting', () => {
  it('formats server values without recomputing them', () => {
    assert.equal(formatFraction(0.584), '58.4%')
    assert.equal(formatFraction(0.6), '60%')
    assert.equal(formatFraction(null), '—')
    assert.equal(formatCoverage(0.9339), '0.93x')
    assert.equal(formatWholeRwf(402500.0), 'RWF 402,500')
    assert.equal(formatFigure('guarantorCoverage', 1.5), '1.50x')
    assert.equal(formatFigure('installmentToNetIncome', 0.25), '25%')
    assert.equal(formatFigure('businessSectionApplies', false), 'No')
  })

  it('has no score to show when totalScore is null', () => {
    assert.equal(formatFraction(undefined), '—')
  })

  it('uses the exact advisory wording', () => {
    assert.equal(ADVISORY_LINE, 'Advisory only: authorised Kredix staff make the final decision.')
  })

  it('turns missing 5 C inputs into the unanswered questions', () => {
    assert.equal(
      questionForInput('residenceMonths'),
      'How many months has the applicant lived at the current address?',
    )
    assert.equal(
      questionForInput('Months at current address'),
      'How many months has the applicant lived at the current address?',
    )
    const groups = collectUnansweredQuestions({
      character: {
        name: 'C1 Character',
        status: 'INCOMPLETE',
        missingInputs: ['statementActivity', 'bureauStatus'],
        items: [{ input: 'Employment status', value: null, points: null, deny: false }],
      },
      capital: { name: 'C2 Capital', status: 'SCORED', missingInputs: [], items: [] },
    })
    assert.equal(groups.length, 1)
    assert.equal(groups[0].key, 'character')
    assert.deepEqual(
      groups[0].questions.map((item) => item.question),
      [
        'What does 6-month statement activity show?',
        'What is the current CRB / bureau status?',
        'What is the applicant’s employment status?',
      ],
    )
  })

  it('maps aggregate unanswered labels to editable jump targets', () => {
    assert.equal(resolveAppraisalJumpPath('Total assets (balance sheet)'), 'section.capital')
    assert.equal(resolveAppraisalJumpPath('totalAssets'), 'section.capital')
    assert.equal(
      resolveAppraisalJumpPath('Household members (age band and sex of each)'),
      'householdComposition',
    )
    assert.equal(resolveAppraisalJumpPath('Stability of main income'), 'incomeStability')
    assert.equal(
      isAppraisalSectionIncomplete('capital', new Set(['section.capital'])),
      true,
    )
    assert.equal(
      isAppraisalSectionIncomplete('conditions', new Set(['incomeStability'])),
      true,
    )
    assert.equal(
      isAppraisalSectionIncomplete('character', new Set(['incomeStability'])),
      false,
    )
  })

  it('lists missing answers on a DENY card, not only on INCOMPLETE ones', () => {
    const groups = collectUnansweredQuestions({
      capacity: {
        name: 'C3 Capacity to pay',
        status: 'DENY',
        score: null,
        items: [{ input: 'R4 installment / net income', value: '99.1%', points: null, deny: true }],
        missingInputs: ['Household members (age band and sex of each)'],
      },
    })
    assert.equal(groups.length, 1)
    assert.equal(groups[0].key, 'capacity')
    assert.equal(groups[0].status, 'DENY')
    assert.equal(groups[0].questions.length, 1)
    assert.equal(
      resolveAppraisalJumpPath(groups[0].questions[0].input),
      'householdComposition',
    )
    assert.equal(
      isAppraisalSectionIncomplete('capacity', new Set(['householdComposition'])),
      true,
    )
  })
})

describe('household help text', () => {
  it('uses the agreed wording (CLAR-043, kept in one place)', () => {
    assert.equal(
      HOUSEHOLD_HELP_TEXT,
      'Add the applicant and everyone whose living costs this income pays for. Do not add people who live here but pay their own way.',
    )
  })

  it('lists who to count and who not to count', () => {
    assert.equal(HOUSEHOLD_COUNT_GUIDE.count.length, 4)
    assert.equal(HOUSEHOLD_COUNT_GUIDE.doNotCount.length, 2)
    assert.ok(HOUSEHOLD_COUNT_GUIDE.count.includes('The applicant'))
    assert.ok(HOUSEHOLD_COUNT_GUIDE.doNotCount.includes('A lodger or tenant'))
  })
})
