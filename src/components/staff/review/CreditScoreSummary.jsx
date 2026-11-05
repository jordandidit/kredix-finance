import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getRatiosAppraisal } from '../../../services/ratiosService'
import {
  RECOMMENDATION_LABELS,
  describeRatiosError,
  formatFraction,
  isResultStale,
} from './ratiosForm'

const OUTCOME_PILL = {
  RECOMMEND: 'bg-[#E9F8EF] text-[#0F6B4F] border-[#CDEAD9]',
  REVIEW: 'bg-[#FFF8E8] text-[#7A5B00] border-[#F3D9A4]',
  INCOMPLETE: 'bg-[#FFF8E8] text-[#7A5B00] border-[#F3D9A4]',
  NOT_RECOMMENDED: 'bg-[#FDECEC] text-[#B42318] border-[#F0C7C3]',
  DENY: 'bg-[#FDECEC] text-[#B42318] border-[#F0C7C3]',
}

const SCORE_TONES = {
  good: '#43D17A',
  mid: '#F6B93B',
  bad: '#EF6A5A',
  empty: '#C5CDC8',
}

function toneForTotal(result) {
  if (!result || result.totalScore == null || Number.isNaN(Number(result.totalScore))) {
    const rec = String(result?.recommendation || '').toUpperCase()
    if (rec === 'DENY' || rec === 'NOT_RECOMMENDED') return SCORE_TONES.bad
    if (rec === 'INCOMPLETE') return SCORE_TONES.mid
    return SCORE_TONES.empty
  }
  const grade = String(result.grade || '').toUpperCase()
  if (grade === 'A') return SCORE_TONES.good
  if (grade === 'B' || grade === 'C') return SCORE_TONES.mid
  if (grade === 'D' || grade === 'E') return SCORE_TONES.bad
  const score = Number(result.totalScore)
  if (score >= 0.85) return SCORE_TONES.good
  if (score >= 0.65) return SCORE_TONES.mid
  return SCORE_TONES.bad
}

function MiniScoreRing({ score, tone }) {
  const show = score != null && !Number.isNaN(Number(score))
  const pct = show ? Math.max(0, Math.min(100, Number(score) * 100)) : 0
  const r = 22
  const c = 2 * Math.PI * r
  const offset = c - (pct / 100) * c
  return (
    <div className="relative size-[56px] shrink-0">
      <svg viewBox="0 0 56 56" className="size-full -rotate-90" aria-hidden>
        <circle cx="28" cy="28" r={r} fill="none" stroke="#E8EEEA" strokeWidth="5" />
        <circle
          cx="28"
          cy="28"
          r={r}
          fill="none"
          stroke={tone}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={show ? offset : c}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-[11.5px] font-semibold tabular-nums leading-none tracking-[-0.03em] text-[#073D2D]">
          {show ? formatFraction(score) : '—'}
        </span>
      </div>
    </div>
  )
}

/**
 * Compact credit snapshot card for the application metrics row.
 * Full 5 Cs board lives on the credit scoring page only.
 */
export default function CreditScoreSummary({ loanId, scoringHref }) {
  const [loading, setLoading] = useState(true)
  const [view, setView] = useState(null)
  const [unavailable, setUnavailable] = useState('')

  useEffect(() => {
    if (!loanId) return undefined
    let cancelled = false
    setLoading(true)
    setUnavailable('')
    setView(null)

    getRatiosAppraisal(loanId)
      .then((payload) => {
        if (cancelled) return
        setView(payload || null)
      })
      .catch((error) => {
        if (cancelled) return
        if (error?.status === 403 || error?.status === 404) {
          setUnavailable('')
          return
        }
        const described = describeRatiosError(error)
        if (described?.kind === 'disabled' || described?.kind === 'productNotInPilot') {
          setUnavailable(described.message || '')
          return
        }
        setUnavailable(described?.message || '')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [loanId])

  const shell =
    'flex w-full items-center gap-4 rounded-[16px] border border-[#E4E9E6] bg-white px-4 py-3 shadow-[var(--shadow-quiet)]'

  if (loading) {
    return (
      <div className={shell}>
        <div className="size-[56px] animate-pulse rounded-full bg-[#EEF2F0]" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="h-3 w-24 animate-pulse rounded bg-[#EEF2F0]" />
          <div className="h-3 w-40 animate-pulse rounded bg-[#EEF2F0]" />
        </div>
      </div>
    )
  }

  if (unavailable) return null

  const latest = view?.latestResult ?? null
  const result = latest?.result

  if (!result) {
    return (
      <div className={`${shell} border-dashed`}>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#68736C]">Credit score</p>
          <p className="mt-1 text-[14px] font-semibold text-[#111814]">Not run yet</p>
          {scoringHref ? (
            <Link to={scoringHref} className="mt-1 inline-block text-[12.5px] font-semibold text-[#0F6B4F] hover:underline">
              Run analysis
            </Link>
          ) : null}
        </div>
      </div>
    )
  }

  const score = result.totalScore
  const risk = result.gradeLabel || (result.grade ? `Grade ${result.grade}` : null)
  const recommendation = result.recommendation
  const advisory =
    latest?.explanations?.recommendation?.title ||
    RECOMMENDATION_LABELS[recommendation] ||
    recommendation ||
    '—'
  const stale = isResultStale(view, latest)
  const tone = toneForTotal(result)
  const pill = OUTCOME_PILL[recommendation] || 'bg-[#EEF3F0] text-[#3D4A44] border-[#E4E9E6]'

  return (
    <div className={shell}>
      <MiniScoreRing score={score} tone={tone} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#68736C]">Credit score</p>
          {scoringHref ? (
            <Link
              to={scoringHref}
              className="inline-flex min-h-8 items-center rounded-[10px] border border-[#DDE4DF] bg-white px-3 text-[12.5px] font-semibold text-[#073D2D] hover:border-[#0F6B4F]/35 hover:bg-[#F7F9F8]"
            >
              Full scoring
            </Link>
          ) : null}
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          {risk ? (
            <span className="rounded-full bg-[#EEF3F0] px-2.5 py-0.5 text-[12px] font-semibold text-[#3D4A44]">
              {risk}
            </span>
          ) : null}
          <span className={`rounded-full border px-2.5 py-0.5 text-[12px] font-semibold ${pill}`}>
            {advisory}
          </span>
          {stale ? <span className="text-[12px] font-medium text-[#7A5B00]">Needs re-run</span> : null}
        </div>
      </div>
    </div>
  )
}
