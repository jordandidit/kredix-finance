import { borrowerSnapshot, isDisbursed } from '../utils/loanSnapshot'
import { loanStatusLabel } from '../utils/displayLabels'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { messageFromError } from '../api/errors'
import { COLLECTION_ACCOUNTS, REPAYABLE_STATUSES } from '../constants/lending'
import AmortizationSchedule from '../components/portal/AmortizationSchedule'
import { getMyLoan, getLoanSchedule, getRepaymentHistory } from '../services/lendingService'
import { formatDateTime, formatMoney } from '../utils/money'
import EarlyPayoffCard from '../components/portal/EarlyPayoffCard'
import LoanSubnav from '../components/portal/LoanSubnav'
import {
  Alert,
  DefinitionList,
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
  return <LoanView key={loanId} loanId={loanId} />
}

function LoanView({ loanId }) {
  const [copyStatus, setCopyStatus] = useState('')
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
        description="Your installment plan and confirmed payments."
        actions={loan ? <StatusBadge value={loan.status} labels={{ [loan.status]: loanStatusLabel(loan.status, 'borrower') }} /> : null}
      />
      <LoanSubnav />
      {error ? (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      ) : null}

      {loan && <Card className="mb-4">
        <DefinitionList items={borrowerSnapshot(loan)} />
        {!isDisbursed(loan.status) && <p>The repayment schedule starts after payout.</p>}
      </Card>}

      {REPAYABLE_STATUSES.includes(loan?.status) && <Card className="mb-4">
        <h2 className="font-semibold">How to pay</h2>
        {COLLECTION_ACCOUNTS.length ? COLLECTION_ACCOUNTS.map(line => <p key={line}>{line}</p>)
          : <p>Kredix will send payment details when your loan is paid out.</p>}
        {loan.reference && <p>Payment reference <strong>{loan.reference}</strong>{' '}
          <button className="underline" onClick={async () => {
            try {
              await navigator.clipboard.writeText(loan.reference)
              setCopyStatus('Copied')
            } catch {
              setCopyStatus('Select the reference and copy it manually.')
            }
          }}>Copy reference</button> <span role="status">{copyStatus}</span>
        </p>}
      </Card>}

      {REPAYABLE_STATUSES.includes(loan?.status) ? (
        <EarlyPayoffCard key={loanId} loanId={loanId} currency={currency} />
      ) : null}

      {isDisbursed(loan?.status) && <>
      <AmortizationSchedule loan={loan} schedule={schedule} title="Installments" className="mb-4" />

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
      </>}
    </div>
  )
}
