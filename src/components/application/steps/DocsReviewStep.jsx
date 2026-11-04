import DocumentsStep from './DocumentsStep'
import ReviewDeclarationStep from './ReviewDeclarationStep'

export default function DocsReviewStep({ t, onEdit }) {
  return (
    <div className="space-y-10">
      <DocumentsStep t={t} />
      <ReviewDeclarationStep t={t} onEdit={onEdit} />
    </div>
  )
}
