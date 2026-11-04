import { formatDateTime, formatMoney } from '../../../utils/money'
import { Card, DefinitionList } from '../../portal/ui'
import { valueOrMissing } from './display'

function asCurrency(value, currency) {
  return valueOrMissing(value, (v) => formatMoney(v, currency))
}

/**
 * Staff view of agreement acceptance / KFS acknowledgment evidence (FE-GAP-06/07).
 * Does not invent EXECUTED unless the backend returns that status.
 */
export default function OfferEvidenceSection({ agreement, keyFacts, currency = 'RWF' }) {
  if (!agreement && !keyFacts) return null

  return (
    <div className="space-y-4">
      {keyFacts ? (
        <Card>
          <h2 className="text-[16px] font-semibold">Key Fact Statement</h2>
          <p className="mt-1 text-[13px] text-[#68736C]">
            Final offer terms the borrower was shown. Acknowledgment is separate from accepting the agreement.
          </p>
          <div className="mt-4">
            <DefinitionList
              items={[
                {
                  label: 'Status',
                  value: keyFacts.acknowledgedAt
                    ? 'Acknowledged'
                    : keyFacts.status || keyFacts.acknowledgmentStatus || 'Not acknowledged',
                },
                {
                  label: 'Acknowledged at',
                  value: valueOrMissing(keyFacts.acknowledgedAt, formatDateTime),
                },
                {
                  label: 'Acknowledged by',
                  value: valueOrMissing(
                    keyFacts.acknowledgedBy || keyFacts.acknowledgedByName || keyFacts.acknowledgedByUserId,
                  ),
                },
                {
                  label: 'Version',
                  value: valueOrMissing(keyFacts.version ?? keyFacts.termsReference),
                },
                {
                  label: 'Principal',
                  value: asCurrency(keyFacts.principal ?? keyFacts.approvedAmount ?? keyFacts.amount, currency),
                },
                {
                  label: 'Interest',
                  value: valueOrMissing(
                    keyFacts.interestTypeDisplay ||
                      keyFacts.interestRateDisplay ||
                      keyFacts.interestRate ||
                      keyFacts.interestCalculationMethod,
                  ),
                },
                {
                  label: 'Tenure',
                  value: valueOrMissing(
                    keyFacts.tenureMonths ?? keyFacts.tenure,
                    (v) => `${v} months`,
                  ),
                },
                {
                  label: 'Repayment frequency',
                  value: valueOrMissing(keyFacts.repaymentFrequency),
                },
                {
                  label: 'Costs / fees',
                  value: valueOrMissing(
                    keyFacts.totalCostOfCredit ?? keyFacts.feesSummary ?? keyFacts.costsDisplay,
                    (v) => (typeof v === 'number' ? formatMoney(v, currency) : String(v)),
                  ),
                  wide: true,
                },
              ]}
            />
          </div>
        </Card>
      ) : null}

      {agreement ? (
        <Card>
          <h2 className="text-[16px] font-semibold">Loan agreement</h2>
          <p className="mt-1 text-[13px] text-[#68736C]">
            Record of the borrower accepting the agreement online.
          </p>
          <div className="mt-4">
            <DefinitionList
              items={[
                { label: 'Agreement number', value: valueOrMissing(agreement.agreementNumber) },
                { label: 'Status', value: valueOrMissing(agreement.status) },
                {
                  label: 'Version',
                  value: valueOrMissing(agreement.version ?? agreement.id),
                },
                {
                  label: 'Accepted by',
                  value: valueOrMissing(
                    agreement.acceptedBy ||
                      agreement.borrowerAcceptedBy ||
                      agreement.borrowerName ||
                      agreement.acceptedByUserId,
                  ),
                },
                {
                  label: 'Accepted at',
                  value: valueOrMissing(
                    agreement.borrowerAcceptedAt || agreement.acceptedAt,
                    formatDateTime,
                  ),
                },
                {
                  label: 'Executed at',
                  value: valueOrMissing(agreement.executedAt || agreement.fullyExecutedAt, formatDateTime),
                },
              ]}
            />
          </div>
        </Card>
      ) : null}
    </div>
  )
}
