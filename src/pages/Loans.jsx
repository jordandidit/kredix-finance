import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { messageFromError } from '../api/errors'
import { pageContent } from '../api/query'
import { BORROWER_LOAN_STATUS_LABELS } from '../constants/lending'
import { getMyLoanLimit, listMyLoans } from '../services/lendingService'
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

const ACTIVE_STATUSES = ['DISBURSED', 'ACTIVE', 'OVERDUE', 'DEFAULTED']
const CLOSED_STATUSES = ['PAID', 'CANCELLED', 'EXPIRED']

function statusOf(loan) {
  return String(loan?.status || '').toUpperCase()
}

/** active: still being repaid · closed: finished either way · progress: everything before payout. */
function loanGroup(loan) {
  const status = statusOf(loan)
  if (ACTIVE_STATUSES.includes(status)) return 'active'
  if (CLOSED_STATUSES.includes(status)) return 'closed'
  return 'progress'
}

function numberOrNull(value) {
  if (value === null || value === undefined || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

function remainingBalanceOf(loan) {
  return numberOrNull(loan?.outstandingBalance ?? loan?.outstandingTotal)
}

/** Paid so far vs total payable. Null when the loan does not carry both figures. */
function repaymentProgress(loan) {
  const total = numberOrNull(loan?.totalPayable)
  const remaining = remainingBalanceOf(loan)
  if (total == null || remaining == null || total <= 0) return null
  const paid = Math.min(Math.max(total - remaining, 0), total)
  return { total, paid, ratio: paid / total }
}

/** Totals for the strip at the top; skips the sum when loans are in different currencies. */
function activeSummary(loans) {
  const active = loans.filter((loan) => loanGroup(loan) === 'active')
  if (!active.length) return null
  const currencies = [...new Set(active.map((loan) => loan.currency || 'RWF'))]
  const balances = active.map(remainingBalanceOf).filter((value) => value != null)
  const remaining =
    currencies.length === 1 && balances.length ? balances.reduce((sum, value) => sum + value, 0) : null
  const next = active
    .filter((loan) => loan.nextPaymentDate)
    .sort((a, b) => new Date(a.nextPaymentDate) - new Date(b.nextPaymentDate))[0]
  return {
    count: active.length,
    currency: currencies[0],
    remaining,
    next,
    overdue: active.some((loan) => statusOf(loan) === 'OVERDUE'),
  }
}

function Label({ children }) {
  return <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#68736C]">{children}</p>
}

function ProgressBar({ progress, currency, overdue }) {
  const percent = Math.round(progress.ratio * 100)
  return (
    <div className="mt-4">
      <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2 text-[12.5px]">
        <span className="text-[#3D4A44]">
          <span className="font-semibold tabular-nums text-[#073D2D]">{formatMoney(progress.paid, currency)}</span>{' '}
          paid of <span className="tabular-nums">{formatMoney(progress.total, currency)}</span>
        </span>
        <span className="font-semibold tabular-nums text-[#68736C]">{percent}%</span>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-[#EEF2F0]"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-label="Repaid so far"
      >
        <div
          className={`h-full rounded-full ${overdue ? 'bg-[#B42318]' : 'bg-[#0F6B4F]'}`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  )
}

function LoanCard({ loan }) {
  const status = statusOf(loan)
  const group = loanGroup(loan)
  const showBalances = isPostOfferLoan(status)
  const action = borrowerNextAction(loan)
  const currency = loan.currency || 'RWF'
  const progress = group === 'active' || status === 'PAID' ? repaymentProgress(loan) : null
  const overdue = status === 'OVERDUE' || status === 'DEFAULTED'

  return (
    <Link to={`/loans/${loan.id}`} className="block focus-visible:outline-offset-4">
      <Card className="transition-[box-shadow,border-color] duration-150 hover:border-[#CDEAD9] hover:shadow-[0_12px_32px_-22px_rgba(7,61,45,0.28)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[12.5px] text-[#68736C]">{loanReference(loan)}</p>
            <h3 className="mt-1 text-[17px] font-semibold tracking-[-0.03em] text-[#073D2D]">
              {productLabel(productTypeOf(loan)) === '—' ? 'Financing' : productLabel(productTypeOf(loan))}
            </h3>
          </div>
          <StatusBadge value={loan.status} labels={BORROWER_LOAN_STATUS_LABELS} />
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div>
            <Label>Requested</Label>
            <p className="mt-1 font-medium tabular-nums">{formatMoney(requestedAmountOf(loan), currency)}</p>
          </div>
          {showBalances ? (
            <>
              <div>
                <Label>Remaining balance</Label>
                <p className="mt-1 font-medium tabular-nums">{formatMoney(remainingBalanceOf(loan), currency)}</p>
              </div>
              <div>
                <Label>Next payment</Label>
                {loan.nextPaymentDate && status !== 'PAID' ? (
                  <p className="mt-1 font-medium tabular-nums">
                    {formatMoney(loan.nextPaymentAmount, currency)}
                    <span className={`block text-[12.5px] font-normal ${overdue ? 'text-[#B42318]' : 'text-[#68736C]'}`}>
                      {overdue ? 'Was due' : 'Due'} {formatDate(loan.nextPaymentDate)}
                    </span>
                  </p>
                ) : (
                  <p className="mt-1 text-[14px] text-[#5C6B64]">{status === 'PAID' ? 'Fully repaid' : '—'}</p>
                )}
              </div>
            </>
          ) : (
            <div className="sm:col-span-2">
              <Label>Stage</Label>
              <p className="mt-1 text-[14px] text-[#5C6B64]">
                {action?.title || BORROWER_LOAN_STATUS_LABELS[status] || status}
              </p>
            </div>
          )}
        </div>

        {progress ? <ProgressBar progress={progress} currency={currency} overdue={overdue} /> : null}

        {action && ['AWAITING_BORROWER_INFORMATION', 'OFFERED', 'OVERDUE'].includes(status) ? (
          <p className="mt-3 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#0F6B4F]">
            {action.cta}
            <ArrowRight className="size-3.5" aria-hidden />
          </p>
        ) : null}

        {loan.declineReason ? <p className="mt-3 text-[13.5px] text-[#B42318]">{loan.declineReason}</p> : null}
      </Card>
    </Link>
  )
}

function SummaryStrip({ summary }) {
  if (!summary) {
    return (
      <div className="mb-5 grid gap-3 sm:grid-cols-2">
        <Card className="!p-4">
          <Label>Total remaining balance</Label>
          <p className="mt-1 text-[22px] font-semibold tracking-[-0.03em] text-[#073D2D]">—</p>
          <p className="mt-1 text-[12.5px] text-[#68736C]">No active loans yet</p>
        </Card>
        <Card className="!p-4">
          <Label>Next payment</Label>
          <p className="mt-1 text-[22px] font-semibold tracking-[-0.03em] text-[#073D2D]">—</p>
          <p className="mt-1 text-[12.5px] text-[#68736C]">Your schedule starts once a loan is paid out</p>
        </Card>
      </div>
    )
  }
  const { next } = summary
  const nextOverdue = next && ['OVERDUE', 'DEFAULTED'].includes(statusOf(next))
  return (
    <div className="mb-5 grid gap-3 sm:grid-cols-2">
      <Card className="!p-4">
        <Label>Total remaining balance</Label>
        <p className="mt-1 text-[22px] font-semibold tracking-[-0.03em] tabular-nums text-[#073D2D]">
          {formatMoney(summary.remaining, summary.currency)}
        </p>
        <p className="mt-1 text-[12.5px] text-[#68736C]">
          Across {summary.count} active loan{summary.count === 1 ? '' : 's'}
        </p>
      </Card>
      <Card className={`!p-4 ${summary.overdue ? 'border-[#F3C5C0]' : ''}`}>
        <Label>Next payment</Label>
        {next ? (
          <>
            <p className="mt-1 text-[22px] font-semibold tracking-[-0.03em] tabular-nums text-[#073D2D]">
              {formatMoney(next.nextPaymentAmount, next.currency || 'RWF')}
            </p>
            <p className={`mt-1 text-[12.5px] ${nextOverdue ? 'text-[#B42318]' : 'text-[#68736C]'}`}>
              {nextOverdue ? 'Was due' : 'Due'} {formatDate(next.nextPaymentDate)} · {loanReference(next)}
            </p>
          </>
        ) : (
          <p className="mt-1 text-[14px] text-[#5C6B64]">No payment scheduled yet.</p>
        )}
      </Card>
    </div>
  )
}

function LoanSection({ title, loans }) {
  if (!loans.length) return null
  return (
    <section className="mb-6">
      <div className="mb-2.5 flex items-baseline justify-between gap-3">
        <h2 className="text-[15px] font-semibold tracking-[-0.02em] text-[#111814]">{title}</h2>
        <span className="text-[12.5px] text-[#68736C]">{loans.length}</span>
      </div>
      <div className="grid gap-3">
        {loans.map((loan) => (
          <LoanCard key={loan.id} loan={loan} />
        ))}
      </div>
    </section>
  )
}

export default function Loans() {
  const [loans, setLoans] = useState([])
  const [limit, setLimit] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError('')
      try {
        const [page, limitResponse] = await Promise.allSettled([
          listMyLoans({ page: 0, limit: 50, sortBy: 'createdAt', order: 'desc' }),
          getMyLoanLimit(),
        ])
        if (cancelled) return
        if (page.status === 'fulfilled') setLoans(pageContent(page.value))
        else setError(messageFromError(page.reason, 'Could not load your loans.'))
        if (limitResponse.status === 'fulfilled') setLimit(limitResponse.value)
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
  const groups = useMemo(
    () => ({
      active: ordered.filter((loan) => loanGroup(loan) === 'active'),
      progress: ordered.filter((loan) => loanGroup(loan) === 'progress'),
      closed: ordered.filter((loan) => loanGroup(loan) === 'closed'),
    }),
    [ordered],
  )
  const summary = useMemo(() => activeSummary(loans), [loans])
  // The limit endpoint can answer without an amount; showing "—" there reads as broken.
  const limitValue = numberOrNull(limit?.availableLimit ?? limit?.availableAmount ?? limit?.limit)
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
            <PrimaryButton type="button">Apply for loan</PrimaryButton>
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
                to={primaryAction.action.to || `/loans/${primaryAction.loan.id}`}
                className="inline-flex min-h-11 items-center gap-2 rounded-[12px] bg-[#073D2D] px-4 text-[13.5px] font-semibold text-white"
              >
                {/* Some stages (e.g. Under review) have nothing to do: link to the application instead. */}
                {primaryAction.action.to ? primaryAction.action.cta : 'View application'}
                <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            }
          />
        </div>
      ) : null}

      {loans.length ? <SummaryStrip summary={summary} /> : null}

      {limitValue != null ? (
        <div className="mb-5 grid gap-3 sm:grid-cols-2">
          {limitValue != null ? (
            <Card className="!p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#68736C]">
                Indicative credit limit
              </p>
              <p className="mt-1 text-[20px] font-semibold tracking-[-0.03em] text-[#073D2D]">
                <Money value={limitValue} currency={limit.currency || 'RWF'} />
              </p>
              <p className="mt-1 text-[12.5px] text-[#68736C]">For guidance only — not a promise of approval.</p>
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
              <PrimaryButton type="button">Apply for loan</PrimaryButton>
            </Link>
          }
        />
      ) : (
        <div>
          <LoanSection title="Active loans" loans={groups.active} />
          <LoanSection title="In progress" loans={groups.progress} />
          {groups.closed.length ? (
            <details className="group mb-6">
              <summary className="mb-2.5 flex cursor-pointer list-none items-baseline justify-between gap-3 [&::-webkit-details-marker]:hidden">
                <h2 className="text-[15px] font-semibold tracking-[-0.02em] text-[#111814]">
                  Closed
                  <span className="ml-2 text-[12.5px] font-semibold text-[#0F6B4F] group-open:hidden">Show</span>
                  <span className="ml-2 hidden text-[12.5px] font-semibold text-[#0F6B4F] group-open:inline">Hide</span>
                </h2>
                <span className="text-[12.5px] text-[#68736C]">{groups.closed.length}</span>
              </summary>
              <div className="grid gap-3">
                {groups.closed.map((loan) => (
                  <LoanCard key={loan.id} loan={loan} />
                ))}
              </div>
            </details>
          ) : null}
        </div>
      )}
      <MyPreApplications />
    </div>
  )
}
