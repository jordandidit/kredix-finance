import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { isUncertainMutationError, messageFromError, userMessageFromError } from '../../api/errors'
import { useAuth } from '../../auth/AuthContext'
import { canRecordRepayment, canViewLoanFinancials } from '../../auth/roles'
import { REPAYABLE_STATUSES } from '../../constants/lending'
import {
  getAdminFinancialLoan,
  getAdminLoanSchedule,
  getAdminRepaymentHistory,
  recordLoanRepayment,
} from '../../services/adminLendingService'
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

export default function StaffFinancialLoan() {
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
      getAdminFinancialLoan(loanId),
      getAdminLoanSchedule(loanId),
      getAdminRepaymentHistory(loanId),
    ])
    if (loanResult.status === 'rejected') throw loanResult.reason
    setLoan(loanResult.value)
    if (scheduleResult.status === 'fulfilled') {
      setSchedule(asList(scheduleResult.value))
    }
    if (historyResult.status === 'fulfilled') {
      setHistory(asList(historyResult.value))
    }
  }

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    load()
      .catch((err) => {
        if (!cancelled) setError(messageFromError(err, 'Could not load this loan’s financials.'))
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
          /* reconcile best-effort */
        }
      } else {
        setError(userMessageFromError(err))
      }
      return false
    } finally {
      setBusy('')
    }
  }

  if (!canViewLoanFinancials(user)) return <Navigate to="/staff/dashboard" replace />
  if (loading) return <LoadingScreen label="Loading loan financials" />
  if (!loan) return <Alert>{error || 'Financial summary not found.'}</Alert>

  const currency = loan.currency || 'RWF'

  return (
    <div>
      <PageHeader
        eyebrow={loan.reference || loanId}
        title="Payments on this loan"
        description="Schedule, amounts still due, and payments already received at the bank."
        actions={<StatusBadge value={loan.status} />}
      />
      <p className="mb-4 text-[13.5px]">
        <Link to="/staff/financials" className="font-semibold text-[#0F6B4F]">
          ← All financials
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
            { label: 'Outstanding', value: formatMoney(loan.outstandingBalance ?? loan.outstandingTotal, currency) },
            { label: 'Overdue', value: formatMoney(loan.overdueAmount, currency) },
            { label: 'Days past due', value: loan.daysPastDue ?? '—' },
            { label: 'Next payment', value: formatMoney(loan.nextPaymentAmount, currency) },
            { label: 'Principal', value: formatMoney(loan.principal, currency) },
            { label: 'Total payable', value: formatMoney(loan.totalPayable, currency) },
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
          run('repay', () => recordLoanRepayment(loanId, payload), 'Repayment recorded.')
        }
      />
    </div>
  )
}
