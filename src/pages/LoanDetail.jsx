import { loanStatusLabel } from '../utils/displayLabels'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { messageFromError } from '../api/errors'
import { borrowerSnapshot, borrowerRequests } from '../utils/loanSnapshot'
import { documentLabel } from '../utils/documentLabels'
import { loanReference, productLabel, productTypeOf } from '../utils/displayLabels'
import { getLoanAssessment, getMyLoan, listLoanInformationRequests } from '../services/lendingService'
import { borrowerNextAction } from '../utils/borrowerNextAction'
import { borrowerTimeline } from '../utils/borrowerTimeline'
import { formatMoney } from '../utils/money'
import LoanSubnav from '../components/portal/LoanSubnav'
import {
  Alert,

  Card,
  DefinitionList,
  LoadingScreen,
  Money,
  NextActionCard,
  PageHeader,

  StatusBadge,
} from '../components/portal/ui'

function Timeline({ status }) {
  const steps = borrowerTimeline(status)
  if (!steps.length) return null

  return (
    <Card className="mb-4 overflow-hidden">
      <h2 className="text-[15px] font-semibold tracking-[-0.02em] text-[#073D2D]">Where you are</h2>
      <ol className="mt-4">
        {steps.map((step, index) => {
          const done = step.state === 'done'
          const current = step.state === 'current'
          const last = index === steps.length - 1
          return (
            <li
              key={step.id}
              className="relative flex gap-3.5 pb-5 last:pb-0"
              aria-current={current ? 'step' : undefined}
            >
              {!last ? (
                <span
                  className="absolute left-[9px] top-5 h-[calc(100%-4px)] w-[2px] overflow-hidden rounded-full bg-[#E4E9E6]"
                  aria-hidden
                >
                  {done ? <span className="absolute inset-0 bg-[#43D17A]" /> : null}
                  {current ? (
                    <span className="absolute inset-x-0 top-0 h-1/2 animate-pulse bg-[#43D17A]" />
                  ) : null}
                </span>
              ) : null}
              <span
                className={`relative z-[1] mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full ${
                  done
                    ? 'bg-[#43D17A] text-white shadow-[0_0_0_4px_rgba(67,209,122,0.16)]'
                    : current
                      ? 'bg-white ring-2 ring-[#43D17A] shadow-[0_0_0_4px_rgba(67,209,122,0.12)]'
                      : 'bg-white ring-2 ring-[#DCE5E0]'
                }`}
              >
                {done ? (
                  <span className="text-[10px] font-bold leading-none" aria-hidden>
                    ✓
                  </span>
                ) : current ? (
                  <span className="size-2 animate-pulse rounded-full bg-[#43D17A]" aria-hidden />
                ) : null}
              </span>
              <div className="min-w-0 pt-px">
                <p
                  className={`text-[13.5px] font-semibold ${
                    done
                      ? 'text-[#0F6B4F]'
                      : current
                        ? 'text-[#073D2D]'
                        : 'text-[#8A938C]'
                  }`}
                >
                  {step.label}
                </p>
                <p className="mt-0.5 text-[12px] text-[#68736C]">
                  {done ? 'Completed' : current ? 'Current step' : 'Upcoming'}
                </p>
              </div>
            </li>
          )
        })}
      </ol>
    </Card>
  )
}

export default function LoanDetail() {
  const { loanId } = useParams()
  return <LoanView key={loanId} loanId={loanId} />
}

