import { Link } from 'react-router-dom'
import { formatDateTime, formatMoney } from '../../../utils/money'
import { Alert, Card } from '../../portal/ui'

function Row({ label, children, tone = 'neutral' }) {
  const color =
    tone === 'warning' ? 'text-[#7A5B00]' : tone === 'danger' ? 'text-[#B42318]' : tone === 'good' ? 'text-[#0F6B4F]' : 'text-[#111814]'
  return (
    <div className="rounded-[12px] border border-[#E4E9E6] bg-white px-3.5 py-3">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#68736C]">{label}</p>
      <div className={`mt-1 text-[14px] font-medium ${color}`}>{children}</div>
    </div>
  )
}

function byLine(by, at) {
  return [by ? `by ${by}` : null, at ? formatDateTime(at) : null].filter(Boolean).join(' · ')
}

/**
 * Decision brief for the MD and credit committee: the facts behind the decision, in one place.
 * `brief` comes from buildDecisionBrief (src/utils/decisionBrief.js).
 */
export default function MdDecisionBrief({ loan, brief, scoringHref = null }) {
  if (!loan || !brief) return null
  const currency = loan.currency || 'RWF'
  const { recommendation, referral, checklist, documents, crb, affordability, score, warnings } = brief

  return (
    <Card className="border-[#0F6B4F]/25 bg-[#F7FBF9]">
      <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#0F6B4F]">Decision brief</p>
      <h2 className="mt-1 text-[17px] font-semibold tracking-[-0.02em] text-[#073D2D]">
        What to check before you act
      </h2>

      {warnings.length ? (
        <div className="mt-3">
          <Alert tone="warning">
            <p className="font-semibold">Points to check</p>
            <ul className="mt-1 list-disc pl-5">
              {warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          </Alert>
        </div>
      ) : null}

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <Row label="Officer recommendation" tone={recommendation.direction === 'DECLINE' ? 'danger' : 'neutral'}>
          <p className="font-semibold">
            {recommendation.direction === 'DECLINE'
              ? 'Decline'
              : recommendation.direction === 'APPROVAL'
                ? 'Approve'
                : 'Not submitted'}
          </p>
          {byLine(recommendation.by, recommendation.at) ? (
            <p className="text-[12.5px] font-normal text-[#68736C]">{byLine(recommendation.by, recommendation.at)}</p>
          ) : null}
          <p className={`mt-1 text-[13.5px] font-normal ${recommendation.rationaleWeak ? 'text-[#7A5B00]' : 'text-[#3D4A44]'}`}>
            {recommendation.rationale ? `“${recommendation.rationale}”` : 'No written reason.'}
          </p>
        </Row>

        <Row label="Committee referral" tone={referral.referred ? 'good' : 'warning'}>
          <p className="font-semibold">{referral.referred ? 'Referred' : 'Not referred yet'}</p>
          {referral.referred && byLine(referral.by, referral.at) ? (
            <p className="text-[12.5px] font-normal text-[#68736C]">{byLine(referral.by, referral.at)}</p>
          ) : null}
          {referral.notes ? <p className="mt-1 text-[13.5px] font-normal text-[#3D4A44]">{referral.notes}</p> : null}
        </Row>

        <Row label="Credit score" tone={score.available ? 'neutral' : 'warning'}>
          {score.available ? (
            <p>{score.summary}</p>
          ) : (
            <p className="font-normal">Score not available to your role yet.</p>
          )}
          {score.available && scoringHref ? (
            <Link to={scoringHref} className="mt-1 inline-block text-[13px] font-semibold text-[#0F6B4F] hover:underline">
              Open credit scoring
            </Link>
          ) : null}
        </Row>

        <Row label="Affordability" tone={affordability.shortfall ? 'danger' : 'neutral'}>
          <p>
            Disposable income{' '}
            {affordability.disposableIncome === null ? 'not assessed' : formatMoney(affordability.disposableIncome, currency)}
            {' · '}Expected instalment{' '}
            {affordability.expectedInstallment === null
              ? 'not estimated'
              : formatMoney(affordability.expectedInstallment, currency)}
          </p>
          {affordability.flags.length ? (
            <ul className="mt-1 list-disc pl-5 text-[13px] font-normal">
              {affordability.flags.map((flag) => (
                <li key={flag}>{flag}</li>
              ))}
            </ul>
          ) : null}
        </Row>

        <Row
          label="Appraisal checklist"
          tone={!checklist.available ? 'neutral' : checklist.complete ? 'good' : 'warning'}
        >
          {checklist.available ? `${checklist.answered} of ${checklist.total} answered` : 'Not loaded'}
        </Row>

        <Row
          label="CRB"
          tone={!crb.status || crb.status === 'NOT_CHECKED' || !crb.reference ? 'warning' : 'neutral'}
        >
          {!crb.status || crb.status === 'NOT_CHECKED'
            ? 'Not recorded'
            : `${crb.status.charAt(0)}${crb.status.slice(1).toLowerCase()} · ${crb.reference ? `ref ${crb.reference}` : 'no bureau reference'}`}
        </Row>

        <Row
          label="Documents"
          tone={documents.duplicateGroups || documents.missing.length || documents.unverified ? 'warning' : 'good'}
        >
          {documents.duplicateGroups ? (
            <>
              <p>Possible duplicate attachments across document types: {documents.duplicateFiles.join(', ')}</p>
              <p className="mt-0.5 text-[12.5px] font-normal text-[#68736C]">
                Filename matches alone cannot establish identical file contents.
              </p>
            </>
          ) : null}
          {documents.missing.length ? <p>{documents.missing.length} required type(s) missing</p> : null}
          {documents.unverified ? <p>{documents.unverified} not verified</p> : null}
          {!documents.duplicateGroups && !documents.missing.length && !documents.unverified ? (
            <p>All required documents verified</p>
          ) : null}
        </Row>
      </div>
    </Card>
  )
}
