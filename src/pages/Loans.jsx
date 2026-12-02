import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { messageFromError } from '../api/errors'
import { pageContent } from '../api/query'
import { BORROWER_LOAN_STATUS_LABELS } from '../constants/lending'
import { getCreditScore, getMyLoanLimit, listMyLoans } from '../services/lendingService'
import {
  borrowerNextAction,
  isPostOfferLoan,
  sortLoansByActionPriority,
} from '../utils/borrowerNextAction'
import { loanReference, productLabel, productTypeOf, requestedAmountOf } from '../utils/displayLabels'
import { formatDate, formatMoney } from '../utils/money'
import MyPreApplications from '../components/portal/MyPreApplications'
import {
  Alert,
  Card,
  EmptyState,
  LoadingScreen,
  Money,
  NextActionCard,
  PageHeader,
  PrimaryButton,
  StatusBadge,
} from '../components/portal/ui'

function formatBorrowerScore(score) {
  const value = score?.score ?? score?.creditScore ?? score?.value
  if (value == null || value === '') return '—'
  const n = Number(value)
  if (!Number.isFinite(n)) return String(value)
  if (Number.isInteger(n)) return String(n)
  return String(Math.round(n * 100) / 100)
}

function LoanCard({ loan }) {
  const status = String(loan.status || '').toUpperCase()
  const showBalances = isPostOfferLoan(status)
  const action = borrowerNextAction(loan)

  return (
    <Link key={loan.id} to={`/loans/${loan.id}`} className="block focus-visible:outline-offset-4">
      <Card className="transition-[box-shadow,border-color] duration-150 hover:border-[#CDEAD9] hover:shadow-[0_12px_32px_-22px_rgba(7,61,45,0.28)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[12.5px] text-[#68736C]">{loanReference(loan)}</p>
            <h2 className="mt-1 text-[17px] font-semibold tracking-[-0.03em] text-[#073D2D]">
              {productLabel(productTypeOf(loan)) === '—' ? 'Financing' : productLabel(productTypeOf(loan))}
            </h2>
          </div>
          <StatusBadge value={loan.status} labels={BORROWER_LOAN_STATUS_LABELS} />
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#68736C]">Requested</p>
            <p className="mt-1 font-medium tabular-nums">
              {formatMoney(requestedAmountOf(loan), loan.currency || 'RWF')}
            </p>
          </div>
          {showBalances ? (
            <>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#68736C]">Outstanding</p>
                <p className="mt-1 font-medium tabular-nums">
                  {formatMoney(loan.outstandingBalance ?? loan.outstandingTotal, loan.currency)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#68736C]">Next payment</p>
                <p className="mt-1 font-medium tabular-nums">
                  {loan.nextPaymentDate
                    ? `${formatDate(loan.nextPaymentDate)} · ${formatMoney(loan.nextPaymentAmount, loan.currency)}`
                    : '—'}
                </p>
              </div>
            </>
          ) : (
            <div className="sm:col-span-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#68736C]">Stage</p>
              <p className="mt-1 text-[14px] text-[#5C6B64]">
                {action?.title || BORROWER_LOAN_STATUS_LABELS[status] || status}
              </p>
            </div>
          )}
        </div>

        {action && ['AWAITING_BORROWER_INFORMATION', 'OFFERED', 'OVERDUE'].includes(status) ? (
          <p className="mt-3 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#0F6B4F]">
            {action.cta}
            <ArrowRight className="size-3.5" aria-hidden />
          </p>
        ) : null}

        {loan.declineReason ? (
          <p className="mt-3 text-[13.5px] text-[#B42318]">{loan.declineReason}</p>
        ) : null}
      </Card>
    </Link>
  )
}

export default function Loans() {
  const [loans, setLoans] = useState([])
  const [limit, setLimit] = useState(null)
  const [score, setScore] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError('')
      try {
        const [page, limitResponse, scoreResponse] = await Promise.allSettled([
          listMyLoans({ page: 0, limit: 50, sortBy: 'createdAt', order: 'desc' }),
          getMyLoanLimit(),
          getCreditScore(),
        ])
        if (cancelled) return
        if (page.status === 'fulfilled') setLoans(pageContent(page.value))
        else setError(messageFromError(page.reason, 'Could not load your loans.'))
        if (limitResponse.status === 'fulfilled') setLimit(limitResponse.value)
        if (scoreResponse.status === 'fulfilled') setScore(scoreResponse.value)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [])

  const ordered = useMemo(() => sortLoansByActionPriority(loans), [loans])
  const primaryAction = useMemo(() => {
    for (const loan of ordered) {
      const status = String(loan.status || '').toUpperCase()
      const action = borrowerNextAction(loan)
      if (!action) continue
      if (['AWAITING_BORROWER_INFORMATION', 'OFFERED', 'OVERDUE'].includes(status)) {
        return { loan, action }
      }
      if (status === 'PENDING' && loan.documentSummary?.missing?.length) {
        return { loan, action }
      }
    }
    const first = ordered[0]
    const action = first ? borrowerNextAction(first) : null
    return action ? { loan: first, action } : null
  }, [ordered])

  if (loading) return <LoadingScreen label="Loading your loans" />

  return (
    <div>
      <PageHeader
        eyebrow="Borrower"
        title="My loans"
        description="Track your applications, offers, and repayments — and see when Kredix needs something from you."
        actions={
          <Link to="/apply">
            <PrimaryButton type="button">Apply</PrimaryButton>
          </Link>
        }
      />

      {error ? (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      ) : null}

      {primaryAction?.action ? (
        <div className="mb-5">
          <NextActionCard
            tone={primaryAction.action.tone}
            title={primaryAction.action.title}
            body={primaryAction.action.body}
            action={
              <Link
                to={primaryAction.action.to}
                className="inline-flex min-h-11 items-center gap-2 rounded-[12px] bg-[#073D2D] px-4 text-[13.5px] font-semibold text-white"
              >
                {primaryAction.action.cta}
                <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            }
          />
        </div>
      ) : null}

      {limit || score ? (
        <div className="mb-5 grid gap-3 sm:grid-cols-2">
          {limit ? (
            <Card className="!p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#68736C]">
                Indicative credit limit
              </p>
              <p className="mt-1 text-[20px] font-semibold tracking-[-0.03em] text-[#073D2D]">
                <Money
                  value={limit.availableLimit ?? limit.availableAmount ?? limit.limit}
                  currency={limit.currency || 'RWF'}
                />
              </p>
              <p className="mt-1 text-[12.5px] text-[#68736C]">For guidance only — not a promise of approval.</p>
            </Card>
          ) : null}
          {score ? (
            <Card className="!p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#68736C]">
                Credit score
              </p>
              <p className="mt-1 text-[20px] font-semibold tracking-[-0.03em] text-[#073D2D]">
                {formatBorrowerScore(score)}
              </p>
              <p className="mt-1 text-[12.5px] text-[#68736C]">
                {score.band || score.grade
                  ? `Band: ${score.band || score.grade}`
                  : 'For guidance only.'}
              </p>
            </Card>
          ) : null}
        </div>
      ) : null}

      {loans.length === 0 ? (
        <EmptyState
          title="No applications yet"
          body="Start a financing application whenever you are ready. Kredix reviews every file before making an offer."
          action={
            <Link to="/apply">
              <PrimaryButton type="button">Start application</PrimaryButton>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-3">
          <p className="text-[12.5px] text-[#68736C]">
            {ordered.length} application{ordered.length === 1 ? '' : 's'}
          </p>
          {ordered.map((loan) => (
            <LoanCard key={loan.id} loan={loan} />
          ))}
        </div>
      )}
      <MyPreApplications />
    </div>
  )
}
