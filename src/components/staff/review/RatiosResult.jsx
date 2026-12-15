import { enumLabel } from '../../../utils/displayLabels.js'
import { useState } from 'react'
import { formatDateTime } from '../../../utils/money'
import { Alert, Card } from '../../portal/ui'
import {
  scoringText,
  scoreExplanation,
  ADVISORY_LINE,
  C_KEYS,
  FIGURE_LABELS,
  RECOMMENDATION_LABELS,
  componentFor,
  formatFigure,
  formatFraction,
  plainDriverCopy,
  questionForInput,
  resolveAppraisalJumpPath,
} from './ratiosForm'

const RECOMMENDATION_TONES = {
  DENY: 'bg-[#FDECEC] text-[#B42318] border-[#F0C7C3]',
  NOT_RECOMMENDED: 'bg-[#FDECEC] text-[#B42318] border-[#F0C7C3]',
  INCOMPLETE: 'bg-[#FFF8E8] text-[#7A5B00] border-[#F3D9A4]',
  REVIEW: 'bg-[#F3F8FF] text-[#1849A9] border-[#D6E4F5]',
  RECOMMEND: 'bg-[#E9F8EF] text-[#0F6B4F] border-[#CDEAD9]',
}

const C_STATUS_TONES = {
  SCORED: 'bg-[#E9F8EF] text-[#0F6B4F]',
  DENY: 'bg-[#FDECEC] text-[#B42318]',
  INCOMPLETE: 'bg-[#FFF4D6] text-[#7A5B00]',
  NOT_REQUIRED: 'bg-[#EEF3F0] text-[#3D4A44]',
}

