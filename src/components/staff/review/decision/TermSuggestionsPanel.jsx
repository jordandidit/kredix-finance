import { useEffect, useState } from 'react'
import { getRatiosTermSuggestions } from '../../../../services/ratiosService'
import { formatFraction, formatWholeRwf } from '../ratiosForm'
import { Alert, Card, PrimaryButton, SecondaryButton } from '../../../portal/ui'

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

function OptionCard({ option, highlight, onOffer, canOffer, busy }) {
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
        {onOffer && canOffer ? (
          <PrimaryButton type="button" disabled={Boolean(busy)} onClick={() => onOffer(option)}>
            Offer this option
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

export default function TermSuggestionsPanel({
  loanId,
  enabled,
  canOffer = false,
  busy = null,
  onOfferOption,
}) {
  const [state, setState] = useState({ status: 'idle', data: null, message: null })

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
        if (status === 403 || status === 404 || HIDE_ON_CODES.has(code)) {
          setState({ status: 'hidden', data: null, message: null })
          return
        }
        if (code === 'RATIOS_INPUTS_MISSING') {
          setState({
            status: 'ready',
            data: null,
            message: 'Complete the RATIOS appraisal to see alternatives.',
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
  }, [enabled, loanId])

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
      </Card>
    )
  }

  const data = state.data
  if (!data) return null

  const outcome = data.outcome
  const options = Array.isArray(data.options) ? data.options : []
  const blockers = Array.isArray(data.blockers) ? data.blockers : []
  const notes = Array.isArray(data.notes) ? data.notes : []
  const hasOfferableOptions = outcome === 'OPTIONS_AVAILABLE' && options.length > 0

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-[16px] font-semibold">Alternative terms</h2>
          <p className="mt-1 text-[13.5px] text-[#68736C]">
            Read-only scoring suggestions. Offering still goes through the normal approval flow.
            {data.maxTenureMonths != null ? ` Longest term considered: ${data.maxTenureMonths} months.` : ''}
          </p>
        </div>
        {hasOfferableOptions && canOffer ? (
          <SecondaryButton
            type="button"
            disabled={Boolean(busy)}
            onClick={() => onOfferOption?.(options[0])}
          >
            Offer best option
          </SecondaryButton>
        ) : null}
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
          <Alert tone="warning">RATIOS inputs are incomplete.</Alert>
        </div>
      ) : null}

      {hasOfferableOptions ? (
        <p className="mt-3 text-[13px] font-medium text-[#7A5B00]">
          A smaller amount or longer term would pass — consider offering it before declining.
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
              canOffer={canOffer}
              busy={busy}
              onOffer={onOfferOption}
            />
          ))}
        </div>
      ) : null}

      {blockers.length ? (
        <ul className="mt-3 list-disc space-y-1 pl-5 text-[13px] text-[#5C6B64]">
          {blockers.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : null}

      {notes.length ? (
        <ul className="mt-3 space-y-1 text-[12.5px] text-[#68736C]">
          {notes.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : null}
    </Card>
  )
}
