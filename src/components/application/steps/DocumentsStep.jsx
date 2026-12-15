import FormSection from '../fields/FormSection'
import DocumentUpload from '../fields/DocumentUpload'

export default function DocumentsStep({ t, uploadKeys }) {
  return (
    <FormSection title={t('sections.documents')} description={t('sections.documentsHint')}>
      <div className="grid min-w-0 max-w-full gap-5">
        {uploadKeys.map(key => (
          <DocumentUpload
            key={key}
            name={`documents.files.${key}`}
            label={t(`docs.${key}`)}
            hint={key === 'assetQuotation' ? t('docs.assetQuotationHint') : undefined}
            required
            t={t}
          />
        ))}
      </div>
    </FormSection>
  )
}
