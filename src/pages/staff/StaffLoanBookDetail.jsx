import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { isUncertainMutationError, messageFromError, userMessageFromError } from '../../api/errors'
import { useAuth } from '../../auth/AuthContext'
import { canRecordRepayment, canViewAllLoans } from '../../auth/roles'
import { REPAYABLE_STATUSES } from '../../constants/lending'
import {
  getAdminLoan,
  getAdminLoanSchedule,
  getAdminRepaymentHistory,
  recordLoanRepayment,
} from '../../services/adminLendingService'
import { customerTitle, loanReference, productLabel, productTypeOf } from '../../utils/displayLabels'
import { formatMoney } from '../../utils/money'
import {
  Alert,
  Card,
  DefinitionList,
  LoadingScreen,
  PageHeader,
  StatusBadge,
} from '../../components/portal/ui'
import StaffRepaymentPanel from '../../components/staff/review/StaffRepaymentPanel'

function asList(value) {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.content)) return value.content
  return []
}

export default function StaffLoanBookDetail() {
  const { loanId } = useParams()
  const { user } = useAuth()
  const [loan, setLoan] = useState(null)
  const [schedule, setSchedule] = useState([])
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState('')

  const load = async () => {
    const [loanResult, scheduleResult, historyResult] = await Promise.allSettled([
      getAdminLoan(loanId),
      getAdminLoanSchedule(loanId),
      getAdminRepaymentHistory(loanId),
    ])
    if (loanResult.status === 'rejected') throw loanResult.reason
    setLoan(loanResult.value)
    if (scheduleResult.status === 'fulfilled') setSchedule(asList(scheduleResult.value))
    if (historyResult.status === 'fulfilled') setHistory(asList(historyResult.value))
  }

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    load()
      .catch((err) => {
        if (!cancelled) setError(messageFromError(err, 'Could not open this loan.'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loanId])

  const run = async (label, action, ok) => {
    setBusy(label)
    setError('')
    setMessage('')
    try {
      await action()
      await load()
      setMessage(ok)
      return true
    } catch (err) {
      if (isUncertainMutationError(err)) {
        setError(userMessageFromError(err))
        try {
          await load()
        } catch {
          /* best-effort */
        }
      } else {
        setError(userMessageFromError(err))
      }
      return false
    } finally {
      setBusy('')
    }
  }

  if (!canViewAllLoans(user)) return <Navigate to="/staff/dashboard" replace />
  if (loading) return <LoadingScreen label="Loading loan and schedule" />
  if (!loan) return <Alert>{error || 'This loan could not be found.'}</Alert>

  const currency = loan.currency || 'RWF'
  const name = customerTitle(loan)

  return (
    <div>
      <PageHeader
        eyebrow={loanReference(loan)}
        title={name && name !== '—' ? name : 'Loan'}
        description={`${productLabel(productTypeOf(loan))} · repayment schedule and payments received`}
        actions={<StatusBadge value={loan.status} />}
      />
      <p className="mb-4 text-[13.5px]">
        <Link to="/staff/loans" className="font-semibold text-[#0F6B4F]">
          ← Back to loan book
        </Link>
        <span className="mx-2 text-[#C5CDC8]">·</span>
        <Link to={`/staff/applications/${loanId}`} className="font-semibold text-[#0F6B4F]">
          Full application file
        </Link>
      </p>
      {error ? (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      ) : null}
      {message ? (
        <div className="mb-4">
          <Alert tone="success">{message}</Alert>
        </div>
      ) : null}

      <Card className="mb-4">
        <DefinitionList
          items={[
            { label: 'Requested principal', value: formatMoney(loan.requestedAmount ?? loan.principal, currency) },
            { label: 'Outstanding', value: formatMoney(loan.outstandingBalance ?? loan.outstandingTotal, currency) },
            { label: 'Overdue', value: formatMoney(loan.overdueAmount, currency) },
            { label: 'Next payment', value: formatMoney(loan.nextPaymentAmount, currency) },
            {
              label: 'Tenure',
              value: loan.tenureMonths != null ? `${loan.tenureMonths} months` : '—',
            },
            {
              label: 'Rate',
              value: loan.interestRate != null ? `${loan.interestRate}% per month` : '—',
            },
          ]}
        />
      </Card>

      <StaffRepaymentPanel
        loan={loan}
        schedule={schedule}
        history={history}
        canRecord={canRecordRepayment(user) && REPAYABLE_STATUSES.includes(loan.status)}
        busy={busy}
        onRecordPayment={(payload) =>
          run('repay', () => recordLoanRepayment(loanId, payload), 'Payment recorded.')
        }
      />
    </div>
  )
}
