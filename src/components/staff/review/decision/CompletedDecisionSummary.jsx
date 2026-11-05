import { humanizeIdentifier } from '../../../../api/errors'
import { creditDecisionLabel } from '../creditDecision'
import { formatDateTime, formatMoney } from '../../../../utils/money'
import { Card, DefinitionList } from '../../../portal/ui'
import DecisionNextStep from './DecisionNextStep'

export default function CompletedDecisionSummary({
  loan,
  reviews = [],
  nextStepTitle,
  nextStepBody,
  disburseHref = null,
}) {
  if (!loan) return null
  const status = String(loan.status || '').toUpperCase()
  const approval = reviews.find(
    (item) =>
      String(item.reviewType || item.type || '').toUpperCase().includes('APPROV') ||
      String(item.decision || '').toUpperCase() === 'APPROVED' ||
      String(item.decision || '').toUpperCase() === 'APPROVED_WITH_CONDITIONS',
  )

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
                value:
                  loan.requestedAmount != null || loan.principal
                    ? formatMoney(loan.requestedAmount ?? loan.principal, loan.currency || 'RWF')
                    : '—',
              },
              {
                label: 'Interest rate',
                value: loan.interestRate != null ? `${loan.interestRate}% / month` : '—',
              },
              {
                label: 'Tenure',
                value: loan.tenureMonths != null ? `${loan.tenureMonths} months` : '—',
              },
              {
                label: 'Approved by',
                value: approval?.createdByName || approval?.officerName || approval?.createdBy || '—',
              },
              {
                label: 'Approved at',
                value: approval?.createdAt ? formatDateTime(approval.createdAt) : '—',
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
