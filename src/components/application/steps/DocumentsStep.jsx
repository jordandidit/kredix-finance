import { useWatch } from 'react-hook-form'
import FormSection from '../fields/FormSection'
import DocumentUpload from '../fields/DocumentUpload'
import { BUSINESS_DOCUMENT_KEYS, PERSONAL_DOCUMENT_KEYS } from '../../../constants/lending'
import {
  needsAssetQuotationDocument,
  needsBusinessDocuments,
} from '../../../services/applicationMapper'

export default function DocumentsStep({ t }) {
  const values = useWatch()
  const hasCollateral = values?.collateral?.hasCollateral
  const includeGuarantor = values?.guarantor?.included
  const showBusiness = needsBusinessDocuments(values)
  const showAssetQuotation = needsAssetQuotationDocument(values)

  return (
    <FormSection title={t('sections.documents')} description={t('sections.documentsHint')}>
      <div className="grid min-w-0 max-w-full gap-5">
        {PERSONAL_DOCUMENT_KEYS.map((doc) => (
          <DocumentUpload
            key={doc.key}
            name={`documents.files.${doc.key}`}
            label={t(`docs.${doc.key}`)}
            required={doc.required}
            t={t}
          />
        ))}
        {showBusiness
          ? BUSINESS_DOCUMENT_KEYS.map((doc) => (
              <DocumentUpload
                key={doc.key}
                name={`documents.files.${doc.key}`}
                label={t(`docs.${doc.key}`)}
                required={doc.required}
                t={t}
              />
            ))
          : null}
        {showAssetQuotation ? (
          <DocumentUpload
            name="documents.files.assetQuotation"
            label={t('docs.assetQuotation')}
            hint={t('docs.assetQuotationHint')}
            required
            t={t}
          />
        ) : null}
        {hasCollateral === 'yes' ? (
          <DocumentUpload
            name="documents.files.collateralDocs"
            label={t('docs.collateralDocs')}
            required
            t={t}
          />
        ) : null}
        {includeGuarantor === 'yes' ? (
          <DocumentUpload
            name="documents.files.guarantorDocs"
            label={t('docs.guarantorDocs')}
            required
            t={t}
          />
        ) : null}
      </div>
    </FormSection>
  )
}
