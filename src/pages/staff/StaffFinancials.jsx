import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { messageFromError } from '../../api/errors'
import { pageContent } from '../../api/query'
import { useAuth } from '../../auth/AuthContext'
import { canViewLoanFinancials } from '../../auth/roles'
import { getUpcomingRepayments, listAdminFinancialLoans } from '../../services/adminLendingService'
import { borrowerLabel } from '../../utils/borrower'
import { hydrateBorrowerNames } from '../../utils/hydrateBorrowerNames'
import { formatDate, formatMoney } from '../../utils/money'
import {
  Alert,
  Card,
  EmptyState,
  LoadingScreen,
  PageHeader,
  StatusBadge,
} from '../../components/portal/ui'

function asList(value) {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.content)) return value.content
  if (Array.isArray(value?.loans)) return value.loans
  return pageContent(value)
}

export default function StaffFinancials() {
  const { user } = useAuth()
  const [rows, setRows] = useState([])
  const [upcoming, setUpcoming] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError('')
      try {
        const [listResult, upcomingResult] = await Promise.allSettled([
          listAdminFinancialLoans({ page: 0, limit: 50 }),
          getUpcomingRepayments(14),
        ])
        if (cancelled) return
        if (listResult.status === 'fulfilled') {
          const content = asList(listResult.value)
          setRows(content)
          const hydrated = await hydrateBorrowerNames(content)
          if (!cancelled) setRows(hydrated)
        } else setError(messageFromError(listResult.reason, 'Could not load loan financials.'))
        if (upcomingResult.status === 'fulfilled') {
          setUpcoming(Array.isArray(upcomingResult.value) ? upcomingResult.value : asList(upcomingResult.value))
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [])

  if (!canViewLoanFinancials(user)) return <Navigate to="/staff/dashboard" replace />
  if (loading) return <LoadingScreen label="Loading financials" />

  return (
    <div>
      <PageHeader
        eyebrow="Collections"
        title="Payments"
        description="See who owes what, and record a payment after the bank has already received it."
      />
      {error ? (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <h2 className="text-[16px] font-semibold">Loan summaries</h2>
          {rows.length === 0 ? (
            <div className="mt-4">
              <EmptyState title="No financial records" body="Loans with balances will appear here." />
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-[#E4E9E6]">
              {rows.map((loan) => {
                const id = loan.loanId || loan.id
                return (
                  <li key={id}>
                    <Link
                      to={`/staff/financials/${id}`}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 hover:bg-[#F7F9F8]"
                    >
                      <div>
                        <p className="font-semibold text-[#073D2D]">{loan.reference || id}</p>
                        <p className="text-[13px] text-[#68736C]">
                          {borrowerLabel(loan)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-medium tabular-nums">
                          {formatMoney(loan.outstandingBalance ?? loan.outstandingTotal, loan.currency || 'RWF')}
                        </p>
                        <StatusBadge value={loan.status} />
                      </div>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>

        <Card>
          <h2 className="text-[16px] font-semibold">Upcoming installments</h2>
          <p className="mt-1 text-[13px] text-[#68736C]">Unpaid installments due in the next 14 days.</p>
          {upcoming.length === 0 ? (
            <p className="mt-4 text-[14.5px] text-[#68736C]">None in this window.</p>
          ) : (
            <ul className="mt-3 divide-y divide-[#E4E9E6]">
              {upcoming.map((row, index) => {
                const id = row.loanId || row.id
                return (
                  <li key={row.installmentId || `${id}-${index}`} className="py-3">
                    <Link to={id ? `/staff/financials/${id}` : '/staff/financials'} className="block">
                      <div className="flex justify-between gap-3">
                        <p className="font-semibold text-[#073D2D]">{row.reference || id || 'Loan'}</p>
                        <p className="tabular-nums font-medium">
                          {formatMoney(row.amountDue ?? row.installmentAmount, row.currency || 'RWF')}
                        </p>
                      </div>
                      <p className="mt-1 text-[13px] text-[#68736C]">Due {formatDate(row.dueDate)}</p>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}
