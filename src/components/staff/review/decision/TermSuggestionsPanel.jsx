import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getRatiosTermSuggestions } from '../../../../services/ratiosService'
import { formatFraction, formatWholeRwf, resolveAppraisalJumpPath } from '../ratiosForm'
import { Alert, Card, PrimaryButton, SecondaryButton } from '../../../portal/ui'

const INCOMPLETE_HEADING = 'Complete the RATIOS appraisal to see alternatives'

/** RATIOS form link, optionally jumping to the first missing answer. */
function ratiosFormHref(ratiosHref, blockers) {
  if (!ratiosHref) return null
  const first = Array.isArray(blockers) ? blockers.find((item) => typeof item === 'string' && item.trim()) : null
  const field = first ? resolveAppraisalJumpPath(first) : ''
  return field ? `${ratiosHref}?field=${encodeURIComponent(field)}` : ratiosHref
}

function RatiosFormLink({ href }) {
  if (!href) return null
  return (
    <Link
      to={href}
      className="inline-flex min-h-12 items-center justify-center rounded-[14px] bg-[#073D2D] px-6 text-[14.5px] font-semibold text-white transition-opacity duration-150 hover:opacity-95"
    >
      Open RATIOS appraisal
    </Link>
  )
}

const HIDE_ON_CODES = new Set([
  'RATIOS_LOAN_NOT_APPRAISABLE',
  'RATIOS_DISABLED',
  'RATIOS_PRODUCT_NOT_IN_PILOT',
  'RATIOS_RULES_NOT_APPROVED',
])

const OPTION_LABELS = {
  REQUESTED: 'Requested',
  SMALLER_AMOUNT: 'Smaller amount',
  LONGER_TERM: 'Longer term',
  LONGER_TERM_SMALLER_AMOUNT: 'Longer term, smaller amount',
}

function differenceLabel(diff) {
  if (diff == null || !Number.isFinite(Number(diff))) return null
  const amount = Number(diff)
  if (amount === 0) return 'Same total repayable as the request'
  if (amount < 0) return `${formatWholeRwf(Math.abs(amount))} less than the request in total`
  return `Costs ${formatWholeRwf(amount)} more in total`
}

