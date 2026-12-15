import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createServer } from 'vite'
import { draftUploadKeys } from '../src/utils/documentLabels.js'
import { collectDocumentUploads } from '../src/services/applicationMapper.js'

test('draft checklist drives validation and multipart document types', async t => {
  const vite = await createServer({
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    logLevel: 'error',
  })
  t.after(() => vite.close())
  const { createStepSchema } = await vite.ssrLoadModule('/src/schemas/loanApplicationSchema.js')
  for (const missingDocuments of [
    ['NATIONAL_ID_OR_PASSPORT', 'PROOF_OF_INCOME', 'BANK_OR_MOBILE_MONEY_STATEMENT',
      'PROOF_OF_RESIDENCE', 'PASSPORT_PHOTO', 'EMPLOYMENT_CONFIRMATION'],
    ['DIRECTOR_ID', 'FINANCIAL_RECORDS', 'BUSINESS_BANK_STATEMENT', 'TIN_CERTIFICATE'],
    ['COLLATERAL_DOCUMENT', 'GUARANTOR_DOCUMENT', 'ASSET_QUOTATION'],
  ]) {
    const keys = draftUploadKeys({ missingDocuments })
    const schema = createStepSchema('documents', key => key, keys)
    const files = {}
    const values = { documents: { files } }
    const errors = schema.safeParse(values).error.issues
    assert.deepEqual(errors.map(issue => issue.path[2]), keys)
    for (const key of keys) files[key] = new File(['test'], key + '.pdf')
    assert.ok(schema.safeParse(values).success)
    assert.deepEqual(collectDocumentUploads(values).map(item => item.documentType), missingDocuments)
  }
})
