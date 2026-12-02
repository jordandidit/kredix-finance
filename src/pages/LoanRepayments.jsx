import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { messageFromError } from '../api/errors'
import { REPAYABLE_STATUSES, REPAYMENT_STATUS_LABELS } from '../constants/lending'
import { getMyLoan, getLoanSchedule, getRepaymentHistory } from '../services/lendingService'
import { formatDate, formatDateTime, formatMoney } from '../utils/money'
import EarlyPayoffCard from '../components/portal/EarlyPayoffCard'
import LoanSubnav from '../components/portal/LoanSubnav'
import {
  Alert,
  Card,
  LoadingScreen,
  PageHeader,
  StatusBadge,
} from '../components/portal/ui'

/**
 * Borrower view-only schedule and history.
 * Payments are recorded by Trust Admin after receipt outside the app.
 */
export default function LoanRepayments() {
  const { loanId } = useParams()
  const [loan, setLoan] = useState(null)
  const [schedule, setSchedule] = useState([])
  const [history, setHistory] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = async () => {
    const [loanResult, scheduleResult, historyResult] = await Promise.allSettled([
      getMyLoan(loanId),
      getLoanSchedule(loanId),
      getRepaymentHistory(loanId),
    ])
    if (loanResult.status === 'fulfilled') setLoan(loanResult.value)
    else throw loanResult.reason
    if (scheduleResult.status === 'fulfilled') {
      setSchedule(Array.isArray(scheduleResult.value) ? scheduleResult.value : [])
    }
    if (historyResult.status === 'fulfilled') {
      setHistory(Array.isArray(historyResult.value) ? historyResult.value : [])
    }
  }

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    load()
      .catch((err) => {
        if (!cancelled) setError(messageFromError(err, 'Could not load repayments.'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [loanId])

  if (loading) return <LoadingScreen label="Loading repayments" />

  const currency = loan?.currency || 'RWF'

  return (
    <div>
      <PageHeader
        eyebrow={loan?.reference || 'Loan'}
        title="Repayment schedule"
        description="Your installment plan and confirmed payments. Pay using the bank details Kredix shared with you."
        actions={loan ? <StatusBadge value={loan.status} /> : null}
      />
      <LoanSubnav />
      {error ? (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      ) : null}

      <Card className="mb-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#68736C]">Outstanding</p>
            <p className="mt-1 text-[22px] font-semibold tracking-[-0.03em] tabular-nums text-[#073D2D]">
              {formatMoney(loan?.outstandingBalance ?? loan?.outstandingTotal, currency)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#68736C]">Next payment</p>
            <p className="mt-1 font-medium tabular-nums">
              {loan?.nextPaymentDate
                ? `${formatDate(loan.nextPaymentDate)} · ${formatMoney(loan.nextPaymentAmount, currency)}`
                : '—'}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#68736C]">Overdue</p>
            <p className="mt-1 font-medium tabular-nums">{formatMoney(loan?.overdueAmount, currency)}</p>
          </div>
        </div>
        <div className="mt-4">
          <Alert tone="info">
            There is no pay button in the app. Transfer through your bank, then Kredix updates this
            schedule once the payment is confirmed.
          </Alert>
        </div>
      </Card>

      {REPAYABLE_STATUSES.includes(loan?.status) ? (
        <EarlyPayoffCard key={loanId} loanId={loanId} currency={currency} />
      ) : null}

      <Card className="mb-4 overflow-x-auto">
        <h2 className="text-[16px] font-semibold tracking-[-0.02em] text-[#073D2D]">Installments</h2>
        <table className="mt-4 w-full min-w-[840px] text-left text-[13.5px]">
          <thead className="text-[#68736C]">
            <tr>
              <th className="pb-2 font-medium">#</th>
              <th className="pb-2 font-medium">Due</th>
              <th className="pb-2 font-medium">Principal</th>
              <th className="pb-2 font-medium">Interest</th>
              <th className="pb-2 font-medium">Total</th>
              <th className="pb-2 font-medium">Paid</th>
              <th className="pb-2 font-medium">Remaining</th>
              <th className="pb-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {schedule.map((row) => (
              <tr key={row.id || row.sequence} className="border-t border-[#E4E9E6]">
                <td className="py-3 tabular-nums">{row.sequence}</td>
                <td className="tabular-nums">{formatDate(row.dueDate)}</td>
                <td className="tabular-nums">{formatMoney(row.principalDue, currency)}</td>
                <td className="tabular-nums">{formatMoney(row.interestDue, currency)}</td>
                <td className="tabular-nums">{formatMoney(row.amountDue, currency)}</td>
                <td className="tabular-nums">{formatMoney(row.amountPaid, currency)}</td>
                <td className="tabular-nums">{formatMoney(row.remainingAmount, currency)}</td>
                <td>{REPAYMENT_STATUS_LABELS[row.status] || row.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {schedule.length === 0 ? (
          <p className="mt-3 text-[14.5px] text-[#68736C]">No schedule yet.</p>
        ) : null}
      </Card>

      <Card>
        <h2 className="text-[16px] font-semibold tracking-[-0.02em] text-[#073D2D]">Payment history</h2>
        {history.length === 0 ? (
          <p className="mt-3 text-[14.5px] text-[#68736C]">No payments recorded yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-[#E4E9E6]">
            {history.map((item) => (
              <li
                key={item.id || `${item.paidAt}-${item.amount}`}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-[14px]"
              >
                <span>{formatDateTime(item.paidAt)}</span>
                <span className="font-medium">{formatMoney(item.amount, currency)}</span>
                <span className="text-[#68736C]">{item.paymentReference || '—'}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