function OptionCard({ option, highlight, onRecommend, busy }) {
  const label = OPTION_LABELS[option.type] || option.type
  const diffText = differenceLabel(option.totalRepayableDifference)

  return (
    <div
      className={`rounded-[12px] border p-3.5 ${
        highlight ? 'border-[#0F6B4F] bg-[#F3FAF6]' : 'border-[#E4E9E6] bg-white'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[13px] font-semibold text-[#073D2D]">{label}</p>
          <p className="mt-0.5 text-[12.5px] text-[#5C6B64]">
            {[
              option.recommendation,
              option.grade ? `Grade ${option.grade}` : null,
              option.totalScore != null ? formatFraction(option.totalScore) : null,
            ]
              .filter(Boolean)
              .join(' · ') || '—'}
          </p>
        </div>
        {onRecommend ? (
          <PrimaryButton type="button" disabled={Boolean(busy)} onClick={() => onRecommend(option)}>
            Recommend these terms
          </PrimaryButton>
        ) : null}
      </div>
      <p className="mt-2 text-[13.5px] leading-relaxed text-[#3D4A44]">{option.summary}</p>
      <dl className="mt-3 grid gap-1.5 text-[13px] sm:grid-cols-2">
        <div className="flex justify-between gap-2 sm:block">
          <dt className="text-[#68736C]">Monthly installment</dt>
          <dd className="font-medium text-[#111814]">{formatWholeRwf(option.installment)}</dd>
        </div>
        <div className="flex justify-between gap-2 sm:block">
          <dt className="text-[#68736C]">Total repayable</dt>
          <dd className="font-medium text-[#111814]">{formatWholeRwf(option.totalRepayable)}</dd>
        </div>
        {diffText ? (
          <div className="flex justify-between gap-2 sm:col-span-2 sm:block">
            <dt className="text-[#68736C]">vs request</dt>
            <dd className="font-medium text-[#111814]">{diffText}</dd>
          </div>
        ) : null}
      </dl>
    </div>
  )
}

/**
 * Pass `onRecommendOption` only where the officer can still recommend. After a committee referral the terms are
 * fixed (the server refuses other terms with TERMS_MISMATCH), so the panel is read-only there.
 */
export default function TermSuggestionsPanel({
  loanId,
  enabled,
  busy = null,
  onRecommendOption = null,
  ratiosHref = null,
  refreshToken = null,
}) {
  const [state, setState] = useState({ status: 'idle', data: null, message: null })
  // Bumped by "Check again" so the officer can reload after saving the RATIOS form.
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!enabled || !loanId) {
      setState({ status: 'idle', data: null, message: null })
      return undefined
    }

    let cancelled = false
    setState({ status: 'loading', data: null, message: null })

    getRatiosTermSuggestions(loanId)
      .then((data) => {
        if (cancelled) return
        setState({ status: 'ready', data, message: null })
      })
      .catch((error) => {
        if (cancelled) return
        const code = error?.code || error?.details?.code
        const status = error?.status
        if (status === 403 || HIDE_ON_CODES.has(code)) {
          setState({ status: 'hidden', data: null, message: null })
          return
        }
        if (status === 404) {
          setState({ status: 'ready', data: null, message: 'Alternative terms are not available for this loan.' })
          return
        }
        if (code === 'RATIOS_INPUTS_MISSING') {
          setState({
            status: 'ready',
            data: null,
            message: `${INCOMPLETE_HEADING}.`,
            missingInputs: true,
          })
          return
        }
        setState({
          status: 'ready',
          data: null,
          message: error?.message || 'Could not load alternative terms.',
        })
      })

    return () => {
      cancelled = true
    }
  }, [enabled, loanId, reloadKey, refreshToken])

  if (!enabled || state.status === 'idle' || state.status === 'hidden') return null

  if (state.status === 'loading') {
    return (
      <Card>
        <h2 className="text-[16px] font-semibold">Alternative terms</h2>
        <p className="mt-2 text-[13.5px] text-[#68736C]">Checking whether a smaller amount or longer term would pass…</p>
      </Card>
    )
  }

  if (state.message && !state.data) {
    return (
      <Card>
        <h2 className="text-[16px] font-semibold">Alternative terms</h2>
        <div className="mt-3">
          <Alert tone="warning">{state.message}</Alert>
        </div>
        {state.missingInputs && ratiosHref ? (
          <div className="mt-3 flex flex-wrap gap-2">
            <RatiosFormLink href={ratiosHref} />
            <SecondaryButton type="button" onClick={() => setReloadKey((value) => value + 1)}>
              Check again
            </SecondaryButton>
          </div>
        ) : null}
      </Card>
    )
  }

  const data = state.data
  if (!data) return null

  const outcome = data.outcome
  const options = Array.isArray(data.options) ? data.options : []
  const blockers = Array.isArray(data.blockers) ? data.blockers : []
  const notes = Array.isArray(data.notes) ? data.notes : []
  const hasOptions = outcome === 'OPTIONS_AVAILABLE' && options.length > 0

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-[16px] font-semibold">Alternative terms</h2>
          <p className="mt-1 text-[13.5px] text-[#68736C]">
            Read-only scoring suggestions. The loan officer recommends new terms, then committee review follows as usual.
            {data.maxTenureMonths != null ? ` Longest term considered: ${data.maxTenureMonths} months.` : ''}
          </p>
        </div>
      </div>

      {outcome === 'ALREADY_RECOMMENDED' ? (
        <div className="mt-3">
          <Alert tone="success">The requested terms already pass.</Alert>
        </div>
      ) : null}

      {outcome === 'NO_TERMS_FIT' ? (
        <div className="mt-3">
          <Alert tone="warning">No amount or term would pass.</Alert>
        </div>
      ) : null}

      {outcome === 'INPUTS_INCOMPLETE' ? (
        <div className="mt-3">
          <Alert tone="warning">
            <p className="font-semibold">{INCOMPLETE_HEADING}</p>
            <p className="mt-1">Missing answers are hiding the real result. Save them, then check again.</p>
          </Alert>
        </div>
      ) : null}

      {hasOptions ? (
        <p className="mt-3 text-[13px] font-medium text-[#7A5B00]">
          A smaller amount or longer term would pass — consider it before declining.
        </p>
      ) : null}

      {data.requested ? (
        <div className="mt-3">
          <OptionCard option={data.requested} highlight={false} />
        </div>
      ) : null}

      {options.length ? (
        <div className="mt-3 space-y-3">
          {options.map((option) => (
            <OptionCard
              key={`${option.type}-${option.amount}-${option.tenureMonths}`}
              option={option}
              highlight
              busy={busy}
              onRecommend={
                onRecommendOption
                  ? (picked) =>
                      onRecommendOption({ ...picked, monthlyRatePercent: data.monthlyRatePercent })
                  : null
              }
            />
          ))}
        </div>
      ) : null}

      {blockers.length ? (
        <div className="mt-3">
          {outcome === 'INPUTS_INCOMPLETE' ? (
            <p className="text-[13px] font-semibold text-[#3D4A44]">Still needed</p>
          ) : null}
          <ul className="mt-1 list-disc space-y-1 pl-5 text-[13px] text-[#5C6B64]">
            {blockers.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {notes.length ? (
        <ul className="mt-3 space-y-1 text-[12.5px] text-[#68736C]">
          {notes.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : null}

      {outcome === 'INPUTS_INCOMPLETE' ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <RatiosFormLink href={ratiosFormHref(ratiosHref, blockers)} />
          <SecondaryButton type="button" onClick={() => setReloadKey((value) => value + 1)}>
            Check again
          </SecondaryButton>
        </div>
      ) : null}
    </Card>
  )
}
