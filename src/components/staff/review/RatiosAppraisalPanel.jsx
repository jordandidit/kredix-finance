import { compareDeclaredVsScoring } from '../../../utils/affordability.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { formatDateTime } from '../../../utils/money'
import {
  evaluateRatios,
  getRatiosAppraisal,
  getRatiosPrefill,
  listRatiosResults,
  saveRatiosInputs,
} from '../../../services/ratiosService'
import { Alert, Card, Field, LoadingScreen, PrimaryButton, SecondaryButton, inputClass } from '../../portal/ui'
import { LocalActionFeedback } from './ActionFeedback'
import { PRODUCT_TYPE_LABELS } from '../../../constants/lending'
import RatiosResult from './RatiosResult'
import {
  scoringInstallment,
  scoringText,
  AMOUNT_GROUPS,
  ENUM_OPTIONS,
  FIELD_LABELS,
  GUARANTOR_FINANCE_FIELDS,
  GUARANTOR_FINANCE_LABELS,
  HOUSEHOLD_AGE_BANDS,
  HOUSEHOLD_COUNT_GUIDE,
  HOUSEHOLD_HELP_TEXT,
  HOUSEHOLD_SEX_OPTIONS,
  MAX_GUARANTORS,
  RATIOS_PILOT_PRODUCTS,
  RECOMMENDATION_LABELS,
  canonicalizeRatiosProduct,
  describeRatiosError,
  diffInputPaths,
  formFromInputs,
  formatFraction,
  formatWholeRwf,
  inputsFromForm,
  isAppraisalSectionIncomplete,
  isRatiosEditableStatus,
  isResultStale,
  labelForPath,
  newGuarantorForm,
  newHouseholdMemberForm,
  ratiosFormWarnings,
  resolveAppraisalJumpPath,
  saveThenEvaluate,
  validateRatiosForm,
} from './ratiosForm'

const MISSING_FIELD_CLASS = 'border-[#E5A39D] bg-[#FDECEC] ring-1 ring-[#F0C7C3]'

const LOCK_KINDS = new Set(['disabled', 'rulesNotApproved', 'notAppraisable', 'productNotInPilot', 'forbidden', 'notFound'])

function asList(value) {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.content)) return value.content
  return []
}

function FieldError({ message }) {
  if (!message) return null
  return <span className="mt-1 block text-[12.5px] text-[#B42318]">{message}</span>
}

function AmountInput({ label, value, onChange, error, hint, fieldKey, missing }) {
  const showMissing = Boolean(missing) && (value == null || value === '')
  return (
    <Field label={label} hint={hint}>
      <input
        className={`${inputClass} ${error || showMissing ? MISSING_FIELD_CLASS : ''}`}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={value}
        placeholder="Not answered"
        data-ratios-field={fieldKey || undefined}
        aria-invalid={Boolean(error || showMissing)}
        onChange={(event) => onChange(event.target.value)}
      />
      <FieldError message={error} />
    </Field>
  )
}

function EnumSelect({ name, value, onChange, error, missing }) {
  const options = ENUM_OPTIONS[name] || []
  const showMissing = Boolean(missing) && (value == null || value === '')
  return (
    <Field label={FIELD_LABELS[name] || name}>
      <select
        className={`${inputClass} ${error || showMissing ? MISSING_FIELD_CLASS : ''}`}
        value={value}
        data-ratios-field={name}
        aria-invalid={Boolean(error || showMissing)}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Not answered</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <FieldError message={error} />
    </Field>
  )
}

function TriStateSelect({ label, value, onChange, fieldKey, missing }) {
  const showMissing = Boolean(missing) && (value == null || value === '')
  return (
    <Field label={label}>
      <select
        className={`${inputClass} ${showMissing ? MISSING_FIELD_CLASS : ''}`}
        value={value}
        data-ratios-field={fieldKey || undefined}
        aria-invalid={showMissing}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Not answered</option>
        <option value="true">Yes</option>
        <option value="false">No</option>
      </select>
    </Field>
  )
}

function Section({ title, description, children, sectionKey, incomplete = false }) {
  return (
    <div
      data-ratios-section={sectionKey || undefined}
      className={sectionKey ? 'scroll-mt-24 rounded-[18px]' : undefined}
    >
      <Card
        className={
          incomplete ? '!border-[#EF4444] ring-1 ring-[#F0C7C3] bg-[#FFFBFB]' : undefined
        }
      >
        <h3 className="text-[15px] font-semibold text-[#073D2D]">{title}</h3>
        {description ? <p className="mt-1 text-[13px] leading-relaxed text-[#68736C]">{description}</p> : null}
        <div className="mt-4 grid gap-4 md:grid-cols-2">{children}</div>
      </Card>
    </div>
  )
}

/**
 * Staff-only RATIOS 5 Cs appraisal (advisory). Never rendered on borrower routes.
 * Nothing here is persisted in browser storage; it lives only in component state.
 */
function escapeFieldSelector(path) {
  return CSS.escape ? CSS.escape(path) : String(path).replace(/[^a-zA-Z0-9_-]/g, '\\$&')
}

