import { compareDeclaredVsScoring } from '../../../utils/affordability.js'
import { maskId } from '../../../utils/maskId.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getAdminLoan } from '../../../services/adminLendingService'
import {
  evaluateRatios,
  getRatiosAppraisal,
  getRatiosPrefill,
  listRatiosResults,
  saveRatiosInputs,
} from '../../../services/ratiosService'
import { borrowerFullName, borrowerLabel } from '../../../utils/borrower'
import { formatDate, formatDateTime } from '../../../utils/money'
import { canStillRecommend } from '../../../utils/termSuggestions'
import { productLabel, productTypeOf } from '../../../utils/displayLabels'
import { Alert, LoadingScreen, PrimaryButton, SecondaryButton } from '../../portal/ui'
import { LocalActionFeedback } from './ActionFeedback'
import CreditScoreBoard from './CreditScoreBoard'
import RatiosAppraisalPanel from './RatiosAppraisalPanel'
import RatiosResult from './RatiosResult'
import TermSuggestionsPanel from './decision/TermSuggestionsPanel'
import {
  scoringText,
  scoringInstallment,
  ADVISORY_LINE,
  RATIOS_PILOT_PRODUCTS,
  RECOMMENDATION_LABELS,
  collectUnansweredInputKeys,
  describeRatiosError,
  formatFraction,
  formatWholeRwf,
  formFromInputs,
  inputsFromForm,
  isRatiosEditableStatus,
  isResultStale,
  saveThenEvaluate,
} from './ratiosForm'

function asList(value) {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.content)) return value.content
  return []
}

