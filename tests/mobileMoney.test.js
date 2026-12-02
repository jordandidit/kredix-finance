import assert from 'node:assert/strict'
import { after, describe, it } from 'node:test'
import { createServer } from 'vite'

// These files use extensionless imports, so they are loaded through Vite.
const vite = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  appType: 'custom',
  optimizeDeps: { noDiscovery: true },
  logLevel: 'error',
})
after(() => vite.close())
const { createStepSchema } = await vite.ssrLoadModule('/src/schemas/loanApplicationSchema.js')
const { mapApplicationToApplyRequest } = await vite.ssrLoadModule('/src/services/applicationMapper.js')
const { mapDraftToFormValues } = await vite.ssrLoadModule('/src/services/draftMapper.js')
const { DISBURSEMENT_METHODS } = await vite.ssrLoadModule('/src/utils/applicationConfig.js')
const { defaultApplication } = await vite.ssrLoadModule('/src/types/loanApplication.js')

const financing = {
  ...defaultApplication.financing,
  amount: '5000000',
  purpose: 'other',
  otherPurpose: 'Stock',
  productType: 'moneyLending',
  period: '12',
  repaymentMode: 'monthly',
}
const errorPaths = (patch) => {
  const result = createStepSchema('financing', (key) => key).safeParse({ financing: { ...financing, ...patch } })
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'))
}
const loadDraft = (loanRequest) => mapDraftToFormValues({ application: { loanRequest }, loanRequest }).financing

describe('mobile money payout choice', () => {
  it('is offered to borrowers beside bank transfer', () => {
    assert.deepEqual(DISBURSEMENT_METHODS, ['bank', 'mobileMoney'])
  })

  it('needs a valid number and a name, and no bank details', () => {
    assert.deepEqual(
      errorPaths({ disbursementMethod: 'mobileMoney', mobileMoneyNumber: 'abc' }),
      ['financing.mobileMoneyNumber', 'financing.mobileMoneyName'],
    )
    assert.deepEqual(
      errorPaths({ disbursementMethod: 'mobileMoney', mobileMoneyNumber: '+250780000000', mobileMoneyName: 'Ada' }),
      [],
    )
  })

  it('still needs all bank details for a bank transfer', () => {
    assert.deepEqual(errorPaths({ disbursementMethod: 'bank' }), [
      'financing.bankName',
      'financing.accountHolderName',
      'financing.accountNumber',
    ])
  })

  it('sends only the chosen destination', () => {
    const { loanRequest } = mapApplicationToApplyRequest({
      ...defaultApplication,
      financing: {
        ...financing,
        disbursementMethod: 'mobileMoney',
        mobileMoneyNumber: '+250780000000',
        mobileMoneyName: 'Ada',
        bankName: 'Old bank',
        accountNumber: '999999',
      },
    })
    assert.equal(loanRequest.disbursementMethod, 'MOBILE_MONEY')
    assert.equal(loanRequest.disbursementDestination, '+250780000000')
    assert.equal(loanRequest.disbursementBankName, null)
    assert.equal(loanRequest.disbursementAccountHolderName, 'Ada')
  })

  it('loads the saved bank and account name back into the right fields', () => {
    const bank = loadDraft({
      disbursementMethod: 'BANK_TRANSFER',
      disbursementBankName: 'Equity',
      disbursementAccountHolderName: 'Ada',
    })
    assert.deepEqual([bank.bankName, bank.accountHolderName, bank.mobileMoneyName], ['Equity', 'Ada', ''])
    const momo = loadDraft({ disbursementMethod: 'MOBILE_MONEY', disbursementAccountHolderName: 'Ada' })
    assert.deepEqual([momo.accountHolderName, momo.mobileMoneyName], ['', 'Ada'])
  })

  it('never loads a saved account number as a phone number, or the reverse', () => {
    const bank = loadDraft({ disbursementMethod: 'BANK_TRANSFER', disbursementDestination: '12345678' })
    assert.equal(bank.accountNumber, '12345678')
    assert.equal(bank.mobileMoneyNumber, '')
    const momo = loadDraft({ disbursementMethod: 'MOBILE_MONEY', disbursementDestination: '+250780000000' })
    assert.equal(momo.mobileMoneyNumber, '+250780000000')
    assert.equal(momo.accountNumber, '')
  })
})
