import { humanizeIdentifier } from '../../../../api/errors'
import { creditDecisionLabel } from '../creditDecision'
import { formatDateTime, formatMoney } from '../../../../utils/money'
import { Card, DefinitionList } from '../../../portal/ui'
import { approvalRecord, approvedPrincipal, approvedTenure } from '../../../../utils/offerFacts'
import DecisionNextStep from './DecisionNextStep'

export default function CompletedDecisionSummary({
  loan,
  reviews = [],
  governanceDecisions = [],
  nextStepTitle,
  nextStepBody,
  disburseHref = null,
}) {
  if (!loan) return null
  const status = String(loan.status || '').toUpperCase()
  const approval = approvalRecord({ loan, reviews, governanceDecisions })
  const principal = approvedPrincipal(loan)
  const notRecorded = <span className="font-medium text-[#7A5B00]">Not recorded</span>
  const decided = ['OFFERED', 'READY_TO_DISBURSE', 'DISBURSED', 'ACTIVE', 'OVERDUE', 'PAID'].includes(status)

  return (
    <div className="space-y-4">
      <DecisionNextStep
        tone={status === 'OFFERED' ? 'info' : status === 'READY_TO_DISBURSE' ? 'success' : 'neutral'}
        title={nextStepTitle}
        body={nextStepBody}
        secondaryHref={disburseHref}
        secondaryLabel={disburseHref ? 'Open disbursement' : null}
      />
      <Card>
        <h2 className="text-[16px] font-semibold">Decision outcome</h2>
        <div className="mt-4">
          <DefinitionList
            items={[
              { label: 'Credit decision', value: creditDecisionLabel(loan) },
              { label: 'Loan status', value: loan.status },
              {
                label: 'Principal',
                value: principal != null ? formatMoney(principal, loan.currency || 'RWF') : '—',
              },
              {
                label: 'Interest rate',
                value: loan.interestRate != null ? `${loan.interestRate}% / month` : '—',
              },
              {
                label: 'Tenure',
                value: approvedTenure(loan) != null ? `${approvedTenure(loan)} months` : '—',
              },
              {
                label: 'Approved by',
                value: approval.by || (decided ? notRecorded : '—'),
              },
              {
                label: 'Approved at',
                value: approval.at ? formatDateTime(approval.at) : decided ? notRecorded : '—',
              },
              {
                label: 'Decline reason',
                value: loan.declineReason || null,
                wide: true,
              },
              {
                label: 'Decision code',
                value: humanizeIdentifier(loan.creditDecision || loan.decision) || null,
              },
            ]}
          />
        </div>
      </Card>
    </div>
  )
}
