import { enumLabel } from '../../../utils/displayLabels.js'
import { affordability } from '../../../utils/affordability.js'
import { CRB_STATUS_LABELS, DOCUMENT_TYPE_LABELS } from '../../../constants/lending'
import { Alert, Card } from '../../portal/ui'
import { hasObjectContent } from './display'

function Row({ label, value, tone = 'neutral' }) {
  const tones = {
    ok: 'text-[#0F6B4F]',
    warn: 'text-[#7A5B00]',
    bad: 'text-[#B42318]',
    neutral: 'text-[#3D4A44]',
    muted: 'text-[#68736C]',
  }
  return (
    <div className="flex items-start justify-between gap-4 border-b border-[#E4E9E6] py-2.5 last:border-0">
      <span className="text-[13.5px] text-[#68736C]">{label}</span>
      <span className={`text-right text-[13.5px] font-medium ${tones[tone]}`}>{value}</span>
    </div>
  )
}

export function buildApplicationReadiness({ loan, assessment, documents }) {
  const summary = loan?.documentSummary || {}
  const required = summary.requiredCount ?? assessment?.requiredDocumentCount
  const provided = summary.providedCount ?? assessment?.providedDocumentCount ?? documents?.length ?? 0
  const docList = Array.isArray(documents) ? documents : []
  const verified = docList.filter((d) => String(d.status || '').toUpperCase() === 'VERIFIED').length
  const unverified = docList.filter((d) => String(d.status || '').toUpperCase() !== 'VERIFIED')
  const missing = Array.isArray(summary.missing) ? summary.missing : []
  const docsUploaded =
    summary.complete === true || (missing.length === 0 && assessment?.documentsComplete === true)
  // Server approval blocker UNVERIFIED_REQUIRED_DOCUMENTS: uploads present but not staff-verified.
  const docsVerifiedForApproval = docsUploaded && unverified.length === 0 && docList.length > 0
  const docsComplete = docsVerifiedForApproval

  const employment = loan?.application?.employment
  const financial = loan?.application?.financialPosition
  const hasFinancial =
    hasObjectContent(employment) ||
    hasObjectContent(financial) ||
    assessment?.totalMonthlyIncome != null ||
    assessment?.disposableIncome != null

  const collateral = Array.isArray(loan?.application?.collateral) ? loan.application.collateral : []
  const guarantors = Array.isArray(loan?.application?.guarantors) ? loan.application.guarantors : []

  const crb = assessment?.crbStatus
  const outcome = assessment?.outcome || loan?.assessmentOutcome

  const documentValue = (() => {
    if (!docsUploaded) {
      return `${provided}/${required ?? '—'} · ${missing.length} missing`
    }
    if (unverified.length) {
      return `${provided}/${required ?? provided} uploaded · ${verified} verified · ${unverified.length} need Verify`
    }
    return `${provided}/${required ?? provided} uploaded · ${verified} verified`
  })()

  const capacity = affordability(assessment)
  const rows = [
    { id: 'affordability', label: 'Affordability', ...capacity, blocking: false },
    {
      id: 'documents',
      label: 'Documents',
      value: documentValue,
      tone: docsComplete ? 'ok' : 'warn',
      blocking: !docsComplete,
    },
    {
      id: 'financial',
      label: 'Financial package',
      value: hasFinancial ? 'Present' : 'Not provided',
      tone: hasFinancial ? 'ok' : 'warn',
      blocking: false,
    },
    {
      id: 'crb',
      label: 'CRB',
      value: crb ? CRB_STATUS_LABELS[crb] || enumLabel(crb) : 'Not checked',
      tone:
        crb === 'FLAGGED'
          ? 'bad'
          : crb === 'CLEAR'
            ? 'ok'
            : crb === 'NOT_CHECKED' || crb === 'PENDING' || !crb
              ? 'warn'
              : 'muted',
      blocking: crb === 'NOT_CHECKED' || crb === 'PENDING' || !crb,
    },
    {
      id: 'collateral',
      label: 'Collateral',
      value:
        collateral.length === 0
          ? 'N/A'
          : assessment?.collateralDocumentsPresent
            ? `Declared (${collateral.length}) · docs present`
            : `Declared (${collateral.length})`,
      tone: collateral.length === 0 ? 'muted' : 'ok',
      blocking: false,
    },
    {
      id: 'guarantor',
      label: 'Guarantor (optional)',
      value:
        guarantors.length === 0
          ? 'Not declared — optional'
          : assessment?.guarantorDocumentsPresent
            ? `Declared (${guarantors.length}) · docs present`
            : `Declared (${guarantors.length})`,
      tone: guarantors.length === 0 ? 'muted' : 'ok',
      blocking: false,
    },
  ]

  const crbOpen = crb === 'FLAGGED' || crb === 'NOT_CHECKED' || crb === 'PENDING' || !crb
  const hasOutstanding =
    !docsComplete ||
    outcome === 'MORE_INFORMATION_REQUIRED' ||
    missing.length > 0 ||
    !hasFinancial ||
    crbOpen

  const unverifiedLabels = unverified.map((doc) => {
    const type = DOCUMENT_TYPE_LABELS[doc.documentType || doc.type] || enumLabel(doc.documentType || doc.type)
    const status = String(doc.status || 'UPLOADED').replaceAll('_', ' ')
    return `${type} (${status.toLowerCase()})`
  })

  return {
    rows,
    capacity,
    hasOutstanding,
    missingLabels: missing.map((type) => DOCUMENT_TYPE_LABELS[type] || enumLabel(type)),
    unverifiedLabels,
    docsUploaded,
    outcome,
  }
}

export default function ApplicationReadinessPanel({ loan, assessment, documents }) {
  const readiness = buildApplicationReadiness({ loan, assessment, documents })

  return (
    <Card>
      <h2 className="text-[16px] font-semibold">Application readiness</h2>
      <p className="mt-1 text-[13px] text-[#68736C]">
        Document, financial, and security checks for this application.
      </p>
      <div className="mt-3">
        {readiness.rows.map((row) => (
          <Row key={row.id} label={row.label} value={row.value} tone={row.tone} />
        ))}
      </div>
      {readiness.capacity.tone === 'bad' && (
        <Alert tone="warning">Disposable income falls short of the expected instalment.</Alert>
      )}
      {readiness.hasOutstanding ? (
        <div className="mt-3 space-y-2">
          <Alert tone="warning">
            Application has outstanding requirements
            {readiness.missingLabels.length
              ? `: missing ${readiness.missingLabels.join(', ')}`
              : readiness.outcome === 'MORE_INFORMATION_REQUIRED'
                ? ' (assessment requests more information)'
                : '.'}
          </Alert>
          {readiness.docsUploaded && readiness.unverifiedLabels?.length ? (
            <Alert tone="warning">
              <p className="font-semibold">Unverified required documents</p>
              <p className="mt-1">
                Package is uploaded, but approval needs each required file marked Verified (loan officer
                Documents tab). Still open: {readiness.unverifiedLabels.join('; ')}.
              </p>
            </Alert>
          ) : null}
        </div>
      ) : readiness.capacity.tone !== 'ok' ? null : (
        <div className="mt-3">
          <Alert tone="success">No outstanding package gaps.</Alert>
        </div>
      )}
    </Card>
  )
}
