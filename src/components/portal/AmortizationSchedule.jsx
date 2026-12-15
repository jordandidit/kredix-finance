import { REPAYMENT_STATUS_LABELS } from '../../constants/lending'
import { buildAmortization } from '../../utils/amortization'
import { formatDate, formatMoney } from '../../utils/money'
import { Card } from './ui'

function SummaryItem({ label, children, emphasis = false }) {
  return (
    <div className="rounded-[12px] bg-[#FAFBFA] px-3 py-2.5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#68736C]">{label}</p>
      <p
        className={`mt-1 tabular-nums ${
          emphasis ? 'text-[18px] font-semibold tracking-[-0.02em] text-[#073D2D]' : 'font-medium'
        }`}
      >
        {children}
      </p>
    </div>
  )
}

/**
 * Loan summary plus installment table with running balances, shared by the
 * staff loan book and the borrower repayments page. Figures are derived from
 * the schedule rows (see utils/amortization).
 */
export default function AmortizationSchedule({
  loan,
  schedule = [],
  title = 'Repayment schedule',
  className = '',
  /** Loan not paid out yet: say the figures are a projection. */
  projected = false,
}) {
  const currency = loan?.currency || 'RWF'
  const { rows, summary } = buildAmortization(schedule)
  const money = (value) => formatMoney(value, currency)
  const rate = loan?.interestRate != null ? `${loan.interestRate}% per month` : '—'

  return (
    <Card className={`overflow-x-auto ${className}`}>
      <h2 className="text-[16px] font-semibold tracking-[-0.02em] text-[#073D2D]">{title}</h2>
      {projected ? (
        <p className="mt-1 text-[12.5px] text-[#68736C]">
          Dates and amounts are projected. They are confirmed when the loan is disbursed.
        </p>
      ) : null}

      {rows.length === 0 ? (
        <p className="mt-3 text-[14.5px] text-[#68736C]">No schedule yet.</p>
      ) : (
        <>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <SummaryItem label="Loan amount" emphasis>
              {money(summary.principal)}
            </SummaryItem>
            <SummaryItem label="Scheduled payment" emphasis>
              {money(summary.scheduledPayment)}
            </SummaryItem>
            <SummaryItem label="Total interest" emphasis>
              {money(summary.totalInterest)}
            </SummaryItem>
            <SummaryItem label="Total repayable" emphasis>
              {money(summary.totalRepayable)}
            </SummaryItem>
            <SummaryItem label="Interest rate">{rate}</SummaryItem>
            <SummaryItem label="Payments made">
              {summary.paidCount} of {summary.scheduledCount}
            </SummaryItem>
            <SummaryItem label="First / final due date">
              {formatDate(summary.firstDueDate)} – {formatDate(summary.finalDueDate)}
            </SummaryItem>
            <SummaryItem label="Total paid">
              {money(summary.totalPaid)}
              {summary.paidAhead > 0 ? (
                <span className="block text-[12px] font-normal text-[#68736C]">
                  {money(summary.paidAhead)} paid ahead of schedule
                </span>
              ) : null}
            </SummaryItem>
          </div>

          <table className="mt-5 w-full min-w-[1080px] text-left text-[13.5px]">
            <thead className="text-[#68736C]">
              <tr>
                <th className="pb-2 font-medium">Due date</th>
                <th className="pb-2 text-right font-medium">Beginning balance</th>
                <th className="pb-2 text-right font-medium">Scheduled payment</th>
                <th className="pb-2 text-right font-medium">Principal</th>
                <th className="pb-2 text-right font-medium">Interest</th>
                <th className="pb-2 text-right font-medium">Ending balance</th>
                <th className="pb-2 text-right font-medium">Cumulative interest</th>
                <th className="pb-2 text-right font-medium">Paid</th>
                <th className="pb-2 text-right font-medium">Still due</th>
                <th className="pb-2 pl-4 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {rows.map((row) => (
                <tr key={row.id || row.sequence} className="border-t border-[#E4E9E6]">
                  <td className="py-3">{formatDate(row.dueDate)}</td>
                  <td className="text-right">{money(row.beginningBalance)}</td>
                  <td className="text-right">{money(row.amountDue)}</td>
                  <td className="text-right">{money(row.principalDue)}</td>
                  <td className="text-right">{money(row.interestDue)}</td>
                  <td className="text-right">{money(row.endingBalance)}</td>
                  <td className="text-right">{money(row.cumulativeInterest)}</td>
                  <td className="text-right">{money(row.amountPaid)}</td>
                  <td className="text-right">{money(row.remainingAmount)}</td>
                  <td className="pl-4">{REPAYMENT_STATUS_LABELS[row.status] || row.status}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="tabular-nums">
              <tr className="border-t-2 border-[#C5CDC8] font-semibold text-[#073D2D]">
                <td className="py-3" colSpan={2}>
                  Total
                </td>
                <td className="text-right">{money(summary.totalRepayable)}</td>
                <td className="text-right">{money(summary.principal)}</td>
                <td className="text-right">{money(summary.totalInterest)}</td>
                <td colSpan={2} />
                <td className="text-right">{money(summary.totalPaid)}</td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </>
      )}
    </Card>
  )
}
