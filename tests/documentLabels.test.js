import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  API_DOCUMENT_TYPES,
  documentTypeOptionGroups,
  requiredDocumentTypesFor,
  draftUploadKeys,
} from '../src/utils/documentLabels.js'

describe('documentTypeOptionGroups', () => {
  const groups = documentTypeOptionGroups()
  const values = groups.flatMap((g) => g.options.map((o) => o.value))
  const labels = groups.flatMap((g) => g.options.map((o) => o.label))

  it('offers every API upload type exactly once', () => {
    assert.deepEqual([...values].sort(), [...API_DOCUMENT_TYPES].sort())
    assert.equal(new Set(values).size, values.length)
  })

  it('hides overlapping legacy values and staff-only types', () => {
    for (const hidden of ['NATIONAL_ID_FRONT', 'NATIONAL_ID_BACK', 'PASSPORT', 'BANK_STATEMENT_LAST_6_MONTHS', 'PAYMENT_PROOF']) {
      assert.ok(!values.includes(hidden), hidden)
    }
  })

  it('tells personal and business statements apart', () => {
    assert.ok(labels.some((l) => /^Personal bank or mobile money/.test(l)))
    assert.ok(labels.includes('Business bank statements'))
    assert.equal(new Set(labels).size, labels.length)
  })
})

describe('requiredDocumentTypesFor', () => {
  it('respects an explicitly empty pre-application list', () => {
    assert.deepEqual(requiredDocumentTypesFor({ requiredDocuments: [] }), [])
  })

  it('uses the required list the API sends', () => {
    assert.deepEqual(
      requiredDocumentTypesFor({ requiredDocuments: ['NATIONAL_ID_OR_PASSPORT', 'ASSET_QUOTATION'] }),
      ['NATIONAL_ID_OR_PASSPORT', 'ASSET_QUOTATION'],
    )
  })

  it('keeps the older missing-plus-uploaded behaviour', () => {
    assert.deepEqual(
      requiredDocumentTypesFor({ documentSummary: { missing: ['PROOF_OF_INCOME'] } }, [{ documentType: 'PASSPORT_PHOTO' }]),
      ['PROOF_OF_INCOME', 'PASSPORT_PHOTO'],
    )
  })

  it('adds Asset quotation to the fallback for asset-finance products', () => {
    assert.ok(requiredDocumentTypesFor({ productType: 'ASSET_FINANCE' }).includes('ASSET_QUOTATION'))
    assert.ok(requiredDocumentTypesFor({ productType: 'FINANCE_LEASE' }).includes('ASSET_QUOTATION'))
    assert.ok(!requiredDocumentTypesFor({ productType: 'MONEY_LENDING' }).includes('ASSET_QUOTATION'))
  })
})

describe('draft upload checklist', () => {
  it('uses missing documents even when empty', () => {
    const draft = { requiredDocuments: ['PROOF_OF_INCOME', 'EMPLOYMENT_CONFIRMATION'] }
    assert.deepEqual(draftUploadKeys(draft, [{ documentType: 'PROOF_OF_INCOME' }]), ['employmentConfirmation'])
    assert.deepEqual(draftUploadKeys({ ...draft, missingDocuments: [] }), [])
    assert.deepEqual(draftUploadKeys({ ...draft, missingDocuments: ['PROOF_OF_INCOME'] }), ['proofOfIncome'])
  })

  it('includes business evidence only when requested, without inferring from product', () => {
    const draft = { productType: 'PAWNSHOP', requiredDocuments: ['PASSPORT_PHOTO'] }
    assert.deepEqual(draftUploadKeys(draft), ['passportPhoto'])
    assert.deepEqual(draftUploadKeys({ missingDocuments: [
      'BUSINESS_REGISTRATION', 'TIN_CERTIFICATE', 'FINANCIAL_RECORDS', { type: 'DIRECTOR_ID' }, 'DIRECTOR_ID',
    ] }), ['incorporation', 'tinCertificate', 'financialStatements', 'directorIds'])
  })

  it('distinguishes unavailable checklists from completed drafts', () => {
    assert.equal(draftUploadKeys({}), null)
    assert.equal(draftUploadKeys({ missingDocuments: ['UNKNOWN'] }), null)
    assert.deepEqual(draftUploadKeys({ requiredDocuments: [] }), [])
  })
})