function LoanView({ loanId }) {
  const [loan, setLoan] = useState(null)
  const [assessment, setAssessment] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [requests, setRequests] = useState([])

  const load = async () => {
    setError('')
    const [loanResult, assessmentResult, requestResult] = await Promise.allSettled([
      getMyLoan(loanId),
      getLoanAssessment(loanId),
      listLoanInformationRequests(loanId),
    ])
    if (loanResult.status === 'fulfilled') setLoan(loanResult.value)
    else setError(messageFromError(loanResult.reason, 'Could not load this loan.'))
    setRequests(requestResult.status === 'fulfilled' ? requestResult.value : null)
    if (assessmentResult.status === 'fulfilled') setAssessment(assessmentResult.value)
  }

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    load().finally(() => {
      if (!cancelled) setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [loanId])

  if (loading) return <LoadingScreen label="Loading loan" />
  if (!loan) return <Alert>{error || 'Loan not found.'}</Alert>

  const missing = loan.documentSummary?.missing || []
  const next = borrowerNextAction(loan)
  const open = borrowerRequests(loan, requests)
  const identityNeeded = assessment?.kycVerified === false
  const checkFailed = requests === null && ['PENDING', 'AWAITING_BORROWER_INFORMATION'].includes(loan.status)

  return (
    <div>
      <PageHeader
        eyebrow={loanReference(loan)}
        title={productLabel(productTypeOf(loan)) === '—' ? 'Financing' : productLabel(productTypeOf(loan))}
        description="Your application status, terms, and next steps in one place."
        actions={<StatusBadge value={loan.status} labels={{ [loan.status]: loanStatusLabel(loan.status, 'borrower') }} />}
      />
      <LoanSubnav />
      {error ? (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      ) : null}

      {next ? (
        <div className="mb-4">
          <NextActionCard
            tone={next.tone}
            title={next.title}
            body={next.body}
            action={
              next.to ? (
                <Link
                  to={next.to}
                  className="inline-flex min-h-11 items-center rounded-[14px] bg-[#073D2D] px-5 text-[14px] font-semibold text-white"
                >
                  {next.cta}
                </Link>
              ) : null
            }
          />
        </div>
      ) : null}

      {loan.declineReason ? (
        <div className="mb-4">
          <Card>
            <h2 className="text-[16px] font-semibold tracking-[-0.02em] text-[#073D2D]">
              Why was my application declined?
            </h2>
            <p className="mt-2 text-[14px] leading-relaxed text-[#3D4A44]">{loan.declineReason}</p>
          </Card>
        </div>
      ) : null}

      <Timeline status={loan.status} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="text-[16px] font-semibold tracking-[-0.02em] text-[#073D2D]">Loan snapshot</h2>
          <div className="mt-4">
            <DefinitionList
              items={[
                { label: 'Status', children: <StatusBadge value={loan.status} labels={{ [loan.status]: loanStatusLabel(loan.status, 'borrower') }} /> },
                { label: 'Requested', value: formatMoney(loan.requestedAmount, loan.currency) },
                { label: 'Tenure', value: loan.requestedTenureMonths ? `${loan.requestedTenureMonths} months` : '—' },
                { label: 'Principal', value: formatMoney(loan.principal, loan.currency) },
                { label: 'Interest rate', value: loan.interestRate != null ? `${loan.interestRate}% monthly` : '—' },
                { label: 'Total payable', value: formatMoney(loan.totalPayable, loan.currency) },
                ...borrowerSnapshot(loan),
              ]}
            />
          </div>
        </Card>

        <Card>
          <h2 className="font-semibold">What we need from you</h2>
          {checkFailed && <p>We could not check information requests.</p>}
          {!checkFailed && !open.length && !missing.length && !identityNeeded && <p>Nothing needed from you right now.</p>}
          {open.map((message, index) => <p key={index}>{message}</p>)}
          {missing.map(type => <p key={type}>Upload {documentLabel(type)}</p>)}
          {(open.length > 0 || missing.length > 0 || checkFailed) && (
            <Link className="underline" to={`/loans/${loanId}/documents`}>Review requests and documents</Link>
          )}
          {identityNeeded && <p><Link className="underline" to="/kyc">Check your identity</Link></p>}
          <details className="mt-5">
            <summary className="cursor-pointer font-medium">Your application details</summary>
            <DefinitionList items={[
              { label: 'Monthly income', value: formatMoney(assessment?.totalMonthlyIncome, loan.currency) },
              { label: 'Monthly expenses', value: formatMoney(assessment?.totalMonthlyExpenses, loan.currency) },
            ]} />
          </details>
        </Card>
      </div>

      {loan.status === 'OFFERED' ? (
        <Card className="mt-4">
          <h2 className="text-[16px] font-semibold tracking-[-0.02em] text-[#073D2D]">{loanStatusLabel(loan.status, 'borrower')}</h2>
          <p className="mt-2 text-[14.5px] text-[#68736C]">
            Review the offer carefully, then accept if you agree. Accepting confirms the terms — Kredix
            still sends the money separately.
          </p>
          <Link
            to={`/loans/${loanId}/agreement`}
            className="mt-4 inline-flex min-h-12 items-center rounded-[14px] bg-[#073D2D] px-6 text-[14.5px] font-semibold text-white"
          >
            Open offer
          </Link>
        </Card>
      ) : null}

      {loan.status === 'READY_TO_DISBURSE' ? (
        <Card className="mt-4">
          <h2 className="text-[16px] font-semibold tracking-[-0.02em] text-[#073D2D]">{loanStatusLabel(loan.status, 'borrower')}</h2>
          <p className="mt-2 text-[14.5px] text-[#68736C]">
            You've accepted. Kredix will send the money to you and let you know. No money has moved yet.
          </p>
        </Card>
      ) : null}

      {['DISBURSED', 'ACTIVE', 'OVERDUE', 'DEFAULTED', 'PAID'].includes(loan.status) ? (
        <Card className="mt-4">
          <h2 className="text-[16px] font-semibold tracking-[-0.02em] text-[#073D2D]">Schedule</h2>
          <p className="mt-2 text-[20px] font-semibold tabular-nums">
            <Money value={loan.outstandingBalance ?? loan.outstandingTotal} currency={loan.currency} />
            <span className="ml-2 text-[14px] font-medium text-[#68736C]">outstanding</span>
          </p>
          <p className="mt-2 text-[14px] text-[#68736C]">
            Payments appear here after Kredix confirms they have been received.
          </p>
          <Link
            to={`/loans/${loanId}/repayments`}
            className="mt-4 inline-flex min-h-12 items-center rounded-[14px] bg-[#073D2D] px-6 text-[14.5px] font-semibold text-white"
          >
            View schedule
          </Link>
        </Card>
      ) : null}
    </div>
  )
}
