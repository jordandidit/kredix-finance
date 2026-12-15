import { useEffect, useMemo, useRef, useState } from 'react'
import { Briefcase, ChevronRight, Landmark, Scale, ShieldCheck, Warehouse } from 'lucide-react'
import {
  scoringText,
  scoreExplanation,
  ADVISORY_LINE,
  C_KEYS,
  RECOMMENDATION_LABELS,
  collectUnansweredQuestions,
  componentFor,
  formatFraction,
  plainDriverCopy,
} from './ratiosForm'
import UnansweredQuestions from './UnansweredQuestions'

const RECOMMENDATION_STYLES = {
  RECOMMEND: {
    wrap: 'border-[#CDEAD9] bg-[#E9F8EF]',
    title: 'text-[#0F6B4F]',
    ring: '#43D17A',
  },
  REVIEW: {
    wrap: 'border-[#F3D9A4] bg-[#FFF8E8]',
    title: 'text-[#7A5B00]',
    ring: '#F6B93B',
  },
  INCOMPLETE: {
    wrap: 'border-[#F3D9A4] bg-[#FFF8E8]',
    title: 'text-[#7A5B00]',
    ring: '#F6B93B',
  },
  NOT_RECOMMENDED: {
    wrap: 'border-[#F0C7C3] bg-[#FDECEC]',
    title: 'text-[#B42318]',
    ring: '#EF4444',
  },
  DENY: {
    wrap: 'border-[#F0C7C3] bg-[#FDECEC]',
    title: 'text-[#B42318]',
    ring: '#EF4444',
  },
}

/** Score quality colours — derived from server scores / minima, not fixed per C. */
const SCORE_TONES = {
  good: '#43D17A', // green — very good / strong above minimum
  mid: '#F6B93B', // orange — meets minimum / mid band
  bad: '#EF6A5A', // red — below minimum or weak
  empty: '#C5CDC8', // no score yet
}

/**
 * Bar colour from this C's server score + meetsMinimum (+ minimum when present).
 * Green = strong above the rule minimum; orange = meets minimum but not strong; red = fails.
 */
function toneForComponent(c) {
  if (!c || c.score == null || Number.isNaN(Number(c.score))) {
    if (c?.meetsMinimum === false || String(c?.status || '').toUpperCase() === 'INCOMPLETE') {
      return SCORE_TONES.bad
    }
    return SCORE_TONES.empty
  }
  if (c.meetsMinimum === false) return SCORE_TONES.bad
  const score = Number(c.score)
  const min =
    c.minimum != null && Number.isFinite(Number(c.minimum)) ? Number(c.minimum) : 0.5
  // Halfway from this C's minimum up to a perfect 1.0 = "very good".
  const strongAt = min + (1 - Math.min(min, 1)) * 0.5
  if (score >= strongAt) return SCORE_TONES.good
  if (c.meetsMinimum === true || score >= min) return SCORE_TONES.mid
  return SCORE_TONES.bad
}

/** Total ring from grade / totalScore (scoring), not from the advisory recommendation. */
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

const C_ICONS = {
  character: ShieldCheck,
  capital: Landmark,
  capacity: Briefcase,
  conditions: Scale,
  collateral: Warehouse,
}

const C_EXPLAINERS = {
  character: 'Stability and credit behaviour — address, job tenure, repayment history, and references.',
  capital: 'What the applicant owns versus what they already owe.',
  capacity: 'Ability to repay from income after living costs and other instalments. Highest weight in the total.',
  conditions: 'Income stability and, for business files, sales, cash flow, and market context.',
  collateral: 'Guarantors and security. Scored separately — not part of the total score.',
}

function gradePillClass(tone) {
  if (tone === SCORE_TONES.good) return 'bg-[#E8F3EE] text-[#0F6B4F]'
  if (tone === SCORE_TONES.bad) return 'bg-[#FDECEC] text-[#B42318]'
  if (tone === SCORE_TONES.mid) return 'bg-[#FFF8E8] text-[#7A5B00]'
  return 'bg-[#EEF2F0] text-[#68736C]'
}

