import { Alert, Card } from '../../portal/ui'

function Row({ label, status, detail }) {
  const icon =
    status === 'pass' ? '✓' : status === 'fail' ? '✕' : status === 'na' ? '–' : '·'
  const tone =
    status === 'pass'
      ? 'text-[#0F6B4F]'
      : status === 'fail'
        ? 'text-[#B42318]'
        : 'text-[#68736C]'

  return (
    <li className="flex items-start gap-3 border-b border-[#E4E9E6] py-2.5 last:border-0">
      <span className={`mt-0.5 w-4 shrink-0 text-center font-semibold ${tone}`} aria-hidden>
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className={`text-[13.5px] font-medium ${tone}`}>{label}</p>
        {detail ? <p className="mt-0.5 text-[12.5px] text-[#68736C]">{detail}</p> : null}
      </div>
    </li>
  )
}

/**
 * Pre-disbursement checklist derived from agreement, KFS, schedule, and documentSummary.
 * No client-invented compliance storage.
 */
export function buildPreDisbursementChecklist({
  loan,
  agreement,
  keyFacts,
  schedule,
  formComplete = false,
  currentUserId = null,
}) {
  const summary = loan?.documentSummary || {}
  const missing = Array.isArray(summary.missing) ? summary.missing : []
  const docsComplete =
    summary.complete === true || (summary.complete !== false && missing.length === 0)

  const pastOffer = ['OFFERED', 'READY_TO_DISBURSE', 'DISBURSED', 'ACTIVE', 'OVERDUE', 'PAID'].includes(
    loan?.status,
  )
  const approvalPass = loan?.finalDecision === 'APPROVED' || pastOffer

  const kfsAck =
    keyFacts?.acknowledgedAt ||
    keyFacts?.acknowledgementAt ||
    keyFacts?.acknowledged === true

  const agreementAccepted =
    agreement?.status === 'ACCEPTED' ||
    agreement?.status === 'AUTHORIZED' ||
    Boolean(agreement?.borrowerAcceptedAt)

  const scheduleReady = Array.isArray(schedule) && schedule.length > 0

  const approvedBy =
    loan?.approvedBy ||
    loan?.finalDecisionReview?.reviewedBy ||
    loan?.finalDecisionReview?.createdBy ||
    loan?.finalApprovedBy ||
    null
  const sameActor =
    Boolean(currentUserId) &&
    Boolean(approvedBy) &&
    String(currentUserId) === String(approvedBy)

  const items = [
    {
      id: 'approval',
      label: 'Final approval recorded',
      status: approvalPass ? 'pass' : 'fail',
      detail: loan?.finalDecision
        ? `finalDecision: ${loan.finalDecision}`
        : pastOffer
          ? `Loan status: ${loan.status}`
          : 'No approval evidence on loan',
      mandatory: true,
    },
    {
      id: 'kfs',
      label: 'Key facts acknowledged',
      status: !keyFacts ? 'fail' : kfsAck ? 'pass' : 'fail',
      detail: !keyFacts
        ? 'Key facts not loaded'
        : kfsAck
          ? `Acknowledged ${keyFacts.acknowledgedAt || keyFacts.acknowledgementAt || ''}`.trim()
          : 'acknowledgedAt not set on key facts',
      mandatory: true,
    },
    {
      id: 'agreement',
      label: 'Loan agreement accepted',
      status: !agreement ? 'fail' : agreementAccepted ? 'pass' : 'fail',
      detail: !agreement
        ? 'Agreement not loaded'
        : `${agreement.status || '—'}${agreement.borrowerAcceptedAt ? ` · ${agreement.borrowerAcceptedAt}` : ''}`,
      mandatory: true,
    },
    {
      id: 'schedule',
      label: 'Repayment schedule available',
      status: scheduleReady ? 'pass' : 'fail',
      detail: scheduleReady ? `${schedule.length} installments` : 'No schedule rows returned',
      mandatory: true,
    },
    {
      id: 'documents',
      label: 'Required documents complete',
      status: docsComplete ? 'pass' : 'fail',
      detail: docsComplete
        ? 'documentSummary complete'
        : missing.length
          ? `Missing: ${missing.join(', ')}`
          : 'documentSummary incomplete',
      mandatory: true,
    },
    {
      id: 'destination',
      label: 'Disbursement evidence fields',
      status: formComplete ? 'pass' : 'fail',
      detail: formComplete
        ? 'Bank name, reference, and paid-at provided'
        : 'Complete bank name, transaction reference, and paid-at before confirming',
      mandatory: true,
    },
    {
      id: 'makerChecker',
      label: 'Separation of duties',
      status: !approvedBy ? 'pass' : sameActor ? 'fail' : 'pass',
      detail: !approvedBy
        ? 'A different authorised officer must confirm disbursement'
        : sameActor
          ? 'You approved this loan and cannot record disbursement'
          : 'Approver differs from the officer recording disbursement',
      mandatory: Boolean(approvedBy),
    },
  ]

  const blocking = items.filter((item) => item.mandatory && item.status === 'fail')
  const ready = blocking.length === 0

  return { items, blocking, ready, sameActor, approvedBy }
}

export default function PreDisbursementChecklist({
  loan,
  agreement,
  keyFacts,
  schedule,
  formComplete,
  currentUserId,
}) {
  const checklist = buildPreDisbursementChecklist({
    loan,
    agreement,
    keyFacts,
    schedule,
    formComplete,
    currentUserId,
  })

  return (
    <Card>
      <h2 className="text-[16px] font-semibold">Pre-disbursement readiness</h2>
      <p className="mt-1 text-[13px] text-[#68736C]">
        Confirms agreement, key facts, schedule, and documents before payout is recorded.
      </p>
      <ul className="mt-3">{checklist.items.map((item) => (
        <Row key={item.id} label={item.label} status={item.status} detail={item.detail} />
      ))}</ul>
      {checklist.ready ? (
        <div className="mt-3">
          <Alert tone="success">Ready to record disbursement — a different authorised officer must confirm if required.</Alert>
        </div>
      ) : (
        <div className="mt-3">
          <Alert tone="warning">
            Not ready: {checklist.blocking.map((item) => item.label).join('; ')}.
          </Alert>
        </div>
      )}
    </Card>
  )
}
