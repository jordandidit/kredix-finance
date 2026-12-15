import { enumLabel } from '../../../utils/displayLabels.js'
import { CRB_STATUS_LABELS } from '../../../constants/lending'
import { formatDateTime, formatMoney } from '../../../utils/money'
import { Alert, AssessmentBadge, Card, DefinitionList } from '../../portal/ui'
import { assessmentNotesForDisplay, labelMap, valueOrMissing } from './display'
import { EMPLOYMENT_STATUS_LABELS } from './labels'
import CrbRecordCard from './CrbRecordCard'

export default function FinancialAssessmentSection({
  loan,
  assessment,
  canRecordCrb = false,
  busy,
  onRecordCrb,
}) {
  const employment = loan.application?.employment || {}
  const financial = loan.application?.financialPosition || {}
  const liabilities = Array.isArray(loan.application?.existingLiabilities)
    ? loan.application.existingLiabilities
    : []
  const currency = loan.currency || 'RWF'
  const outcome = assessment?.outcome || loan.assessmentOutcome
  const notes = assessmentNotesForDisplay(assessment?.reasons)
  const crbStatus = String(assessment?.crbStatus || 'NOT_CHECKED').toUpperCase()
  const crbOpen = crbStatus === 'NOT_CHECKED' || crbStatus === 'PENDING'
  const crbCard = (
    <div id="officer-crb-check" className="scroll-mt-24">
      <CrbRecordCard
        liabilities={liabilities}
        currency={currency}
        assessment={assessment}
        canRecord={canRecordCrb}
        busy={busy}
        onSave={onRecordCrb}
      />
    </div>
  )

  return (
    <div className="space-y-4">
      {crbOpen ? crbCard : null}
      <Card>
        <h2 className="text-[16px] font-semibold">Employment / business</h2>
        <div className="mt-4">
          <DefinitionList
            items={[
              {
                label: 'Status',
                value: labelMap(EMPLOYMENT_STATUS_LABELS, employment.employmentStatus),
              },
              {
                label: 'Employer / business',
                value: valueOrMissing(employment.employerOrBusinessName),
              },
              {
                label: 'Position / activity',
                value: valueOrMissing(employment.positionOrBusinessActivity),
              },
              {
                label: 'Duration (months)',
                value: valueOrMissing(employment.employmentOrBusinessDurationMonths),
              },
              {
                label: 'Average monthly income',
                value: valueOrMissing(employment.averageMonthlyIncome, (v) => formatMoney(v, currency)),
              },
              {
                label: 'Other monthly income',
                value: valueOrMissing(employment.otherMonthlyIncome, (v) => formatMoney(v, currency)),
              },
              {
                label: 'Other income source',
                value: valueOrMissing(employment.otherIncomeSource),
              },
              {
                label: 'Work address',
                value: valueOrMissing(employment.workOrBusinessAddress),
                wide: true,
              },
              {
                label: 'Work phone',
                value: valueOrMissing(employment.workOrBusinessPhone),
              },
            ]}
          />
        </div>
      </Card>

      <Card>
        <h2 className="text-[16px] font-semibold">Declared income & expenses</h2>
        <div className="mt-4">
          <DefinitionList
            items={[
              {
                label: 'Salary / business income',
                value: valueOrMissing(
                  financial.monthlySalaryOrBusinessIncome,
                  (v) => formatMoney(v, currency),
                ),
              },
              {
                label: 'Other monthly income',
                value: valueOrMissing(financial.otherMonthlyIncome, (v) => formatMoney(v, currency)),
              },
              {
                label: 'Rent',
                value: valueOrMissing(financial.monthlyRent, (v) => formatMoney(v, currency)),
              },
              {
                label: 'Utilities',
                value: valueOrMissing(financial.monthlyUtilities, (v) => formatMoney(v, currency)),
              },
              {
                label: 'School fees',
                value: valueOrMissing(financial.monthlySchoolFees, (v) => formatMoney(v, currency)),
              },
              {
                label: 'Food / household',
                value: valueOrMissing(financial.monthlyFoodHousehold, (v) => formatMoney(v, currency)),
              },
              {
                label: 'Transport',
                value: valueOrMissing(financial.monthlyTransport, (v) => formatMoney(v, currency)),
              },
              {
                label: 'Existing loan repayments',
                value: valueOrMissing(
                  financial.monthlyExistingLoanRepayments,
                  (v) => formatMoney(v, currency),
                ),
              },
              {
                label: 'Other expenses',
                value: valueOrMissing(financial.monthlyOtherExpenses, (v) => formatMoney(v, currency)),
              },
            ]}
          />
        </div>
      </Card>

      <Card className="overflow-x-auto">
        <h2 className="text-[16px] font-semibold">Existing liabilities</h2>
        {liabilities.length === 0 ? (
          <p className="mt-3 text-[14.5px] text-[#68736C]">Not provided</p>
        ) : (
          <table className="mt-4 w-full min-w-[640px] text-left text-[13.5px]">
            <thead className="text-[#68736C]">
              <tr>
                <th className="pb-2 font-medium">Lender</th>
                <th className="pb-2 font-medium">Type</th>
                <th className="pb-2 font-medium">Outstanding</th>
                <th className="pb-2 font-medium">Monthly payment</th>
              </tr>
            </thead>
            <tbody>
              {liabilities.map((row, index) => (
                <tr key={row.id || index} className="border-t border-[#E4E9E6]">
                  <td className="py-3">{valueOrMissing(row.lenderName || row.institutionName)}</td>
                  <td>{enumLabel(row.liabilityType || row.type)}</td>
                  <td>
                    {valueOrMissing(row.outstandingBalance ?? row.outstandingAmount, (v) =>
                      formatMoney(v, currency),
                    )}
                  </td>
                  <td>
                    {valueOrMissing(row.monthlyPayment ?? row.monthlyRepayment, (v) =>
                      formatMoney(v, currency),
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Card>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold">File assessment</h2>
            <p className="mt-1 text-[13px] text-[#68736C]">
              Supports the review — it is not the final credit decision.
            </p>
          </div>
          <AssessmentBadge value={outcome} loan={loan} />
        </div>
        <div className="mt-4">
          <DefinitionList
            items={[
              {
                label: 'Total monthly income',
                value: valueOrMissing(assessment?.totalMonthlyIncome, (v) => formatMoney(v, currency)),
              },
              {
                label: 'Total monthly expenses',
                value: valueOrMissing(assessment?.totalMonthlyExpenses, (v) => formatMoney(v, currency)),
              },
              {
                label: 'Existing obligations',
                value: valueOrMissing(assessment?.existingMonthlyObligations, (v) =>
                  formatMoney(v, currency),
                ),
              },
              {
                label: 'Disposable income',
                value: valueOrMissing(assessment?.disposableIncome, (v) => formatMoney(v, currency)),
              },
              {
                label: 'Expected installment',
                value: valueOrMissing(assessment?.expectedInstallment, (v) => formatMoney(v, currency)),
              },
              {
                label: 'Installment estimated',
                value:
                  assessment?.expectedInstallmentEstimated == null
                    ? 'Not provided'
                    : assessment.expectedInstallmentEstimated
                      ? 'Yes'
                      : 'No',
              },
              {
                label: 'Documents',
                value: `${assessment?.providedDocumentCount ?? 0} / ${assessment?.requiredDocumentCount ?? 0}`,
              },
              {
                label: 'CRB',
                value: labelMap(CRB_STATUS_LABELS, assessment?.crbStatus),
              },
              {
                label: 'Assessed at',
                value: formatDateTime(assessment?.assessedAt),
              },
            ]}
          />
        </div>
        {notes.length ? (
          <ul className="mt-3 list-disc pl-5 text-[13.5px] text-[#3D4A44]">
            {notes.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-[13.5px] text-[#68736C]">No outstanding assessment notes.</p>
        )}
        {outcome === 'MORE_INFORMATION_REQUIRED' &&
        (loan.status === 'PENDING' || loan.status === 'AWAITING_BORROWER_INFORMATION') ? (
          <div className="mt-4">
            <Alert tone="warning">
              More information is required before a final decision.
            </Alert>
          </div>
        ) : null}
      </Card>

      {!crbOpen ? crbCard : null}
    </div>
  )
}