function ScoreRing({ score, grade, tone }) {
  const show = score != null
  const pct = show ? Math.max(0, Math.min(100, score * 100)) : 0
  const r = 54
  const c = 2 * Math.PI * r
  const offset = c - (pct / 100) * c
  return (
    <div className="flex flex-col items-center">
      <div className="relative h-[132px] w-[132px]">
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90" aria-hidden>
          <circle cx="70" cy="70" r={r} fill="none" stroke="#E8EEEA" strokeWidth="12" />
          <circle
            cx="70"
            cy="70"
            r={r}
            fill="none"
            stroke={tone}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={show ? offset : c}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
          <p className="text-[24px] font-semibold leading-none tracking-[-0.04em] tabular-nums text-[#073D2D]">
            {show ? formatFraction(score) : '—'}
          </p>
          <p className="mt-1 text-[11px] font-medium text-[#68736C]">Total score</p>
        </div>
      </div>
      {grade ? (
        <p className={`mt-2 rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${gradePillClass(tone)}`}>
          {grade}
        </p>
      ) : null}
    </div>
  )
}

function minimumHint(c) {
  if (!c || c.meetsMinimum == null) return null
  if (c.meetsMinimum === false) return 'Below minimum'
  const score = Number(c.score)
  const min =
    c.minimum != null && Number.isFinite(Number(c.minimum)) ? Number(c.minimum) : 0.5
  const strongAt = min + (1 - Math.min(min, 1)) * 0.5
  if (Number.isFinite(score) && score >= strongAt) return 'Strong'
  if (c.meetsMinimum) return 'Meets minimum — caution'
  return 'Below minimum'
}

function rowAccent(tone) {
  if (tone === SCORE_TONES.bad) return 'border-l-[3px] border-l-[#EF6A5A]'
  if (tone === SCORE_TONES.mid) return 'border-l-[3px] border-l-[#F6B93B]'
  if (tone === SCORE_TONES.good) return 'border-l-[3px] border-l-[#43D17A]'
  return 'border-l-[3px] border-l-transparent'
}

function defaultSelectedKey(result) {
  let weakest = null
  let weakestScore = Number.POSITIVE_INFINITY
  for (const key of C_KEYS) {
    const score = result?.[key]?.score
    if (result?.[key]?.meetsMinimum === false) return key
    if (score != null && score < weakestScore) {
      weakestScore = score
      weakest = key
    }
  }
  return weakest || C_KEYS[0]
}

/**
 * Visual board for a server RATIOS result. Does not compute scores.
 * Compact 5 Cs on the left; total score on the right; detail panel below on selection.
 */
