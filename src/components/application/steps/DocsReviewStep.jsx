import DocumentsStep from './DocumentsStep'
import ReviewDeclarationStep from './ReviewDeclarationStep'

export default function DocsReviewStep({ t, onEdit, uploadKeys }) {
  return (
    <div className="space-y-10">
      <DocumentsStep uploadKeys={uploadKeys} t={t} />
      <ReviewDeclarationStep uploadKeys={uploadKeys} t={t} onEdit={onEdit} />
    </div>
  )
}