function highlightRatiosTarget(el, { tone = 'missing' } = {}) {
  if (!el) return
  const ring =
    tone === 'section'
      ? ['ring-2', 'ring-[#0F6B4F]', 'ring-offset-2']
      : ['ring-2', 'ring-[#EF4444]', 'ring-offset-2', 'border-[#E5A39D]']
  el.classList.add(...ring)
  window.setTimeout(() => {
    el.classList.remove(...ring)
  }, 1600)
}

/** Scroll/focus an appraisal control (`data-ratios-field`) or C section (`section.capacity`). */
export function focusRatiosField(path) {
  const resolved = resolveAppraisalJumpPath(path) || String(path || '').trim()
  if (!resolved) return false

  if (resolved.startsWith('section.')) {
    const key = resolved.slice('section.'.length)
    const el = document.querySelector(`[data-ratios-section="${escapeFieldSelector(key)}"]`)
    if (!el) return false
    el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    const focusable = el.querySelector?.(
      'input:not([type="hidden"]), select, textarea, button:not([disabled])',
    )
    if (focusable && typeof focusable.focus === 'function') {
      try {
        focusable.focus({ preventScroll: true })
      } catch {
        focusable.focus()
      }
    }
    highlightRatiosTarget(el, { tone: 'section' })
    return true
  }

  const candidates = [resolved, String(path || '').trim()].filter(Boolean)
  // Household headcount maps to the composition editor.
  if (resolved === 'householdMembers' || resolved === 'householdComposition') {
    candidates.push('householdComposition.0.ageBand', 'householdComposition')
  }
  // Capital aggregate → first asset line as a concrete control.
  if (resolved === 'section.capital') {
    candidates.push('assets.cashAndDeposits')
  }
  let el = null
  for (const candidate of [...new Set(candidates)]) {
    el = document.querySelector(`[data-ratios-field="${escapeFieldSelector(candidate)}"]`)
    if (el) break
  }
  if (!el) return false
  el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  const focusable =
    typeof el.focus === 'function' && !['DIV', 'SECTION', 'SPAN'].includes(el.tagName)
      ? el
      : el.querySelector?.('input, select, textarea, button')
  if (focusable && typeof focusable.focus === 'function') {
    try {
      focusable.focus({ preventScroll: true })
    } catch {
      focusable.focus()
    }
  }
  highlightRatiosTarget(el, { tone: 'missing' })
  return true
}

function scrollToFirstFieldError(errors) {
  const paths = Object.keys(errors || {})
  if (!paths.length) return
  focusRatiosField(paths[0])
}