export default function CreditScoreBoard({ response, figures = [], stale = false, onReviewFacts }) {
  const result = response?.result
  const explanations = response?.explanations
  const recommendation = result?.recommendation
  const style = RECOMMENDATION_STYLES[recommendation] || RECOMMENDATION_STYLES.REVIEW
  const title =
    explanations?.recommendation?.title || RECOMMENDATION_LABELS[recommendation] || recommendation
  const unansweredByC = Object.fromEntries(
    collectUnansweredQuestions(result).map((group) => [group.key, group.questions.length]),
  )
  const grade = result?.gradeLabel || (result?.grade ? `Grade ${result.grade}` : null)

  const initialKey = useMemo(() => defaultSelectedKey(result), [result])
  const [selectedKey, setSelectedKey] = useState(null)
  const [detailFlash, setDetailFlash] = useState(false)
  const detailRef = useRef(null)
  const flashTimerRef = useRef(null)
  const activeKey = selectedKey && C_KEYS.includes(selectedKey) ? selectedKey : initialKey

  const activeIndex = C_KEYS.indexOf(activeKey)
  const activeC = result?.[activeKey]
  const activeComponent = componentFor(explanations, activeIndex)
  const activeLabel = scoringText(activeC?.name || activeComponent?.title || activeKey)
  const ActiveIcon = C_ICONS[activeKey] || ShieldCheck
  const activeDrivers = Array.isArray(activeComponent?.drivers) ? activeComponent.drivers : []
  const activeSummary = activeComponent?.summary || C_EXPLAINERS[activeKey]
  const outcomeWhy = explanations?.recommendation?.explanation

  useEffect(
    () => () => {
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current)
    },
    [],
  )

  const openComponent = (key) => {
    setSelectedKey(key)
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    window.requestAnimationFrame(() => {
      detailRef.current?.scrollIntoView({
        behavior: reduceMotion ? 'auto' : 'smooth',
        block: 'start',
      })
      detailRef.current?.focus({ preventScroll: true })
    })
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current)
    setDetailFlash(true)
    flashTimerRef.current = window.setTimeout(() => setDetailFlash(false), 900)
  }

  return (
    <div className="space-y-4">
      <p className="font-semibold">{scoreExplanation(response)}</p>
      {stale ? (
        <p className="rounded-[12px] border border-[#F3D9A4] bg-[#FFF8E8] px-4 py-2.5 text-[13.5px] text-[#7A5B00]">
          Inputs were saved after this analysis. Run it again to refresh the scores.
        </p>
      ) : null}

      {Array.isArray(result?.caps) && result.caps.length ? (
        <div className="rounded-[12px] border border-[#F3D9A4] bg-[#FFF8E8] px-4 py-3 text-[13.5px] text-[#7A5B00]">
          <p className="font-semibold">Grade or recommendation limited</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px]">
            {result.caps.map((cap, index) => (
              <li key={cap.code || cap.title || index}>
                <span className="font-medium">{scoringText(cap.title || cap.code || 'Limit applied')}</span>
                {cap.explanation || cap.message ? (
                  <span className="text-[#8A6A1A]"> — {cap.explanation || cap.message}</span>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2 lg:items-stretch">
        <div className="flex h-full min-h-[420px] flex-col rounded-[18px] border border-[#E4E9E6] bg-white p-4 shadow-[var(--shadow-quiet)] md:p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[15px] font-semibold tracking-[-0.02em] text-[#073D2D]">5 Cs</h3>
            <span className="text-[11px] text-[#9AA59E]">Click to open detail below</span>
          </div>
          <ul className="mt-3 flex flex-1 flex-col justify-between gap-1" role="listbox" aria-label="Credit components">
            {C_KEYS.map((key, index) => {
              const c = result?.[key]
              const component = componentFor(explanations, index)
              const label = scoringText(c?.name || component?.title || key)
              const show = c?.score != null
              const pct = show ? Math.max(0, Math.min(100, Math.round(c.score * 100))) : 0
              const Icon = C_ICONS[key] || ShieldCheck
              const selected = key === activeKey
              const hint = minimumHint(c)
              const barTone = toneForComponent(c)
              return (
                <li key={key} className="min-h-0 flex-1">
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => openComponent(key)}
                    className={`flex h-full w-full items-center gap-3 rounded-[14px] border px-3 py-2 text-left transition-colors duration-150 ${rowAccent(barTone)} ${
                      selected
                        ? 'border-[#0F6B4F]/35 bg-[#E9F8EF]'
                        : 'border-[#E4E9E6] hover:bg-[#F7F9F8]'
                    }`}
                  >
                    <span
                      className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-white"
                      style={{ background: barTone === SCORE_TONES.empty ? '#C5CDC8' : barTone }}
                    >
                      <Icon className="size-3.5" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-[13.5px] font-semibold text-[#111814]">{label}</span>
                        <span
                          className="shrink-0 tabular-nums text-[13.5px] font-semibold"
                          style={{ color: barTone === SCORE_TONES.empty ? '#073D2D' : barTone }}
                        >
                          {show ? formatFraction(c.score) : '—'}
                        </span>
                      </span>
                      <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[#EEF2F0]">
                        <span
                          className="block h-full rounded-full transition-[width,background-color] duration-300"
                          style={{ width: `${show ? pct : 0}%`, background: barTone }}
                        />
                      </span>
                      <span className="mt-1 flex items-center justify-between gap-2 text-[11px] text-[#9AA59E]">
                        <span className="truncate">
                          {hint || (key === 'collateral' ? 'Not in total' : '\u00a0')}
                          {unansweredByC[key]
                            ? ` · ${unansweredByC[key]} open`
                            : ''}
                        </span>
                        <ChevronRight
                          className={`size-3.5 shrink-0 ${selected ? 'text-[#0F6B4F]' : 'opacity-35'}`}
                          aria-hidden
                        />
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>

        <div className="flex h-full min-h-[420px] flex-col rounded-[18px] border border-[#E4E9E6] bg-white p-4 shadow-[var(--shadow-quiet)] md:p-5">
          <div className="flex flex-1 flex-col items-center justify-center gap-4">
            <ScoreRing score={result?.totalScore} grade={grade} tone={toneForTotal(result)} />
            <div className={`w-full rounded-[14px] border px-4 py-3.5 ${style.wrap}`}>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#68736C]">
                Suggested outcome
              </p>
              <p className={`mt-1 text-[20px] font-semibold tracking-[-0.03em] ${style.title}`}>{scoringText(title) || '—'}</p>
              <p className="mt-2 text-[12.5px] leading-relaxed text-[#3D4A44]">{ADVISORY_LINE}</p>
              {outcomeWhy ? (
                <details className="mt-3 border-t border-black/5 pt-2">
                  <summary className="cursor-pointer text-[12px] font-semibold text-[#3D4A44]">
                    Why this outcome
                  </summary>
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#5C6B64]">{scoringText(outcomeWhy)}</p>
                </details>
              ) : null}
            </div>
          </div>
          {figures.length ? (
            <dl className="mt-4 grid gap-3 border-t border-[#EEF2F0] pt-4 sm:grid-cols-2">
              {figures.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#68736C]">{label}</dt>
                  <dd className="mt-1 text-[14.5px] font-semibold tabular-nums text-[#111814]">{value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>
      </div>

      <div
        ref={detailRef}
        tabIndex={-1}
        aria-live="polite"
        className={`scroll-mt-24 rounded-[18px] border bg-white p-4 shadow-[var(--shadow-quiet)] outline-none transition-[border-color,box-shadow,background-color] duration-300 md:p-5 ${
          detailFlash
            ? 'border-[#0F6B4F] bg-[#F3FBF6] shadow-[0_0_0_3px_rgba(15,107,79,0.12)]'
            : 'border-[#E4E9E6]'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-[#E8F3EE] text-[#0F6B4F]">
              <ActiveIcon className="size-4" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#0F6B4F]">
                Showing detail for
              </p>
              <h3 className="mt-0.5 text-[17px] font-semibold tracking-[-0.03em] text-[#073D2D]">
                {activeLabel}
              </h3>
              <p className="mt-1 max-w-3xl text-[13.5px] leading-relaxed text-[#5C6B64]">{scoringText(activeSummary)}</p>
              {onReviewFacts ? (
                <button
                  type="button"
                  onClick={() => onReviewFacts(`section.${activeKey}`)}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[#0F6B4F]/30 bg-[#E9F8EF] px-3.5 py-1.5 text-[13px] font-semibold text-[#0F6B4F] transition-colors hover:bg-[#D8F3E5]"
                >
                  Edit {activeLabel} in appraisal facts
                  <ChevronRight className="size-3.5" aria-hidden />
                </button>
              ) : null}
            </div>
          </div>
          <div className="rounded-[12px] border border-[#E4E9E6] bg-[#F7F9F8] px-3.5 py-2 text-right">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#68736C]">Score</p>
            <p className="mt-0.5 text-[18px] font-semibold tabular-nums text-[#073D2D]">
              {activeC?.score != null ? formatFraction(activeC.score) : '—'}
            </p>
            <p className="mt-0.5 text-[11px] text-[#9AA59E]">
              {activeC?.weight != null ? `Weight ${formatFraction(activeC.weight)}` : ''}
              {activeC?.minimum != null ? ` · Min ${formatFraction(activeC.minimum)}` : ''}
              {minimumHint(activeC) ? ` · ${minimumHint(activeC)}` : ''}
            </p>
          </div>
        </div>

        {activeDrivers.length ? (
          <ul className="mt-4 grid gap-2 border-t border-[#EEF2F0] pt-4 sm:grid-cols-2 lg:grid-cols-3">
            {activeDrivers.map((driver, driverIndex) => {
              const copy = plainDriverCopy(driver, result?.figures)
              return (
                <li
                  key={driver.code || driver.label || driverIndex}
                  className="rounded-[12px] border border-[#E4E9E6] bg-[#FAFBFA] px-3.5 py-2.5"
                >
                  <p className="text-[13px] font-semibold text-[#111814]">{scoringText(copy.title)}</p>
                  {driver.cost != null || driver.shareLost != null ? (
                    <p className="mt-0.5 text-[12px] text-[#68736C]">
                      Score impact {formatFraction(driver.cost ?? driver.shareLost)}
                    </p>
                  ) : null}
                  {copy.body ? (
                    <p className="mt-1 text-[12.5px] leading-relaxed text-[#5C6B64]">{scoringText(copy.body)}</p>
                  ) : null}
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="mt-4 border-t border-[#EEF2F0] pt-4 text-[13.5px] text-[#68736C]">
            No extra factors listed for this component. Review the appraisal answers if the score looks
            unexpected.
          </p>
        )}
      </div>

      <UnansweredQuestions
        result={result}
        onReviewFacts={onReviewFacts}
        onJumpToInput={onReviewFacts}
      />
    </div>
  )
}
