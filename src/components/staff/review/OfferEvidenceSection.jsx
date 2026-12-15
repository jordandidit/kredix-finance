import { humanizeIdentifier } from '../../../api/errors'
import { REPAYMENT_FREQUENCY_LABELS } from '../../../constants/lending'
import { formatDateTime, formatMoney } from '../../../utils/money'
import { keyFactsView } from '../../../utils/offerFacts'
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
  const kfs = keyFactsView(keyFacts)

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
                  value: kfs.acknowledgedAt
                    ? 'Acknowledged'
                    : kfs.presentedAt
                      ? 'Shown to borrower, not acknowledged'
                      : humanizeIdentifier(keyFacts.status || keyFacts.acknowledgmentStatus || keyFacts.kfsStatus) ||
                        'Not acknowledged',
                },
                { label: 'Shown to borrower', value: valueOrMissing(kfs.presentedAt, formatDateTime) },
                { label: 'Acknowledged at', value: valueOrMissing(kfs.acknowledgedAt, formatDateTime) },
                { label: 'Acknowledged by', value: valueOrMissing(kfs.acknowledgedBy) },
                { label: 'Version', value: valueOrMissing(kfs.version) },
                { label: 'Principal', value: asCurrency(kfs.principal, currency) },
                { label: 'Interest', value: valueOrMissing(kfs.interest) },
                { label: 'Tenure', value: valueOrMissing(kfs.tenureMonths, (v) => `${v} months`) },
                {
                  label: 'Repayment frequency',
                  value: valueOrMissing(kfs.repaymentFrequency, (v) => REPAYMENT_FREQUENCY_LABELS[v] || humanizeIdentifier(v)),
                },
                { label: 'Instalment', value: asCurrency(kfs.instalment, currency) },
                {
                  label: 'Fees',
                  value: valueOrMissing(kfs.fees, (v) => (typeof v === 'number' ? formatMoney(v, currency) : String(v))),
                },
                {
                  label: 'Total cost of credit',
                  value: valueOrMissing(kfs.totalCostOfCredit, (v) =>
                    typeof v === 'number' ? formatMoney(v, currency) : String(v),
                  ),
                },
                { label: 'Total to repay', value: asCurrency(kfs.totalPayable, currency) },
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