function Pill({ className, children }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-[12px] font-semibold ${className}`}>
      {children}
    </span>
  )
}

function ReasonList({ title, items, tone }) {
  if (!items.length) return null
  return (
    <Card>
      <h3 className="text-[15px] font-semibold">{title}</h3>
      <ul className="mt-3 space-y-3">
        {items.map((item, index) => (
          <li key={`${item.code}-${index}`} className={`rounded-[12px] border p-3 ${tone}`}>
            <p className="text-[14px] font-semibold">
              {scoringText(item.title || item.code)}
              {item.category ? (
                <span className="ml-2 text-[11.5px] font-medium uppercase tracking-[0.06em] opacity-80">
                  {item.category}
                </span>
              ) : null}
            </p>
            {item.explanation ? <p className="mt-1 text-[13.5px] leading-relaxed">{scoringText(item.explanation)}</p> : null}
            {item.nextStep ? (
              <p className="mt-1.5 text-[13px] leading-relaxed">
                <span className="font-semibold">Next step: </span>
                {item.nextStep}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </Card>
  )
}

function scoreToneClass(c) {
  if (!c || c.score == null || Number.isNaN(Number(c.score))) {
    if (c?.meetsMinimum === false || String(c?.status || '').toUpperCase() === 'INCOMPLETE') {
      return 'text-[#B42318]'
    }
    return 'text-[#111814]'
  }
  if (c.meetsMinimum === false) return 'text-[#B42318]'
  const score = Number(c.score)
  const min = c.minimum != null && Number.isFinite(Number(c.minimum)) ? Number(c.minimum) : 0.5
  const strongAt = min + (1 - Math.min(min, 1)) * 0.5
  if (score >= strongAt) return 'text-[#0F6B4F]'
  if (c.meetsMinimum === true || score >= min) return 'text-[#7A5B00]'
  return 'text-[#B42318]'
}

function CCard({ c, component, isCollateral, figures, onJumpToInput }) {
  const [open, setOpen] = useState(false)
  if (!c) return null
  const items = Array.isArray(c.items) ? c.items : []
  const missing = Array.isArray(c.missingInputs) ? c.missingInputs : []
  const drivers = Array.isArray(component?.drivers) ? component.drivers : []
  const showScore = c.score !== null && c.score !== undefined
  const borderTone =
    c.meetsMinimum === false || String(c.status || '').toUpperCase() === 'INCOMPLETE'
      ? 'border-[#F0C7C3]'
      : c.meetsMinimum === true
        ? 'border-[#F3D9A4]'
        : 'border-[#E4E9E6]'
  return (
    <div className={`rounded-[16px] border bg-white p-4 ${borderTone}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="text-[14.5px] font-semibold text-[#073D2D]">{scoringText(c.name || component?.title)}</p>
        <Pill
          className={
            c.meetsMinimum === false
              ? 'bg-[#FDECEC] text-[#B42318]'
              : C_STATUS_TONES[c.status] || 'bg-[#EEF3F0] text-[#3D4A44]'
          }
        >
          {enumLabel(c.status)}
        </Pill>
      </div>
      <p className={`mt-2 text-[24px] font-semibold tracking-[-0.03em] tabular-nums ${scoreToneClass(c)}`}>
        {showScore ? formatFraction(c.score) : '—'}
      </p>
      <p className="mt-0.5 text-[12.5px] text-[#68736C]">
        Minimum {formatFraction(c.minimum)}
        {c.meetsMinimum === true ? ' · meets minimum (caution)' : ''}
        {c.meetsMinimum === false ? ' · below minimum' : ''}
        {isCollateral ? ' · not part of the total score' : c.weight != null ? ` · weight ${formatFraction(c.weight)}` : ''}
      </p>
      {missing.length ? (
        <div className="mt-3 rounded-[10px] bg-[#FFF8E8] px-3 py-2 text-[12.5px] text-[#7A5B00]">
          <p className="font-semibold">Still needed</p>
          <ul className="mt-1 space-y-1">
            {missing.map((name) =>
              onJumpToInput ? (
                <li key={name}>
                  <button
                    type="button"
                    className="text-left font-medium text-[#B42318] underline-offset-2 hover:underline"
                    onClick={() => onJumpToInput(resolveAppraisalJumpPath(name) || name)}
                  >
                    {questionForInput(name)}
                  </button>
                </li>
              ) : (
                <li key={name} className="list-disc ml-4">
                  {questionForInput(name)}
                </li>
              ),
            )}
          </ul>
        </div>
      ) : null}
      {component?.summary ? (
        <p className="mt-3 text-[12.5px] leading-relaxed text-[#3D4A44]">{scoringText(component.summary)}</p>
      ) : component?.measures ? (
        <p className="mt-3 text-[12.5px] leading-relaxed text-[#68736C]">{component.measures}</p>
      ) : null}
      {drivers.length ? (
        <ul className="mt-2 space-y-1.5 text-[12px] leading-relaxed text-[#5C6B64]">
          {drivers.slice(0, 3).map((driver, index) => {
            const copy = plainDriverCopy(driver, figures)
            return (
              <li key={driver.code || driver.label || index} className="rounded-[8px] bg-[#F7F9F8] px-2.5 py-1.5">
                <span className="font-medium text-[#3D4A44]">{scoringText(copy.title)}</span>
                {driver.cost != null || driver.shareLost != null ? (
                  <span className="text-[#9AA59E]">
                    {' '}
                    · score impact {formatFraction(driver.cost ?? driver.shareLost)}
                  </span>
                ) : null}
                {copy.body ? <span className="mt-0.5 block text-[#68736C]">{scoringText(copy.body)}</span> : null}
              </li>
            )
          })}
        </ul>
      ) : null}
      {component?.nextStep ? (
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#3D4A44]">
          <span className="font-semibold">Next step: </span>
          {component.nextStep}
        </p>
      ) : null}
      {items.length ? (
        <div className="mt-3">
          <button
            type="button"
            className="text-[12.5px] font-semibold text-[#0F6B4F]"
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? 'Hide items' : `Show ${items.length} item${items.length === 1 ? '' : 's'}`}
          </button>
          {open ? (
            <table className="mt-2 w-full text-left text-[12.5px]">
              <thead className="text-[#68736C]">
                <tr>
                  <th className="py-1 pr-2 font-medium">Input</th>
                  <th className="py-1 pr-2 font-medium">Value</th>
                  <th className="py-1 text-right font-medium">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2EF]">
                {items.map((item, index) => (
                  <tr key={`${item.input}-${index}`} className={item.deny ? 'text-[#B42318]' : ''}>
                    <td className="py-1.5 pr-2">{scoringText(item.input)}</td>
                    <td className="py-1.5 pr-2">{scoringText(item.value ?? '—')}</td>
                    <td className="py-1.5 text-right tabular-nums">
                      {item.points ?? '—'}
                      {item.deny ? ' · deny' : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

/**
 * Renders one stored RATIOS result (`RatiosResultResponse`) exactly as returned by the server.
 */
export default function RatiosResult({
  response,
  stale = false,
  historical = false,
  evaluatorLabel,
  onJumpToInput,
}) {
  const [figuresOpen, setFiguresOpen] = useState(false)
  const result = response?.result
  if (!result) return null

  const explanations = response.explanations || null
  const recommendation = result.recommendation
  const recommendationTitle = explanations?.recommendation?.title || RECOMMENDATION_LABELS[recommendation] || recommendation
  const showTotal = result.totalScore !== null && result.totalScore !== undefined
  const lines = Array.isArray(result.explanation) ? result.explanation : []
  const evidence = lines.filter((line) => line !== ADVISORY_LINE)
  const figures = result.figures && typeof result.figures === 'object' ? Object.entries(result.figures) : []

  const denyReasons = explanations
    ? explanations.denyReasons || []
    : (result.denyReasons || []).map((code) => ({ code }))
  const riskFactors = explanations
    ? explanations.riskFactors || []
    : (result.riskFactors || []).map((code) => ({ code }))

  return (
    <div className="space-y-4">
      <p className="font-semibold">{scoreExplanation(response)}</p>
      {historical ? (
        <Alert tone="info">
          Viewing a stored result from {formatDateTime(response.evaluatedAt)}. It is not the latest evaluation.
        </Alert>
      ) : null}
      {stale ? (
        <Alert tone="warning">
          The appraisal inputs were saved after this evaluation. Run the analysis again to refresh the scores.
        </Alert>
      ) : null}
      {Array.isArray(result.caps) && result.caps.length ? (
        <Alert tone="warning">
          <p className="font-semibold">Grade or recommendation capped</p>
          <p className="mt-1">
            The total score is unchanged. Serious arrears rules limited the grade and/or recommendation.
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {result.caps.map((cap, index) => (
              <li key={cap.code || cap.title || index}>
                {scoringText(cap.title || cap.code || 'Cap applied')}
                {cap.explanation || cap.message ? ` — ${cap.explanation || cap.message}` : ''}
              </li>
            ))}
          </ul>
        </Alert>
      ) : null}

      <Card>
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0F6B4F]">
              Suggested outcome
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Pill className={`border ${RECOMMENDATION_TONES[recommendation] || 'bg-[#EEF3F0] text-[#3D4A44]'}`}>
                {scoringText(recommendationTitle)}
              </Pill>
              {result.grade ? (
                <Pill className="bg-[#073D2D] text-white">
                  Grade {result.grade}
                  {result.gradeLabel ? ` · ${result.gradeLabel}` : ''}
                </Pill>
              ) : null}
            </div>
            {explanations?.recommendation?.explanation ? (
              <p className="mt-3 max-w-[620px] text-[13.5px] leading-relaxed text-[#3D4A44]">
                {scoringText(explanations.recommendation.explanation)}
              </p>
            ) : null}
            {explanations?.recommendation?.nextStep ? (
              <p className="mt-1.5 max-w-[620px] text-[13px] leading-relaxed text-[#3D4A44]">
                <span className="font-semibold">Next step: </span>
                {scoringText(explanations.recommendation.nextStep)}
              </p>
            ) : null}
          </div>
          {showTotal ? (
            <div className="rounded-[16px] bg-[#F4F8F6] px-5 py-4 text-left md:text-right">
              <p className="text-[12px] uppercase tracking-[0.08em] text-[#68736C]">Total score</p>
              <p className="mt-1 text-[34px] font-semibold tracking-[-0.04em] tabular-nums text-[#073D2D]">
                {formatFraction(result.totalScore)}
              </p>
            </div>
          ) : <p>Total score — {scoreExplanation(response)}</p>}
        </div>
        <p className="mt-4 text-[12.5px] text-[#68736C]">
          Evaluated {formatDateTime(response.evaluatedAt)}
          {evaluatorLabel ? ` by ${evaluatorLabel}` : ''}
          {result.collateralEvaluation ? ` · Collateral: ${result.collateralEvaluation}` : ''}
        </p>
        <p className="mt-3 rounded-[12px] border border-[#E4E9E6] bg-[#FAFBFA] px-3 py-2 text-[13px] font-semibold text-[#073D2D]">
          {ADVISORY_LINE}
        </p>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {C_KEYS.map((key, index) => (
          <CCard
            key={key}
            c={result[key]}
            component={componentFor(explanations, index)}
            isCollateral={key === 'collateral'}
            figures={result.figures}
            onJumpToInput={onJumpToInput}
          />
        ))}
      </div>

      <ReasonList title="Deny reasons" items={denyReasons} tone="border-[#F0C7C3] bg-[#FDECEC] text-[#7A1F17]" />
      <ReasonList title="Risk factors" items={riskFactors} tone="border-[#F0C7C3] bg-[#FDECEC] text-[#B42318]" />

      {evidence.length ? (
        <Card>
          <h3 className="text-[15px] font-semibold">Scoring evidence</h3>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[13.5px] leading-relaxed text-[#3D4A44]">
            {evidence.map((line, index) => (
              <li key={index}>{scoringText(line)}</li>
            ))}
          </ol>
        </Card>
      ) : null}

      {figures.length ? (
        <Card>
          <button
            type="button"
            className="text-[14px] font-semibold text-[#0F6B4F]"
            aria-expanded={figuresOpen}
            onClick={() => setFiguresOpen((value) => !value)}
          >
            {figuresOpen ? 'Hide financial figures' : 'Show financial figures'}
          </button>
          {figuresOpen ? (
            <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {figures.map(([key, value]) => (
                <div key={key}>
                  <dt className="text-[12px] uppercase tracking-[0.06em] text-[#68736C]">{FIGURE_LABELS[key] || enumLabel(key)}</dt>
                  <dd className="mt-0.5 text-[14px] font-medium tabular-nums">{formatFigure(key, value)}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </Card>
      ) : null}

      <p className="text-[12px] leading-relaxed text-[#9AA59E]">
        {explanations?.dictionaryStatus === 'DRAFT' ? ' · Explanation wording pending approval' : ''}
      </p>
    </div>
  )
}