export default function RatiosAppraisalPanel({
  loanId,
  application,
  loanStatus,
  productType,
  currentUserId,
  mode = 'full',
  onAppraisalChange,
  onAnalysisComplete,
  jumpToField = null,
  onJumpHandled,
  missingFields = null,
}) {
  const inputsOnly = mode === 'inputs'
  const missingSet = useMemo(() => {
    if (!missingFields) return new Set()
    if (missingFields instanceof Set) return missingFields
    return new Set(Array.isArray(missingFields) ? missingFields : [...missingFields])
  }, [missingFields])
  const isMissing = (path) => missingSet.has(path)
  const [loading, setLoading] = useState(true)
  const [view, setView] = useState(null)
  const [prefill, setPrefill] = useState(null)
  const [history, setHistory] = useState([])
  const [form, setForm] = useState(() => formFromInputs(null))
  const [baseInputs, setBaseInputs] = useState(null)
  const [lock, setLock] = useState(null)
  const [banner, setBanner] = useState(null)
  const [actionFeedback, setActionFeedback] = useState(null)
  const [fieldErrors, setFieldErrors] = useState({})
  const [serverFieldErrors, setServerFieldErrors] = useState([])
  const [conflict, setConflict] = useState(null)
  const [busy, setBusy] = useState('')
  const [selectedResultId, setSelectedResultId] = useState(null)
  const resultRef = useRef(null)
  const aliveRef = useRef(true)
  const actionKeyRef = useRef('')

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
    }
  }, [])

  useEffect(() => {
    let alive = true
    setLoading(true)

    async function boot() {
      try {
        const nextView = await getRatiosAppraisal(loanId)
        if (!alive) return
        setView(nextView)
        setBaseInputs(nextView?.inputs ?? null)
        setForm(formFromInputs(nextView?.inputs ?? null, { productType }))

        const historyRequest = inputsOnly ? Promise.resolve(null) : listRatiosResults(loanId).catch(() => null)
        const canPrefill =
          !nextView?.inputs &&
          nextView?.pilotEnabled === true &&
          isRatiosEditableStatus(loanStatus)
        if (canPrefill) {
          try {
            const suggestion = await getRatiosPrefill(loanId)
            if (!alive) return
            setPrefill(suggestion)
            setBaseInputs(suggestion?.inputs ?? null)
            setForm(formFromInputs(suggestion?.inputs ?? null, { productType }))
          } catch (error) {
            if (!alive) return
            const described = describeRatiosError(error)
            if (LOCK_KINDS.has(described.kind)) setLock(described)
            else setBanner({ tone: 'warning', message: `Prefill unavailable: ${described.message}` })
          }
        }
        const results = await historyRequest
        if (alive && results) setHistory(asList(results))
      } catch (error) {
        if (!alive) return
        const described = describeRatiosError(error)
        setLock(described)
      } finally {
        if (alive) setLoading(false)
      }
    }

    boot()
    return () => {
      alive = false
    }
  }, [loanId, inputsOnly, loanStatus, productType])

  const currentInputs = useMemo(
    () => inputsFromForm(form, baseInputs, { productType }),
    [form, baseInputs, productType],
  )
  const savedInputs = view?.inputs ?? null
  const hasSaved = Boolean(savedInputs)
  const dirty = useMemo(
    () => (hasSaved ? diffInputPaths(currentInputs, savedInputs).length > 0 : true),
    [currentInputs, savedInputs, hasSaved],
  )
  const warnings = useMemo(() => ratiosFormWarnings(form), [form])

  const readOnlyReason = (() => {
    if (lock?.kind === 'productNotInPilot') {
      const label = PRODUCT_TYPE_LABELS[productType] || productType || 'This product'
      return `${label} loans do not support credit scoring. Scoring covers Asset Finance, Finance Lease, Factoring, Mortgage finance, Money Lending and Pawnshop.`
    }
    if (lock) return lock.message
    if (!view) return null
    if (view.pilotEnabled !== true) return 'Credit scoring is unavailable for this product right now. Past results remain visible.'
    if (!isRatiosEditableStatus(loanStatus)) {
      return 'Editing is only possible while the loan is Pending or Awaiting borrower information. History is read-only.'
    }
    return null
  })()
  const editable = Boolean(view) && !readOnlyReason

  const latest = view?.latestResult ?? null
  const selected = selectedResultId ? history.find((row) => row.id === selectedResultId) || null : null
  const displayed = selected || latest
  const isHistorical = Boolean(selected && latest && selected.id !== latest.id)
  const stale = !isHistorical && isResultStale(view, displayed)

  const evaluatorLabel = (id) => {
    if (!id) return null
    if (currentUserId && id === currentUserId) return 'you'
    return `officer ${String(id).slice(0, 8)}`
  }

  const refreshHistory = async () => {
    try {
      const results = await listRatiosResults(loanId)
      if (aliveRef.current) setHistory(asList(results))
    } catch {
      // History is optional; the latest result is already on screen.
    }
  }

  const applyServerFailure = (error, context) => {
    const described = describeRatiosError(error)
    if (LOCK_KINDS.has(described.kind)) {
      setLock(described)
      return described
    }
    if (described.kind === 'invalid') {
      setServerFieldErrors(described.fieldErrors)
      const mapped = {}
      for (const line of described.fieldErrors || []) {
        const match = /^([\w.]+)\s*:\s*(.+)$/.exec(String(line))
        if (match) mapped[match[1]] = match[2]
      }
      if (Object.keys(mapped).length) {
        setFieldErrors((current) => ({ ...current, ...mapped }))
        requestAnimationFrame(() => scrollToFirstFieldError(mapped))
      } else {
        requestAnimationFrame(() => {
          document.querySelector('[data-ratios-server-errors]')?.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
          })
        })
      }
    }
    const text = context ? `${context}: ${described.message}` : described.message
    setActionFeedback({
      action: actionKeyRef.current || 'saveEvaluate',
      tone: 'error',
      text,
    })
    return described
  }

  const submit = async () => {
    const errors = validateRatiosForm(form, { productType })
    setFieldErrors(errors)
    setServerFieldErrors([])
    if (Object.keys(errors).length) {
      actionKeyRef.current = 'saveEvaluate'
      setActionFeedback({
        action: 'saveEvaluate',
        tone: 'error',
        text: 'Fix the highlighted fields before saving.',
      })
      requestAnimationFrame(() => scrollToFirstFieldError(errors))
      return
    }
    setBusy('saveEvaluate')
    actionKeyRef.current = 'saveEvaluate'
    setActionFeedback(null)
    try {
      const outcome = await saveThenEvaluate({
        save: (body) => saveRatiosInputs(loanId, body),
        evaluate: () => evaluateRatios(loanId),
        version: hasSaved ? view.version : null,
        inputs: currentInputs,
        evaluateAfter: true,
      })
      if (!aliveRef.current) return
      const saved = outcome.saved
      setView(saved)
      setBaseInputs(saved?.inputs ?? null)
      setForm(formFromInputs(saved?.inputs ?? null, { productType }))
      setConflict(null)

      if (outcome.evaluated) {
        const nextView = { ...(saved || {}), latestResult: outcome.evaluated }
        setView((current) => ({ ...(current || saved), latestResult: outcome.evaluated }))
        setSelectedResultId(null)
        setActionFeedback({
          action: 'saveEvaluate',
          tone: 'success',
          text: 'Inputs saved and analysis completed.',
        })
        onAppraisalChange?.(nextView)
        onAnalysisComplete?.(nextView)
        if (!inputsOnly) {
          await refreshHistory()
          requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
        }
      } else if (outcome.evaluateError) {
        applyServerFailure(outcome.evaluateError, 'Inputs saved, but the analysis did not run')
      } else {
        setActionFeedback({
          action: 'saveEvaluate',
          tone: 'success',
          text: `Inputs saved (version ${saved?.version ?? '—'}).`,
        })
        onAppraisalChange?.(saved)
      }
    } catch (error) {
      if (!aliveRef.current) return
      const described = describeRatiosError(error)
      if (described.kind === 'conflict') {
        try {
          const server = await getRatiosAppraisal(loanId)
          if (!aliveRef.current) return
          setConflict({ server, paths: diffInputPaths(currentInputs, server?.inputs ?? null) })
          setActionFeedback({ action: 'saveEvaluate', tone: 'warning', text: described.message })
        } catch (reloadError) {
          applyServerFailure(reloadError, 'Could not reload the saved copy')
        }
      } else {
        applyServerFailure(error)
      }
    } finally {
      if (aliveRef.current) setBusy('')
    }
  }

  const evaluateOnly = async () => {
    setBusy('evaluate')
    actionKeyRef.current = 'evaluate'
    setActionFeedback(null)
    try {
      const evaluated = await evaluateRatios(loanId)
      if (!aliveRef.current) return
      const nextView = { ...view, latestResult: evaluated }
      setView(nextView)
      onAppraisalChange?.(nextView)
      setSelectedResultId(null)
      setActionFeedback({
        action: 'evaluate',
        tone: 'success',
        text: 'Analysis re-run from saved inputs (for example after collateral changes).',
      })
      if (!inputsOnly) {
        await refreshHistory()
        requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
      }
    } catch (error) {
      if (aliveRef.current) applyServerFailure(error)
    } finally {
      if (aliveRef.current) setBusy('')
    }
  }

  const keepMyEdits = () => {
    if (!conflict) return
    setView(conflict.server)
    setBaseInputs(conflict.server?.inputs ?? null)
    setConflict(null)
    setBanner({
      tone: 'info',
      message: `Your edits are kept. Saving now replaces version ${conflict.server?.version ?? '—'} saved by the other officer.`,
    })
  }

  const loadServerValues = () => {
    if (!conflict) return
    setView(conflict.server)
    setBaseInputs(conflict.server?.inputs ?? null)
    setForm(formFromInputs(conflict.server?.inputs ?? null, { productType }))
    setFieldErrors({})
    setConflict(null)
    setBanner({ tone: 'info', message: 'Loaded the latest saved values. Your previous edits were discarded.' })
  }

  const setTop = (key) => (value) => setForm((current) => ({ ...current, [key]: value }))
  const setGroup = (group, key) => (value) =>
    setForm((current) => ({ ...current, [group]: { ...current[group], [key]: value } }))
  const setGuarantor = (index, patch) =>
    setForm((current) => ({
      ...current,
      guarantors: current.guarantors.map((row, i) => (i === index ? patch(row) : row)),
    }))
  const setHouseholdMember = (index, patch) =>
    setForm((current) => ({
      ...current,
      householdComposition: (current.householdComposition || []).map((row, i) =>
        i === index ? { ...row, ...patch } : row,
      ),
    }))

  // Must run before any conditional return — otherwise opening appraisal facts crashes
  // (Rendered more hooks than during the previous render) once loading finishes.
  useEffect(() => {
    if (!productType || !form.ratiosProduct) return
    const canonical = canonicalizeRatiosProduct(form.ratiosProduct, productType)
    if (canonical && canonical !== form.ratiosProduct) {
      setForm((current) => ({ ...current, ratiosProduct: canonical }))
    }
  }, [productType, form.ratiosProduct])

  useEffect(() => {
    if (loading || !jumpToField) return
    const path = jumpToField
    let cleared = false
    const finish = (ok) => {
      if (cleared) return
      cleared = true
      if (ok) onJumpHandled?.()
      else onJumpHandled?.()
    }
    const tryFocus = () => focusRatiosField(path)
    if (tryFocus()) {
      finish(true)
      return undefined
    }
    const timers = [50, 150, 350, 700].map((ms) =>
      window.setTimeout(() => {
        if (cleared) return
        if (tryFocus()) finish(true)
        else if (ms === 700) finish(false)
      }, ms),
    )
    return () => {
      cleared = true
      timers.forEach((id) => window.clearTimeout(id))
    }
  }, [loading, jumpToField, onJumpHandled])

  if (loading) return <LoadingScreen label="Loading credit scoring" />

  if (lock && (lock.kind === 'forbidden' || lock.kind === 'notFound') && !view) {
    return <Alert tone={lock.kind === 'forbidden' ? 'warning' : 'error'}>{lock.message}</Alert>
  }

  const productOptions = RATIOS_PILOT_PRODUCTS[productType] || []
  const selectedProduct = canonicalizeRatiosProduct(form.ratiosProduct, productType)
  const busyAny = Boolean(busy)

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold">Credit scoring</h2>
            <p className="mt-1 max-w-[680px] text-[13.5px] leading-relaxed text-[#68736C]">
              Enter appraisal facts to get an advisory score. It supports your judgment — it does not approve,
              reject, or disburse the loan.
            </p>
          </div>
          <span
            className={`inline-flex rounded-full px-2.5 py-1 text-[12px] font-semibold ${
              view?.pilotEnabled ? 'bg-[#E9F8EF] text-[#0F6B4F]' : 'bg-[#EEF3F0] text-[#3D4A44]'
            }`}
          >
            {view?.pilotEnabled ? 'Scoring available' : 'Scoring unavailable'}
          </span>
        </div>
        <p className="mt-3 text-[12.5px] text-[#68736C]">
          {hasSaved
            ? `Saved version ${view.version ?? '—'} · ${formatDateTime(view.enteredAt)}${
                view.enteredBy ? ` by ${evaluatorLabel(view.enteredBy)}` : ''
              }`
            : 'No appraisal inputs saved yet.'}
        </p>
        {readOnlyReason ? (
          <div className="mt-3">
            <Alert tone="warning">{readOnlyReason}</Alert>
          </div>
        ) : null}
      </Card>

      {banner ? <Alert tone={banner.tone}>{banner.message}</Alert> : null}
      {serverFieldErrors.length ? (
        <div data-ratios-server-errors>
          <Alert tone="error">
            {`Check these fields:\n• ${serverFieldErrors.join('\n• ')}`}
          </Alert>
        </div>
      ) : null}

      {conflict ? (
        <Card className="border-[#F3D9A4]">
          <h3 className="text-[15px] font-semibold text-[#7A5B00]">Another officer saved changes</h3>
          <p className="mt-1 text-[13.5px] leading-relaxed text-[#3D4A44]">
            Version {conflict.server?.version ?? '—'} was saved {formatDateTime(conflict.server?.enteredAt)}
            {conflict.server?.enteredBy ? ` by ${evaluatorLabel(conflict.server.enteredBy)}` : ''}. Your unsaved edits
            are still in the form.
          </p>
          {conflict.paths.length ? (
            <div className="mt-3">
              <p className="text-[13px] font-semibold">Unsaved changes</p>
              <ul className="mt-1 grid gap-x-4 gap-y-0.5 text-[13px] text-[#3D4A44] sm:grid-cols-2">
                {conflict.paths.slice(0, 30).map((path) => (
                  <li key={path}>• {labelForPath(path)}</li>
                ))}
              </ul>
              {conflict.paths.length > 30 ? (
                <p className="mt-1 text-[12.5px] text-[#68736C]">…and {conflict.paths.length - 30} more.</p>
              ) : null}
            </div>
          ) : (
            <p className="mt-3 text-[13px] text-[#3D4A44]">Your form matches the saved copy.</p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <PrimaryButton onClick={keepMyEdits}>Keep my edits</PrimaryButton>
            <SecondaryButton onClick={loadServerValues}>Load saved values</SecondaryButton>
          </div>
        </Card>
      ) : null}

      {prefill ? (
        <Card>
          <h3 className="text-[15px] font-semibold">Estimated figures</h3>
          <p className="mt-1 text-[13px] text-[#68736C]">
            Instalment estimate at {prefill.monthlyRatePercent ?? '—'}% per month. This is not the loan’s offered
            rate and is recomputed at evaluation.
          </p>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              ['Requested principal', formatWholeRwf(prefill.loanAmount)],
              ['Estimated rate', prefill.monthlyRatePercent != null ? `${prefill.monthlyRatePercent}% / month` : '—'],
              ['Instalment', formatWholeRwf(scoringInstallment(view, prefill))],
              ['Total repayable', formatWholeRwf(prefill.totalRepayable)],
              ['Collateral forced-sale value', formatWholeRwf(prefill.collateralForcedSaleValue)],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-[12px] uppercase tracking-[0.06em] text-[#68736C]">{label}</dt>
                <dd className="mt-0.5 text-[15px] font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          {Array.isArray(prefill.notes) && prefill.notes.length ? (
            <ul className="mt-4 list-disc space-y-1 pl-5 text-[13px] leading-relaxed text-[#3D4A44]">
              {prefill.notes.map((note, index) => (
                <li key={index}>{scoringText(note)}</li>
              ))}
            </ul>
          ) : null}
        </Card>
      ) : null}

      {editable || hasSaved ? (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (editable) submit()
          }}
          noValidate
        >
          <fieldset disabled={!editable || busyAny} className="space-y-4">
            <legend className="sr-only">Credit scoring inputs</legend>

            <Section title="Loan" description="Loan amount and tenure come from the application; they are not entered here.">
              <Field
                label={FIELD_LABELS.ratiosProduct}
                hint={productOptions.length ? undefined : 'Enter the scoring product name for this loan.'}
                required
              >
                {productOptions.length ? (
                <select
                  className={inputClass}
                  data-ratios-field="ratiosProduct"
                  value={selectedProduct}
                  aria-invalid={Boolean(fieldErrors.ratiosProduct)}
                  onChange={(event) => {
                    const next = canonicalizeRatiosProduct(event.target.value, productType)
                    setTop('ratiosProduct')(next)
                  }}
                  required
                >
                  <option value="">Choose product</option>
                  {productOptions.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                  {selectedProduct &&
                  !productOptions.some((option) => option.toLowerCase() === selectedProduct.toLowerCase()) ? (
                    <option value={selectedProduct}>{selectedProduct}</option>
                  ) : null}
                </select>
                ) : (
                  <input
                    className={inputClass}
                    data-ratios-field="ratiosProduct"
                    maxLength={64}
                    value={form.ratiosProduct}
                    aria-invalid={Boolean(fieldErrors.ratiosProduct)}
                    onChange={(event) => setTop('ratiosProduct')(event.target.value)}
                  />
                )}
                <FieldError message={fieldErrors.ratiosProduct} />
              </Field>
              <EnumSelect
                name="loanType"
                value={form.loanType}
                onChange={setTop('loanType')}
                missing={isMissing('loanType')}
              />
            </Section>

            <Section
              sectionKey="character"
              title="Character"
              description="Stability, credit history and references."
              incomplete={isAppraisalSectionIncomplete('character', missingSet)}
            >
              <AmountInput
                label={FIELD_LABELS.residenceMonths}
                fieldKey="residenceMonths"
                value={form.residenceMonths}
                onChange={setTop('residenceMonths')}
                error={fieldErrors.residenceMonths}
                missing={isMissing('residenceMonths')}
                hint="Prefill uses whole years × 12, so under one year shows 0. Correct it if needed."
              />
              <EnumSelect
                name="employment"
                value={form.employment}
                onChange={setTop('employment')}
                missing={isMissing('employment')}
              />
              <AmountInput
                label={FIELD_LABELS.currentJobMonths}
                fieldKey="currentJobMonths"
                value={form.currentJobMonths}
                onChange={setTop('currentJobMonths')}
                error={fieldErrors.currentJobMonths}
                missing={isMissing('currentJobMonths')}
              />
              <TriStateSelect
                label={FIELD_LABELS.borrowedBefore}
                fieldKey="borrowedBefore"
                value={form.borrowedBefore}
                onChange={setTop('borrowedBefore')}
                missing={isMissing('borrowedBefore')}
              />
              <AmountInput
                label={FIELD_LABELS.worstDaysPastDue24Months}
                fieldKey="worstDaysPastDue24Months"
                value={form.worstDaysPastDue24Months}
                onChange={setTop('worstDaysPastDue24Months')}
                error={fieldErrors.worstDaysPastDue24Months}
                missing={isMissing('worstDaysPastDue24Months')}
                hint="Enter 0 if they borrowed and were never late. Not needed for first-time borrowers."
              />
              <EnumSelect
                name="bureauStatus"
                value={form.bureauStatus}
                onChange={setTop('bureauStatus')}
                missing={isMissing('bureauStatus')}
              />
              <EnumSelect
                name="references"
                value={form.references}
                onChange={setTop('references')}
                missing={isMissing('references')}
              />
              <EnumSelect
                name="statementActivity"
                value={form.statementActivity}
                onChange={setTop('statementActivity')}
                missing={isMissing('statementActivity')}
              />
              <div>
                <EnumSelect name="statementScope" value={form.statementScope}
                  onChange={setTop('statementScope')} error={fieldErrors.statementScope} />
                <p className="mt-1 text-xs text-[#68736C]">Optional · Identifies the statements rated for S3A_04 and S3B_03.</p>
              </div>
            </Section>

            <Section
              sectionKey="capital"
              title="Capital"
              description="Balances in RWF."
              incomplete={isAppraisalSectionIncomplete('capital', missingSet)}
            >
              {AMOUNT_GROUPS.assets.map((key) => (
                <AmountInput
                  key={`assets.${key}`}
                  fieldKey={`assets.${key}`}
                  label={`Assets · ${FIELD_LABELS[`assets.${key}`]}`}
                  value={form.assets[key]}
                  onChange={setGroup('assets', key)}
                  error={fieldErrors[`assets.${key}`]}
                  missing={isMissing(`assets.${key}`)}
                />
              ))}
              {AMOUNT_GROUPS.liabilities.map((key) => (
                <AmountInput
                  key={`liabilities.${key}`}
                  fieldKey={`liabilities.${key}`}
                  label={`Liabilities · ${FIELD_LABELS[`liabilities.${key}`]}`}
                  value={form.liabilities[key]}
                  onChange={setGroup('liabilities', key)}
                  error={fieldErrors[`liabilities.${key}`]}
                  missing={isMissing(`liabilities.${key}`)}
                />
              ))}
            </Section>

            <Section
              sectionKey="capacity"
              title="Capacity to pay"
              description="Monthly amounts in RWF."
              incomplete={isAppraisalSectionIncomplete('capacity', missingSet)}
            >
              {compareDeclaredVsScoring(application, currentInputs).map(message => (
                <Alert key={message} tone="warning">{message}</Alert>
              ))}
              {AMOUNT_GROUPS.income.map((key) => (
                <AmountInput
                  key={`income.${key}`}
                  fieldKey={`income.${key}`}
                  label={`Income · ${FIELD_LABELS[`income.${key}`]}`}
                  value={form.income[key]}
                  onChange={setGroup('income', key)}
                  error={fieldErrors[`income.${key}`]}
                  missing={isMissing(`income.${key}`)}
                />
              ))}
              <TriStateSelect
                label={FIELD_LABELS['income.spouseIncomeVerifiedWithConsent']}
                fieldKey="income.spouseIncomeVerifiedWithConsent"
                value={form.income.spouseIncomeVerifiedWithConsent}
                onChange={setGroup('income', 'spouseIncomeVerifiedWithConsent')}
                missing={isMissing('income.spouseIncomeVerifiedWithConsent')}
              />
              {AMOUNT_GROUPS.expenses.map((key) => (
                <AmountInput
                  key={`expenses.${key}`}
                  fieldKey={`expenses.${key}`}
                  label={`Expenses · ${FIELD_LABELS[`expenses.${key}`]}`}
                  value={form.expenses[key]}
                  onChange={setGroup('expenses', key)}
                  error={fieldErrors[`expenses.${key}`]}
                  missing={isMissing(`expenses.${key}`)}
                />
              ))}
              <div
                className={`md:col-span-2 space-y-3 rounded-[14px] border p-3 ${
                  isMissing('householdComposition') || isMissing('householdMembers')
                    ? 'border-[#F0C7C3] bg-[#FDECEC]'
                    : 'border-[#E4E9E6] bg-[#FAFBFA]'
                }`}
                data-ratios-field="householdComposition"
              >
                <div>
                  <p className="text-[13.5px] font-semibold text-[#073D2D]">{FIELD_LABELS.householdComposition}</p>
                  <p className="mt-0.5 text-[12.5px] text-[#68736C]">
                    {HOUSEHOLD_HELP_TEXT}
                  </p>
                  <p className="mt-0.5 text-[12.5px] text-[#68736C]">
                    Enter each person by age band and sex. Without this, Capacity (C3) cannot be scored.
                  </p>
                  <details className="mt-1.5 text-[12.5px] text-[#3D4A44]">
                    <summary className="cursor-pointer font-semibold text-[#0F6B4F]">Who to count?</summary>
                    <div className="mt-2 grid gap-3 sm:grid-cols-2">
                      <div>
                        <p className="font-semibold text-[#073D2D]">Count</p>
                        <ul className="mt-1 list-disc space-y-0.5 pl-5">
                          {HOUSEHOLD_COUNT_GUIDE.count.map((item) => (
                            <li key={item}>{item}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="font-semibold text-[#073D2D]">Do not count</p>
                        <ul className="mt-1 list-disc space-y-0.5 pl-5">
                          {HOUSEHOLD_COUNT_GUIDE.doNotCount.map((item) => (
                            <li key={item}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </details>
                </div>
                {(form.householdComposition || []).map((row, index) => (
                  <div key={`household-${index}`} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                    <Field label={`Member ${index + 1} · age band`}>
                      <select
                        className={inputClass}
                        value={row.ageBand}
                        data-ratios-field={`householdComposition.${index}.ageBand`}
                        aria-invalid={Boolean(fieldErrors[`householdComposition.${index}.ageBand`])}
                        onChange={(event) => setHouseholdMember(index, { ageBand: event.target.value })}
                      >
                        <option value="">Select…</option>
                        {HOUSEHOLD_AGE_BANDS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                      <FieldError message={fieldErrors[`householdComposition.${index}.ageBand`]} />
                    </Field>
                    <Field label="Sex">
                      <select
                        className={inputClass}
                        value={row.sex}
                        data-ratios-field={`householdComposition.${index}.sex`}
                        aria-invalid={Boolean(fieldErrors[`householdComposition.${index}.sex`])}
                        onChange={(event) => setHouseholdMember(index, { sex: event.target.value })}
                      >
                        <option value="">Select…</option>
                        {HOUSEHOLD_SEX_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                      <FieldError message={fieldErrors[`householdComposition.${index}.sex`]} />
                    </Field>
                    <div className="flex items-end pb-1">
                      <SecondaryButton
                        type="button"
                        onClick={() =>
                          setForm((current) => ({
                            ...current,
                            householdComposition: (current.householdComposition || []).filter((_, i) => i !== index),
                          }))
                        }
                      >
                        Remove
                      </SecondaryButton>
                    </div>
                  </div>
                ))}
                <SecondaryButton
                  type="button"
                  onClick={() =>
                    setForm((current) => ({
                      ...current,
                      householdComposition: [...(current.householdComposition || []), newHouseholdMemberForm()],
                    }))
                  }
                >
                  Add household member
                </SecondaryButton>
              </div>
            </Section>

            <Section
              sectionKey="conditions"
              title="Conditions"
              description="Sales, cash flow and market are needed only for a business loan or when business profit is over 30% of income."
              incomplete={isAppraisalSectionIncomplete('conditions', missingSet)}
            >
              <EnumSelect
                name="incomeStability"
                value={form.incomeStability}
                onChange={setTop('incomeStability')}
                missing={isMissing('incomeStability')}
              />
              <EnumSelect name="sales" value={form.sales} onChange={setTop('sales')} missing={isMissing('sales')} />
              <EnumSelect
                name="cashFlow"
                value={form.cashFlow}
                onChange={setTop('cashFlow')}
                missing={isMissing('cashFlow')}
              />
              <EnumSelect name="market" value={form.market} onChange={setTop('market')} missing={isMissing('market')} />
            </Section>

            <Section
              sectionKey="collateral"
              title="Collateral"
              description="Collateral value is the sum of forced-sale values on accepted collateral assessments. Collateral is not part of the total score."
              incomplete={isAppraisalSectionIncomplete('collateral', missingSet)}
            >
              <EnumSelect
                name="securityRequired"
                value={form.securityRequired}
                onChange={setTop('securityRequired')}
                missing={isMissing('securityRequired')}
              />
              <EnumSelect
                name="collateralEaseOfSale"
                value={form.collateralEaseOfSale}
                onChange={setTop('collateralEaseOfSale')}
                missing={isMissing('collateralEaseOfSale')}
              />
              <div className="space-y-4 md:col-span-2">
                <p className="text-sm font-medium">
                  Guarantor details{application?.guarantorRequired || application?.loanRequest?.guarantorRequired ? '' : ' (optional)'}
                </p>
                {form.guarantors.map((row, index) => (
                  <div key={index} className="rounded-[14px] border border-[#E4E9E6] bg-[#FAFBFA] p-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-[14px] font-semibold">Guarantor {index + 1}</p>
                      <button
                        type="button"
                        className="text-[13px] font-semibold text-[#B42318]"
                        onClick={() =>
                          setForm((current) => ({
                            ...current,
                            guarantors: current.guarantors.filter((_, i) => i !== index),
                          }))
                        }
                      >
                        Remove
                      </button>
                    </div>
                    <div className="mt-3 grid gap-4 md:grid-cols-2">
                      <TriStateSelect
                        label="Has other loans or guarantees"
                        value={row.hasOtherLoansOrGuarantees}
                        onChange={(value) =>
                          setGuarantor(index, (current) => ({ ...current, hasOtherLoansOrGuarantees: value }))
                        }
                      />
                      {GUARANTOR_FINANCE_FIELDS.map((key) => (
                        <AmountInput
                          key={key}
                          fieldKey={`guarantors.${index}.finances.${key}`}
                          label={GUARANTOR_FINANCE_LABELS[key]}
                          value={row.finances[key]}
                          error={fieldErrors[`guarantors.${index}.finances.${key}`]}
                          onChange={(value) =>
                            setGuarantor(index, (current) => ({
                              ...current,
                              finances: { ...current.finances, [key]: value },
                            }))
                          }
                        />
                      ))}
                    </div>
                  </div>
                ))}
                <FieldError message={fieldErrors.guarantors} />
                {form.guarantors.length < MAX_GUARANTORS ? (
                  <SecondaryButton
                    onClick={() =>
                      setForm((current) => ({ ...current, guarantors: [...current.guarantors, newGuarantorForm()] }))
                    }
                  >
                    Add guarantor
                  </SecondaryButton>
                ) : (
                  <p className="text-[12.5px] text-[#68736C]">Maximum of {MAX_GUARANTORS} guarantors.</p>
                )}
              </div>
            </Section>
          </fieldset>

          {editable ? (
            <Card className="mt-4">
              {warnings.length ? (
                <ul className="mb-3 list-disc space-y-1 pl-5 text-[13px] text-[#7A5B00]">
                  {warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              ) : null}
              <p className="text-[13px] text-[#68736C]">
                {hasSaved && !dirty
                  ? 'All changes saved. Saving again re-scores from these inputs. Use re-run after loan or collateral data changes.'
                  : hasSaved
                    ? 'You have unsaved changes. Saving stores the facts and runs the analysis.'
                    : 'Nothing saved yet. Saving stores the facts and runs the analysis. Missing answers make the affected C incomplete.'}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <PrimaryButton type="submit" disabled={busyAny || Boolean(conflict) || (hasSaved && !dirty)}>
                  {busy === 'saveEvaluate' ? 'Saving & analysing…' : 'Save & analyse'}
                </PrimaryButton>
                {hasSaved && !dirty ? (
                  <SecondaryButton type="button" disabled={busyAny || Boolean(conflict)} onClick={evaluateOnly}>
                    {busy === 'evaluate' ? 'Re-running…' : 'Re-run analysis'}
                  </SecondaryButton>
                ) : null}
              </div>
              <LocalActionFeedback action="saveEvaluate" feedback={actionFeedback} />
              <LocalActionFeedback action="evaluate" feedback={actionFeedback} />
            </Card>
          ) : null}
        </form>
      ) : null}

      {inputsOnly ? null : (
        <>
          <div ref={resultRef} className="scroll-mt-24">
            {displayed ? (
              <RatiosResult
                response={displayed}
                stale={stale}
                historical={isHistorical}
                evaluatorLabel={evaluatorLabel(displayed.evaluatedBy)}
              />
            ) : (
              <Card>
                <h3 className="text-[15px] font-semibold">No analysis yet</h3>
                <p className="mt-1 text-[13.5px] text-[#68736C]">
                  {editable
                    ? 'Save the appraisal facts to get an advisory score.'
                    : 'No credit scoring evaluation is stored for this loan.'}
                </p>
              </Card>
            )}
          </div>

          {history.length ? (
            <Card>
              <h3 className="text-[15px] font-semibold">Evaluation history</h3>
              <ul className="mt-3 divide-y divide-[#E4E9E6]">
                {history.map((row) => {
                  const active = displayed?.id === row.id
                  return (
                    <li key={row.id}>
                      <button
                        type="button"
                        className={`flex w-full flex-wrap items-center justify-between gap-2 px-2 py-2.5 text-left text-[13.5px] ${
                          active ? 'bg-[#E9F8EF]' : 'hover:bg-[#F7F9F8]'
                        }`}
                        aria-current={active ? 'true' : undefined}
                        onClick={() => setSelectedResultId(latest && row.id === latest.id ? null : row.id)}
                      >
                        <span>
                          {formatDateTime(row.evaluatedAt)}
                          {row.evaluatedBy ? ` · ${evaluatorLabel(row.evaluatedBy)}` : ''}
                        </span>
                        <span className="font-semibold text-[#073D2D]">
                          {RECOMMENDATION_LABELS[row.result?.recommendation] || row.result?.recommendation || '—'}
                          {row.result?.grade ? ` · Grade ${row.result.grade}` : ''}
                          {row.result?.totalScore != null ? ` · ${formatFraction(row.result.totalScore)}` : ''}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </Card>
          ) : null}
        </>
      )}
    </div>
  )
}
