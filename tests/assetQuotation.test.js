import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { DOCUMENT_TYPE_LABELS, FILE_TO_DOCUMENT_TYPE } from '../src/constants/lending.js'
import {
  needsAssetQuotationDocument,
  requiredDocumentKeys,
} from '../src/services/applicationMapper.js'
import { documentHint, documentLabel } from '../src/utils/documentLabels.js'
import { lendingBlockerLabel } from '../src/utils/lendingBlockers.js'

describe('ASSET_QUOTATION document type', () => {
  it('is present in API enum labels and file mapping', () => {
    assert.equal(DOCUMENT_TYPE_LABELS.ASSET_QUOTATION, 'Asset quotation')
    assert.equal(FILE_TO_DOCUMENT_TYPE.assetQuotation, 'ASSET_QUOTATION')
    assert.equal(documentLabel('ASSET_QUOTATION'), 'Asset quotation')
    assert.match(documentHint('ASSET_QUOTATION'), /supplier quotation/i)
  })

  it('is required in apply for asset finance products only', () => {
    assert.equal(
      needsAssetQuotationDocument({ financing: { productType: 'assetFinance' } }),
      true,
    )
    assert.equal(
      needsAssetQuotationDocument({ financing: { productType: 'financeLease' } }),
      true,
    )
    assert.equal(
      needsAssetQuotationDocument({ financing: { productType: 'moneyLending' } }),
      false,
    )
    assert.ok(
      requiredDocumentKeys({ financing: { productType: 'assetFinance' } }).includes(
        'assetQuotation',
      ),
    )
    assert.ok(
      !requiredDocumentKeys({ financing: { productType: 'salaryLoan' } }).includes(
        'assetQuotation',
      ),
    )
  })

  it('maps underwriting blockers to staff copy', () => {
    assert.equal(
      lendingBlockerLabel('LEASING_ASSET_QUOTATION_REQUIRED'),
      'Asset quotation must be uploaded and verified.',
    )
    assert.equal(
      lendingBlockerLabel({ code: 'LEASING_ASSET_QUOTATION' }),
      'Asset quotation must be uploaded and verified.',
    )
  })
})