function uniqueResults(rows) {
  const seen = new Set()
  return rows.filter((row) => {
    const key = row?.id || `${row?.evaluatedAt}-${row?.result?.recommendation}-${row?.result?.totalScore}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function applicantFromLoan(loan) {
  const personal = loan?.application?.personal || {}
  return {
    name: borrowerFullName(loan) || borrowerLabel(loan),
    phone: personal.primaryPhone || loan?.phoneNumber || loan?.phone || '—',
    nationalId: personal.nationalIdOrPassport || personal.nationalId,
    email: personal.email || loan?.email || '—',
    dateOfBirth: formatDate(personal.dateOfBirth),
  }
}

/** Header badge from the latest advisory result — never "Completed" when outcome is Incomplete. */
function analysisStatusFromLatest(latest) {
  if (!latest) {
    return {
      label: 'Awaiting analysis',
      className: 'bg-[#EEF3F0] text-[#3D4A44]',
    }
  }
  const rec = String(latest?.result?.recommendation || latest?.recommendation || '').toUpperCase()
  const label = RECOMMENDATION_LABELS[rec] || 'Scored'
  if (rec === 'INCOMPLETE') {
    return { label, className: 'bg-[#FFF8E8] text-[#7A5B00]' }
  }
  if (rec === 'RECOMMEND') {
    return { label, className: 'bg-[#E9F8EF] text-[#0F6B4F]' }
  }
  if (rec === 'REVIEW') {
    return { label, className: 'bg-[#F3F8FF] text-[#1849A9]' }
  }
  if (rec === 'DENY' || rec === 'NOT_RECOMMENDED') {
    return { label, className: 'bg-[#FDECEC] text-[#B42318]' }
  }
  return { label, className: 'bg-[#EEF3F0] text-[#3D4A44]' }
}

/**
 * Professional credit-scoring workspace. Scores come only from the RATIOS server.
 */
export default function CreditScoringStudio({
  loanId,
  loan: loanProp = null,
  loanStatus,
  productType,
  currentUserId,
  showApplicationLink = true,
  openFactsField = null,
  canRecommend = false,
}) {
  const navigate = useNavigate()
  const [loan, setLoan] = useState(loanProp)
  const [loading, setLoading] = useState(true)
  const [view, setView] = useState(null)
  const [prefill, setPrefill] = useState(null)
  const [history, setHistory] = useState([])
  const [lock, setLock] = useState(null)
  const [banner, setBanner] = useState(null)
  const [busy, setBusy] = useState('')
  const [pane, setPane] = useState('details')
  const [showInputs, setShowInputs] = useState(false)
  const [jumpToField, setJumpToField] = useState(null)
  const aliveRef = useRef(true)
  const scoreRef = useRef(null)
  const inputsSectionRef = useRef(null)

  const openAppraisalFacts = (fieldPath) => {
    const path = fieldPath ? String(fieldPath).trim() : ''
    setShowInputs(true)
    // Re-trigger jump even when the same field is clicked twice.
    setJumpToField(null)
    window.requestAnimationFrame(() => {
      setJumpToField(path || null)
      if (!path) {
        inputsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    })
  }

  const status = loanStatus || loan?.status
  const product = productType || loan?.productType || loan?.application?.loanRequest?.productType

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
    }
  }, [])

  useEffect(() => {
    if (loanProp) setLoan(loanProp)
  }, [loanProp])

  useEffect(() => {
    let alive = true
    setLoading(true)
    setLock(null)
    setBanner(null)

    async function boot() {
      try {
        let resolvedStatus = status
        if (!loanProp) {
          try {
            const nextLoan = await getAdminLoan(loanId)
            if (alive) setLoan(nextLoan)
            resolvedStatus = nextLoan?.status || resolvedStatus
          } catch {
            // Header can still render from scoring payload.
          }
        }
        const nextView = await getRatiosAppraisal(loanId)
        if (!alive) return
        setView(nextView)

        const historyRequest = listRatiosResults(loanId).catch(() => null)
        // Use the loan status we just loaded — the render `status` can still be
        // undefined on the first boot for a brand-new application.
        if (
          !nextView?.inputs &&
          nextView?.pilotEnabled === true &&
          isRatiosEditableStatus(resolvedStatus)
        ) {
          try {
            const suggestion = await getRatiosPrefill(loanId)
            if (alive) setPrefill(suggestion)
          } catch (error) {
            const described = describeRatiosError(error)
            if (alive && described.kind !== 'productNotInPilot') {
              setBanner({ tone: 'warning', message: described.message })
            }
            if (described.kind === 'productNotInPilot' && alive) setLock(described)
          }
        }
        const results = await historyRequest
        if (alive && results) setHistory(uniqueResults(asList(results)))
      } catch (error) {
        if (alive) setLock(describeRatiosError(error))
      } finally {
        if (alive) setLoading(false)
      }
    }

    boot()
    return () => {
      alive = false
    }
    // Intentionally omit `status` — boot resolves it from the loan payload to avoid
    // a second full-screen reload that remounts appraisal facts mid-load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loanId, loanProp])

  const latest = view?.latestResult ?? null
  const analysisStatus = analysisStatusFromLatest(latest)
  const stale = isResultStale(view, latest)
  const missingFields = useMemo(
    () => collectUnansweredInputKeys(latest?.result),
    [latest?.result],
  )
  const applicant = applicantFromLoan(loan)
  const [revealedFor, setRevealedFor] = useState(null)
  const identity = applicant.nationalId
  const visible = revealedFor === loan?.id && loan?.id != null
  const idDisplay = identity ? (
    <>
      {visible ? identity : maskId(identity)}
      <button type="button" className="ml-2 text-sm text-[#0F6B4F] underline"
        onClick={() => setRevealedFor(visible ? null : loan.id)}>
        {visible ? 'Hide' : 'Show'}
      </button>
    </>
  ) : '—'

  const editable =
    Boolean(view) &&
    view.pilotEnabled === true &&
    isRatiosEditableStatus(status) &&
    !lock

  // Deep link (`?field=`): open the appraisal facts at each new field, when editing is possible.
  const deepLinkHandledRef = useRef(null)
  useEffect(() => {
    if (!openFactsField || deepLinkHandledRef.current === openFactsField || loading || !editable) return
    deepLinkHandledRef.current = openFactsField
    openAppraisalFacts(openFactsField)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openFactsField, loading, editable])

  const runAutomated = async () => {
    if (!editable) return
    setBusy('run')
    setBanner(null)
    try {
      const form = formFromInputs(view?.inputs || prefill?.inputs || null, { productType: product })
      const inputs = inputsFromForm(form, view?.inputs || prefill?.inputs || null, { productType: product })
      if (!inputs.ratiosProduct) {
        const options = RATIOS_PILOT_PRODUCTS[product]
        if (options?.[0]) inputs.ratiosProduct = options[0]
      }
      const outcome = await saveThenEvaluate({
        save: (body) => saveRatiosInputs(loanId, body),
        evaluate: () => evaluateRatios(loanId),
        version: view?.inputs ? view.version : null,
        inputs,
        evaluateAfter: true,
      })
      if (!aliveRef.current) return
      setView((current) => ({ ...(outcome.saved || current), latestResult: outcome.evaluated || current?.latestResult }))
      if (outcome.evaluated) {
        setBanner({ tone: 'success', message: 'Automated analysis completed.' })
        setPane('factors')
        const results = await listRatiosResults(loanId).catch(() => null)
        if (results) setHistory(uniqueResults(asList(results)))
      } else if (outcome.evaluateError) {
        setBanner({ tone: 'error', message: describeRatiosError(outcome.evaluateError).message })
      }
    } catch (error) {
      if (aliveRef.current) setBanner({ tone: 'error', message: describeRatiosError(error).message })
    } finally {
      if (aliveRef.current) setBusy('')
    }
  }

  const figurePairs = useMemo(() => {
    const source = prefill || {}
    const loanReq = loan?.application?.loanRequest || {}
    return [
      ['Loan amount', formatWholeRwf(source.loanAmount ?? loan?.requestedAmount ?? loanReq.requestedAmount)],
      [
        'Tenure',
        loanReq.requestedTenureMonths || loan?.requestedTenureMonths
          ? `${loanReq.requestedTenureMonths || loan.requestedTenureMonths} months`
          : '—',
      ],
      ['Instalment', formatWholeRwf(scoringInstallment(view, prefill))],
      [
        'Estimated rate',
        source.monthlyRatePercent != null ? `${source.monthlyRatePercent}% / month` : '—',
      ],
    ]
  }, [prefill, loan, view])

  if (loading) return <LoadingScreen label="Loading credit scoring" />

  const lockMessage =
    lock?.kind === 'productNotInPilot'
      ? `${productLabel(product) === '—' ? 'This product' : productLabel(product)} is not available for credit scoring. Scoring covers Asset Finance, Finance Lease, Factoring, Mortgage finance, Money Lending and Pawnshop.`
      : lock?.message

  return (
    <div className="space-y-5">
      {showApplicationLink ? (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[12px] font-medium text-[#68736C]">
              <Link to="/staff/credit-scoring" className="text-[#0F6B4F] hover:underline">
                Credit scoring
              </Link>
              <span className="text-[#C5CCC8]"> / </span>
              <Link to={`/staff/applications/${loanId}`} className="text-[#0F6B4F] hover:underline">
                {loan?.reference || loanId}
              </Link>
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <h1 className="text-[26px] font-semibold tracking-[-0.04em] text-[#073D2D]">
                Application #{loan?.reference || loanId}
              </h1>
              <span
                className={`rounded-full px-2.5 py-1 text-[12px] font-semibold ${analysisStatus.className}`}
              >
                {analysisStatus.label}
              </span>
            </div>
          </div>
          <span
            className={`inline-flex rounded-full px-3 py-1 text-[12px] font-semibold ${
              view?.pilotEnabled ? 'bg-[#E9F8EF] text-[#0F6B4F]' : 'bg-[#EEF3F0] text-[#3D4A44]'
            }`}
          >
            {view?.pilotEnabled ? 'Scoring available' : 'Scoring unavailable'}
          </span>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={`rounded-full px-2.5 py-1 text-[12px] font-semibold ${analysisStatus.className}`}>
            {analysisStatus.label}
          </span>
          <span
            className={`inline-flex rounded-full px-3 py-1 text-[12px] font-semibold ${
              view?.pilotEnabled ? 'bg-[#E9F8EF] text-[#0F6B4F]' : 'bg-[#EEF3F0] text-[#3D4A44]'
            }`}
          >
            {view?.pilotEnabled ? 'Scoring available' : 'Scoring unavailable'}
          </span>
        </div>
      )}

      {showApplicationLink ? (
        <div className="grid gap-3 rounded-[20px] border border-[#E4E9E6] bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['Customer', applicant.name],
            ['Phone', applicant.phone],
            ['National ID', idDisplay],
            ['Applied', formatDateTime(loan?.submittedAt || loan?.createdAt)],
          ].map(([label, value]) => (
            <div key={label}>
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#68736C]">{label}</p>
              <p className="mt-1 truncate text-[14.5px] font-semibold text-[#111814]">{value}</p>
            </div>
          ))}
        </div>
      ) : null}

      {compareDeclaredVsScoring(loan?.application, view?.inputs ?? prefill?.inputs).map(message => (
        <Alert key={message} tone="warning">{message}</Alert>
      ))}
      {lockMessage ? <Alert tone="warning">{lockMessage}</Alert> : null}

      {latest ? (
        <div ref={scoreRef} className="scroll-mt-24">
          <CreditScoreBoard
            response={latest}
            figures={figurePairs}
            stale={stale}
            onReviewFacts={editable ? openAppraisalFacts : undefined}
          />
        </div>
      ) : (
        <div className="rounded-[20px] border border-dashed border-[#DDE4DF] bg-white px-6 py-10 text-center">
          <p className="text-[15px] font-semibold text-[#073D2D]">No automated analysis yet</p>
          <p className="mx-auto mt-2 max-w-[520px] text-[13.5px] leading-relaxed text-[#68736C]">
            Kredix pre-fills what it can from the application, then runs the 5 Cs analysis when you ask for it.
          </p>
          {editable ? (
            <div className="mt-5">
              <PrimaryButton disabled={Boolean(busy)} onClick={runAutomated}>
                {busy === 'run' ? 'Running analysis…' : 'Run automated analysis'}
              </PrimaryButton>
              <LocalActionFeedback
                className="mx-auto mt-3 max-w-[520px] text-left"
                action="run"
                feedback={
                  banner ? { action: 'run', tone: banner.tone, text: banner.message } : null
                }
              />
            </div>
          ) : null}
        </div>
      )}

      {editable && latest && !stale && latest.result?.recommendation !== 'RECOMMEND' ? (
        <TermSuggestionsPanel
          loanId={loanId}
          enabled
          busy={busy}
          ratiosHref={`/staff/credit-scoring/${loanId}`}
          refreshToken={`${view?.version ?? ''}-${latest.evaluatedAt ?? ''}`}
          onRecommendOption={
            canRecommend && canStillRecommend(loan)
              ? (option) =>
                  navigate(`/staff/applications/${loanId}`, {
                    state: {
                      recommendOption: {
                        loanId,
                        amount: option.amount,
                        tenureMonths: option.tenureMonths,
                        monthlyRatePercent: option.monthlyRatePercent,
                      },
                    },
                  })
              : null
          }
        />
      ) : null}

      {editable && latest ? (
        <div>
          <div className="flex flex-wrap gap-2">
            <PrimaryButton disabled={Boolean(busy)} onClick={runAutomated}>
              {busy === 'run' ? 'Running…' : 'Run analysis again'}
            </PrimaryButton>
            <SecondaryButton onClick={() => (showInputs ? setShowInputs(false) : openAppraisalFacts())}>
              {showInputs ? 'Hide appraisal facts' : 'Review appraisal facts'}
            </SecondaryButton>
          </div>
          <LocalActionFeedback
            action="run"
            feedback={banner ? { action: 'run', tone: banner.tone, text: banner.message } : null}
          />
        </div>
      ) : null}

      {editable && !latest ? (
        <SecondaryButton onClick={() => (showInputs ? setShowInputs(false) : openAppraisalFacts())}>
          {showInputs ? 'Hide appraisal facts' : 'Review facts before running'}
        </SecondaryButton>
      ) : null}

      {showInputs ? (
        <div
          ref={inputsSectionRef}
          className="scroll-mt-24 rounded-[20px] border border-[#E4E9E6] bg-[#FAFBFA] p-2 md:p-4"
        >
          <p className="mb-3 px-2 text-[13px] text-[#68736C]">
            Optional. Prefill is already loaded. Missing answers make that C incomplete; they do not
            invent a score.
          </p>
          <RatiosAppraisalPanel
            application={loan?.application}
            loanId={loanId}
            loanStatus={status}
            productType={product}
            currentUserId={currentUserId}
            mode="inputs"
            jumpToField={jumpToField}
            onJumpHandled={() => setJumpToField(null)}
            missingFields={missingFields}
            onAppraisalChange={async (nextView) => {
              if (nextView) {
                setView((current) => ({ ...(current || {}), ...nextView }))
              }
              const results = await listRatiosResults(loanId).catch(() => null)
              if (results) setHistory(uniqueResults(asList(results)))
            }}
            onAnalysisComplete={() => {
              setShowInputs(false)
              setJumpToField(null)
              setBanner({
                tone: 'success',
                message: 'Analysis completed. Appraisal facts are hidden — open them again if you need to edit.',
              })
              setTimeout(() => {
                scoreRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }, 80)
            }}
          />
        </div>
      ) : null}

      <div className="rounded-[20px] border border-[#E4E9E6] bg-white">
        <div className="flex gap-1 border-b border-[#E4E9E6] px-3">
          {[
            ['details', 'Details'],
            ['factors', 'Scoring factors'],
            ['history', 'History'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`border-b-2 px-3 py-3 text-[13.5px] font-medium ${
                pane === id ? 'border-[#0F6B4F] text-[#073D2D]' : 'border-transparent text-[#68736C]'
              }`}
              onClick={() => setPane(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="p-5">
          {pane === 'details' ? (
            <div className="grid gap-4 lg:grid-cols-3">
              <div className="rounded-[14px] bg-[#F7F9F8] p-4">
                <h3 className="text-[14px] font-semibold">Applicant</h3>
                <dl className="mt-3 space-y-2 text-[13.5px]">
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#68736C]">Name</dt>
                    <dd className="font-medium">{applicant.name}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#68736C]">Phone</dt>
                    <dd className="font-medium">{applicant.phone}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#68736C]">Email</dt>
                    <dd className="max-w-[180px] truncate font-medium">{applicant.email}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#68736C]">Date of birth</dt>
                    <dd className="font-medium">{applicant.dateOfBirth}</dd>
                  </div>
                </dl>
              </div>
              <div className="rounded-[14px] bg-[#F7F9F8] p-4">
                <h3 className="text-[14px] font-semibold">Financing snapshot</h3>
                <dl className="mt-3 space-y-2 text-[13.5px]">
                  {figurePairs.map(([label, value]) => (
                    <div key={label} className="flex justify-between gap-3">
                      <dt className="text-[#68736C]">{label}</dt>
                      <dd className="font-medium tabular-nums">{value}</dd>
                    </div>
                  ))}
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#68736C]">Product</dt>
                    <dd className="font-medium">{productLabel(productTypeOf(loan) || product)}</dd>
                  </div>
                </dl>
              </div>
              <div className="rounded-[14px] bg-[#F7F9F8] p-4">
                <h3 className="text-[14px] font-semibold">Risk notes</h3>
                {latest?.explanations?.denyReasons?.length || latest?.explanations?.riskFactors?.length ? (
                  <ul className="mt-3 space-y-2 text-[13.5px] text-[#3D4A44]">
                    {(latest.explanations.denyReasons || []).map((item) => (
                      <li key={item.code} className="text-[#B42318]">
                        {scoringText(item.title || item.code)}
                      </li>
                    ))}
                    {(latest.explanations.riskFactors || []).map((item) => (
                      <li key={item.code} className="text-[#B42318]">
                        {scoringText(item.title || item.code)}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-[13.5px] leading-relaxed text-[#0F6B4F]">
                    {latest ? 'No deny reasons returned for this analysis.' : 'Run analysis to load risk notes.'}
                  </p>
                )}
                <p className="mt-4 text-[12px] leading-relaxed text-[#9AA59E]">{ADVISORY_LINE}</p>
              </div>
            </div>
          ) : null}

          {pane === 'factors' ? (
            latest ? (
              <RatiosResult
                response={latest}
                stale={stale}
                evaluatorLabel={null}
                onJumpToInput={editable ? openAppraisalFacts : undefined}
              />
            ) : (
              <p className="text-[14px] text-[#68736C]">Run automated analysis to see details for each factor.</p>
            )
          ) : null}

          {pane === 'history' ? (
            history.length ? (
              <ul className="divide-y divide-[#E4E9E6]">
                {history.map((row, index) => {
                  const you = currentUserId && row.evaluatedBy === currentUserId
                  return (
                    <li
                      key={row.id || `${row.evaluatedAt}-${index}`}
                      className="flex flex-wrap items-center justify-between gap-2 py-3 text-[13.5px]"
                    >
                      <span>
                        {formatDateTime(row.evaluatedAt)}
                        {row.evaluatedBy ? ` · ${you ? 'you' : `officer ${String(row.evaluatedBy).slice(0, 8)}`}` : ''}
                      </span>
                      <span className="font-semibold text-[#073D2D]">
                        {RECOMMENDATION_LABELS[row.result?.recommendation] || row.result?.recommendation || '—'}
                        {row.result?.grade ? ` · Grade ${row.result.grade}` : ''}
                        {row.result?.totalScore != null ? ` · ${formatFraction(row.result.totalScore)}` : ''}
                      </span>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="text-[14px] text-[#68736C]">No stored evaluations yet.</p>
            )
          ) : null}
        </div>
      </div>
    </div>
  )
}
