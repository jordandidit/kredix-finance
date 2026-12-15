import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { DOCUMENT_TYPE_LABELS, FILE_TO_DOCUMENT_TYPE } from '../src/constants/lending.js'
import { draftUploadKeys, documentHint, documentLabel } from '../src/utils/documentLabels.js'
import { lendingBlockerLabel } from '../src/utils/lendingBlockers.js'

describe('ASSET_QUOTATION document type', () => {
  it('is present in API enum labels and file mapping', () => {
    assert.equal(DOCUMENT_TYPE_LABELS.ASSET_QUOTATION, 'Asset quotation')
    assert.equal(FILE_TO_DOCUMENT_TYPE.assetQuotation, 'ASSET_QUOTATION')
    assert.equal(documentLabel('ASSET_QUOTATION'), 'Asset quotation')
    assert.match(documentHint('ASSET_QUOTATION'), /supplier quotation/i)
  })

  it('follows the draft quotation requirement', () => {
    assert.deepEqual(draftUploadKeys({ requiredDocuments: ['ASSET_QUOTATION'] }), ['assetQuotation'])
    assert.deepEqual(draftUploadKeys({ requiredDocuments: [] }), [])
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
