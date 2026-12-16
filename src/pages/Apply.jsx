import { getKycDetails, getKycStatus } from '../services/kycService'
import { resolveKycView } from '../utils/kycDisplay'
import { useEffect, useMemo, useRef, useState } from 'react'
import { FormProvider, useForm, useWatch } from 'react-hook-form'
import { Check } from 'lucide-react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { dictionaries, translate } from '../i18n/application'
import { defaultApplication, createLiability } from '../types/loanApplication'
import { STEPS } from '../utils/applicationConfig'
import { clearDraft, loadDraft, saveDraft } from '../utils/applicationDraft'
import { applyIntentToDefaults, clearApplyIntent, loadApplyIntent, productFromSearch } from '../utils/applyIntent'
import { loadPriorApplication, prefillPersonalDetails } from '../utils/applicationPrefill'
import {
  questionsLeft,
  applyZodErrors,
  createStepSchema,
  validateAllApplicationSteps,
} from '../schemas/loanApplicationSchema'
import {
  DraftConflictError,
  discardServerDraft,
  submitLoanApplication,
  syncApplicationDraft,
} from '../services/applicationService'
import SavedDraftDocuments from '../components/application/SavedDraftDocuments'
import { draftUploadKeys } from '../utils/documentLabels'
import { ensureApplicationDraft, getApplicationDraft } from '../services/draftService'
import { draftHasSeededContent, mapDraftToFormValues } from '../services/draftMapper'
import { isKycRequiredError, isUncertainMutationError, userMessageFromError } from '../api/errors'
import { BYPASS_KYC } from '../constants/featureFlags'
import { diagnoseBorrowerLending, formatLendingFailure } from '../utils/diagnoseBorrowerLending'
import { useAuth } from '../auth/AuthContext'
import { homePathFor, isBorrowerUser } from '../auth/roles'
import ApplicationHeader from '../components/application/ApplicationHeader'
import GetStartedForm from '../components/application/GetStartedForm'
import LeaveApplicationGuard from '../components/application/LeaveApplicationGuard'
import ApplicationProgress from '../components/application/ApplicationProgress'
import FormNavigation from '../components/application/FormNavigation'
import PersonalDetailsStep from '../components/application/steps/PersonalDetailsStep'
import WorkMoneyStep from '../components/application/steps/WorkMoneyStep'
import LoanSecurityStep from '../components/application/steps/LoanSecurityStep'
import DocsReviewStep from '../components/application/steps/DocsReviewStep'
import PortalShell from '../components/portal/PortalShell'
import BrandLoader from '../components/portal/BrandLoader'

const STEP_COMPONENTS = [PersonalDetailsStep, WorkMoneyStep, LoanSecurityStep, DocsReviewStep]

function tenureMessageFromApiError(error) {
  if (!error || (error.status !== 400 && error.code !== 'VALIDATION_FAILED' && error.code !== 'INVALID_ARGUMENT')) {
    return null
  }
  const details = error.details
  const candidates = []
  if (details && typeof details === 'object') {
    for (const source of [details, details.data, details.errors, details.fieldErrors]) {
      if (!source || typeof source !== 'object') continue
      if (Array.isArray(source)) {
        for (const item of source) {
          if (!item || typeof item !== 'object') continue
          const field = String(item.field || item.path || item.name || '').toLowerCase()
          if (field.includes('tenure') || field.includes('period')) {
            candidates.push(item.message || item.defaultMessage || error.message)
          }
        }
      } else {
        for (const [key, value] of Object.entries(source)) {
          if (!/tenure|period/i.test(key)) continue
          if (typeof value === 'string') candidates.push(value)
          else if (value && typeof value === 'object' && value.message) candidates.push(value.message)
        }
      }
    }
  }
  const text = [error.message, ...candidates].filter(Boolean).join(' ')
  if (!/tenure|period|month/i.test(text)) return null
  return candidates.find(Boolean) || error.message || null
}

function focusFirst(path) {
  const escaped = path.replace(/\[/g, '\\[').replace(/\]/g, '\\]')
  const el =
    document.getElementById(path) ||
    document.querySelector(`[name="${escaped}"]`) ||
    document.querySelector(`[name="${path}"]`)
  if (!el) return
  el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  if (typeof el.focus === 'function') el.focus({ preventScroll: true })
}

function readApplyLang() {
  try {
    const saved = sessionStorage.getItem('kredix.apply.lang')
    if (saved === 'rw' || saved === 'en') return saved
  } catch {
    /* ignore */
  }
  return 'en'
}

function buildInitialValues(userId, user, priorApplication = null) {
  const pointer = userId ? loadDraft(userId) : null
  const intent = loadApplyIntent()
  const product = productFromSearch(window.location.search)
  let values = applyIntentToDefaults(defaultApplication, product ? { ...intent, productType: product } : intent)
  values = prefillPersonalDetails(values, { user, priorApplication })
  const step = pointer ? Math.min(Number(pointer.step) || 0, STEPS.length - 1) : 0
  return { values, step, lang: pointer?.lang || readApplyLang(), hasPointer: Boolean(pointer) }
}

export default function Apply() {
  const { user, loading, isAuthenticated } = useAuth()

  if (loading) {
    return <BrandLoader fullScreen />
  }

  if (!isAuthenticated) {
    return <GetStartedForm />
  }

  if (!isBorrowerUser(user)) {
    return <Navigate to={homePathFor(user)} replace />
  }

  return (
    <PortalShell>
      <ApplyWizard key={user?.id || user?.userId} user={user} />
    </PortalShell>
  )
}

function RemainingQuestions({ step, t, uploadKeys }) {
  const values = useWatch()
  const count = questionsLeft(STEPS[step].id, values, t, uploadKeys)
  return <p className="mb-4 text-sm font-semibold text-[#0F6B4F]" role="status">{t(count === 1 ? 'oneRemaining' : 'remainingQuestions', { count })}</p>
}

function ApplyWizard({ user }) {
  const navigate = useNavigate()
  const userId = user?.id || user?.userId || null
  const userRef = useRef(user)
  userRef.current = user
  const initial = useMemo(() => buildInitialValues(userId, user), [userId, user])
  const [lang, setLangState] = useState(initial.lang)
  const setLang = (next) => {
    setLangState(next)
    try {
      sessionStorage.setItem('kredix.apply.lang', next)
    } catch {
      /* ignore */
    }
  }
  const [identity, setIdentity] = useState(null)
  const [pending, setPending] = useState(null)
  const [step, setStep] = useState(initial.step)
  const [showDraft, setShowDraft] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [advancing, setAdvancing] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [saveStatus, setSaveStatus] = useState('idle')
  const [conflict, setConflict] = useState(null)
  const [result, setResult] = useState(null)
  const [serverDraft, setServerDraft] = useState(null)
  const serverDraftRef = useRef(null)
  const submittingRef = useRef(false)
  const advancingRef = useRef(false)
  const formBusy = submitting || advancing

  const dict = dictionaries[lang]
  const t = (key, vars) => translate(dict, key, vars)

  const methods = useForm({
    defaultValues: initial.values,
    shouldUnregister: false,
    mode: 'onSubmit',
  })

  // Once per borrower — auth refresh must not wipe filled loan fields via reset.
  useEffect(() => {
    if (!userId) return
    let cancelled = false
    const currentUser = userRef.current
    const next = buildInitialValues(userId, currentUser)
    methods.reset(next.values)
    setLang(next.lang)
    setStep(next.step)
    setShowDraft(false)
    setResult(null)
    setSubmitError('')
    setConflict(null)
    setSaveStatus('idle')

    ;(async () => {
      const [priorApplication, details, status] = await Promise.all([
        loadPriorApplication(row => { if (!cancelled) setPending(row) }),
        getKycDetails().catch(() => null),
        getKycStatus().catch(() => null),
      ])
      if (cancelled) return
      const view = resolveKycView({ details, status })
      setIdentity(view)
      const resetApplication = (values, prior = priorApplication) => methods.reset(prefillPersonalDetails(values, {
        user: userRef.current,
        priorApplication: prior,
        verified: view.prefill,
      }))

      try {
        const draft = await ensureApplicationDraft()
        if (cancelled) return
        if (!draft?.id) {
          resetApplication(methods.getValues())
          return
        }
        serverDraftRef.current = draft
        setServerDraft(draft)
        saveDraft({ userId, lang: next.lang, step: next.step, serverDraftId: draft.id })
        const seeded = draftHasSeededContent(draft)
        const current = methods.getValues()
        if (seeded) {
          const initialValues = prefillPersonalDetails(current, { priorApplication })
          resetApplication(mapDraftToFormValues(draft, initialValues), null)
        } else {
          resetApplication(current)
        }
        setShowDraft(seeded)
        setSaveStatus('saved')
      } catch {
        if (!cancelled) {
          resetApplication(methods.getValues())
          setSaveStatus('error')
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [userId, methods.reset])

  useEffect(() => {
    document.documentElement.lang = lang === 'rw' ? 'rw' : 'en'
    return () => {
      document.documentElement.lang = 'en'
    }
  }, [lang])

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [step])

  useEffect(() => {
    if (!userId) return
    saveDraft({
      userId,
      lang,
      step,
      serverDraftId: serverDraftRef.current?.id || serverDraft?.id,
    })
  }, [userId, lang, step, serverDraft])

  const StepView = STEP_COMPONENTS[step]
  const [savedDocuments, setSavedDocuments] = useState([])
  const uploadKeys = draftUploadKeys(serverDraft, savedDocuments)
  const refreshChecklist = async () => {
    const id = serverDraft?.id
    try {
      const fresh = await getApplicationDraft(id)
      if (serverDraftRef.current?.id !== id) return
      serverDraftRef.current = fresh
      setServerDraft(fresh)
    } catch {
      if (serverDraftRef.current?.id === id) setServerDraft({ id })
    }
  }
  const isLast = step === STEPS.length - 1

  const goNext = async () => {
    if (advancingRef.current || submittingRef.current) return
    methods.clearErrors()
    setSubmitError('')
    const values = methods.getValues()
    if (values.hasLiabilities === 'yes' && !(values.liabilities || []).length) {
      methods.setValue('liabilities', [createLiability()], { shouldDirty: true })
    }
    if (isLast && !uploadKeys) {
      setSubmitError(t('docs.unavailable'))
      return
    }
    const parsed = createStepSchema(STEPS[step].id, t, uploadKeys).safeParse(methods.getValues())
    if (!parsed.success) {
      const paths = applyZodErrors(parsed, methods.setError)
      setSubmitError(t('errors.formIncomplete'))
      requestAnimationFrame(() => focusFirst(paths[0] || ''))
      return
    }
    if (isLast) {
      if (submittingRef.current) return
      const all = validateAllApplicationSteps(methods.getValues(), t, uploadKeys)
      if (!all.success) {
        const paths = applyZodErrors(all.result, methods.setError)
        setStep(all.stepIndex)
        setSubmitError(t('errors.formIncomplete'))
        requestAnimationFrame(() => focusFirst(paths[0] || ''))
        return
      }
      await onSubmit()
      return
    }
    if (STEPS[step + 1]?.id === 'docsReview') {
      const name = methods.getValues('personal.fullName')
      if (name && !methods.getValues('declaration.signedName')) {
        methods.setValue('declaration.signedName', name)
      }
      // The server records the acceptance time; we only note the language shown.
      methods.setValue('declaration.language', lang)
    }
    const enteringReview = STEPS[step + 1]?.id === 'docsReview'
    advancingRef.current = true
    setAdvancing(true)
    setSaveStatus('saving')
    try {
      let draft = serverDraftRef.current
      if (!draft?.id && enteringReview) draft = await ensureApplicationDraft()
      if (!draft?.id && enteringReview) throw new Error(t('docs.unavailable'))
      if (draft?.id) {
        let updated = await syncApplicationDraft(methods.getValues(), draft)
        if (enteringReview && !draftUploadKeys(updated)) {
          updated = await getApplicationDraft(draft.id)
        }
        serverDraftRef.current = updated
        setServerDraft(updated)
        saveDraft({ userId, lang, step: step + 1, serverDraftId: updated.id })
        setConflict(null)
        setSaveStatus('saved')
      } else {
        setSaveStatus('idle')
      }
    } catch (error) {
      setSaveStatus('error')
      if (error instanceof DraftConflictError) {
        setConflict(error)
        return
      }
      // Earlier steps can stay local. Review needs a checklist for the latest answers.
      if (enteringReview) {
        setSubmitError(userMessageFromError(error, t('saveError')))
        return
      }
    } finally {
      advancingRef.current = false
      setAdvancing(false)
    }
    setStep(s => s + 1)
  }

  const onSubmit = async () => {
    if (submittingRef.current) return
    submittingRef.current = true
    setSubmitError('')
    setSubmitting(true)
    try {
      const values = methods.getValues()
      const files = Object.fromEntries(uploadKeys.map(key => [key, values.documents.files?.[key]]))
      const response = await submitLoanApplication({ ...values, documents: { ...values.documents, files } })
      clearDraft(userId)
      clearApplyIntent()
      serverDraftRef.current = null
      setServerDraft(null)
      setSavedDocuments([])
      setResult(response)
    } catch (error) {
      if (error instanceof DraftConflictError) {
        setConflict(error)
        setSubmitError(t('conflictBody'))
        return
      }
      if (isUncertainMutationError(error)) {
        setSubmitError(userMessageFromError(error, t('uncertainSubmit')))
        return
      }
      if (isKycRequiredError(error) && !BYPASS_KYC) {
        setSubmitError(
          userMessageFromError(
            error,
            'Identity verification is required before you can submit this application.',
          ),
        )
        navigate(`/kyc?next=${encodeURIComponent('/apply')}&reason=kyc-required`)
        return
      }
      if (isKycRequiredError(error) && BYPASS_KYC) {
        setSubmitError(
          userMessageFromError(
            error,
            'Identity check was skipped for now (KYC bypass). If submit still failed, the server may still require KYC.',
          ),
        )
        return
      }
      if (error?.status === 403 || error?.code === 'ACCESS_DENIED') {
        try {
          const diagnosis = await diagnoseBorrowerLending()
          setSubmitError(formatLendingFailure(error, diagnosis))
        } catch {
          setSubmitError(userMessageFromError(error, t('submitError')))
        }
        return
      }
      const tenureFieldMessage = tenureMessageFromApiError(error)
      if (tenureFieldMessage) {
        methods.setError('financing.period', { type: 'server', message: tenureFieldMessage })
        const loanSecurityStep = STEPS.findIndex((item) => item.id === 'loanSecurity')
        if (loanSecurityStep >= 0) setStep(loanSecurityStep)
        focusFirst('financing.period')
      }
      setSubmitError(userMessageFromError(error, t('submitError')))
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  const resolveConflictKeep = async () => {
    if (!conflict) return
    setSaveStatus('saving')
    try {
      const draft = {
        ...(conflict.serverDraft || serverDraftRef.current || {}),
        version: conflict.currentVersion,
      }
      const updated = await syncApplicationDraft(methods.getValues(), draft, { overwrite: true })
      serverDraftRef.current = updated
      setServerDraft(updated)
      setConflict(null)
      setSaveStatus('saved')
    } catch (error) {
      setSaveStatus('error')
      setSubmitError(userMessageFromError(error, t('saveError')))
    }
  }

  const resolveConflictServer = () => {
    if (!conflict?.serverDraft) return
    const merged = mapDraftToFormValues(conflict.serverDraft, methods.getValues())
    methods.reset(prefillPersonalDetails(merged, { user, verified: identity?.prefill }))
    serverDraftRef.current = conflict.serverDraft
    setServerDraft(conflict.serverDraft)
    setConflict(null)
    setSaveStatus('saved')
  }

  const startOver = async () => {
    const draftId = serverDraftRef.current?.id || serverDraft?.id
    clearDraft(userId)
    if (draftId) {
      try {
        await discardServerDraft(draftId)
      } catch {
        // Ignore discard failures; form still resets locally.
      }
    }
    serverDraftRef.current = null
    setServerDraft(null)
    setSavedDocuments([])
    const intent = loadApplyIntent()
    const priorApplication = await loadPriorApplication()
    let values = applyIntentToDefaults(defaultApplication, intent)
    values = prefillPersonalDetails(values, { user, priorApplication, verified: identity?.prefill })
    methods.reset(values)
    setStep(0)
    setShowDraft(false)
    setResult(null)
    try {
      const draft = await ensureApplicationDraft()
      serverDraftRef.current = draft
      setServerDraft(draft)
    } catch {
      // Offline / drafts unavailable.
    }
  }

  if (result?.success) {
    return (
      <div>
        <ApplicationHeader lang={lang} onLangChange={setLang} t={t} />
        <div className="mx-auto max-w-[560px] py-10 text-center">
          <span className="inline-flex size-14 items-center justify-center rounded-full bg-[#E9F8EF] text-[#0F6B4F]">
            <Check className="size-7" aria-hidden="true" />
          </span>
          <h2 className="mt-5 text-[26px] font-semibold tracking-[-0.04em]">{t('successTitle')}</h2>
          <p className="mt-3 text-[15px] leading-relaxed text-[#68736C]">{t('successBody')}</p>
          {result.applicationReference ? (
            <div className="mt-6 rounded-[16px] border border-[#E4E9E6] bg-white px-5 py-4 text-left">
              <p className="text-[12px] uppercase tracking-[0.08em] text-[#68736C]">{t('successRefLabel')}</p>
              <p className="mt-1 text-[20px] font-semibold tracking-[-0.03em] text-[#073D2D]">
                {result.applicationReference}
              </p>
              <p className="mt-2 text-[13px] text-[#68736C]">{t('successRefHelp')}</p>
            </div>
          ) : null}
          {result.failedUploads?.length ? (
            <p className="mt-4 text-[13.5px] leading-relaxed text-[#7A5B00]">
              Some documents could not be uploaded. You can add them from the application page.
            </p>
          ) : null}
          <div className="mt-8 flex flex-col items-center gap-3">
            {result.loanId ? (
              <Link
                to={`/loans/${result.loanId}`}
                className="inline-flex min-h-12 items-center rounded-full bg-[#073D2D] px-6 text-[14.5px] font-semibold text-white"
              >
                View application
              </Link>
            ) : null}
            <Link
              to="/loans"
              className="inline-flex min-h-12 items-center rounded-full border border-[#DDE4DF] px-6 text-[14.5px] font-semibold"
            >
              {t('returnHome')}
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div>
      <LeaveApplicationGuard when={!result?.success && !formBusy} t={t} />
      <ApplicationHeader lang={lang} onLangChange={setLang} t={t} />
      {identity?.action === 'contact' && <p role="alert">{t('identityConflict')}</p>}
      {pending && <Link className="my-4 block rounded-xl bg-amber-50 p-4 underline"
        to={`/loans/${pending.id || pending.loanId}${pending.status === 'OFFERED' ? '/agreement' : ''}`}>
        {t(pending.status === 'OFFERED' ? 'waitingOffer' : 'waitingApplication', { reference: pending.reference })}
      </Link>}
      <div>
        {conflict ? (
          <div className="mb-6 rounded-[16px] border border-[#F3D9A4] bg-[#FFF8E8] px-4 py-4">
            <p className="text-[15px] font-semibold text-[#7A5B00]">{t('conflictTitle')}</p>
            <p className="mt-1 text-[13.5px] text-[#7A5B00]">{t('conflictBody')}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className="min-h-11 rounded-full bg-[#073D2D] px-4 text-[13.5px] font-semibold text-white"
                onClick={resolveConflictKeep}
              >
                {t('conflictKeep')}
              </button>
              <button
                type="button"
                className="min-h-11 rounded-full border border-[#DDE4DF] bg-white px-4 text-[13.5px] font-semibold"
                onClick={resolveConflictServer}
              >
                {t('conflictServer')}
              </button>
            </div>
          </div>
        ) : null}

        {showDraft ? (
          <div className="mb-6 flex flex-col gap-3 rounded-[16px] border border-[#E4E9E6] bg-white px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[15px] font-semibold">{t('draftTitle')}</p>
              <p className="mt-1 text-[13.5px] text-[#68736C]">{t('draftBody')}</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                className="min-h-11 rounded-full bg-[#073D2D] px-4 text-[13.5px] font-semibold text-white"
                onClick={() => setShowDraft(false)}
              >
                {t('continueDraft')}
              </button>
              <button
                type="button"
                className="min-h-11 rounded-full border border-[#DDE4DF] px-4 text-[13.5px] font-semibold"
                onClick={startOver}
              >
                {t('startOver')}
              </button>
            </div>
          </div>
        ) : null}

        <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
          <ApplicationProgress
            step={step}
            t={t}
            onSelect={formBusy ? undefined : setStep}
          />
          <div className="min-w-0 w-full max-w-full flex-1 overflow-x-clip">
            {isLast ? <SavedDraftDocuments onItems={setSavedDocuments} onRemoved={refreshChecklist} draftId={serverDraft?.id} disabled={formBusy} t={t} /> : null}
            <FormProvider {...methods}>
              <form
                className="relative max-w-full overflow-x-clip rounded-[24px] border border-[#E4E9E6] bg-white p-4 shadow-[0_8px_30px_-24px_rgba(17,24,20,0.18)] sm:p-5 md:p-8"
                onSubmit={(event) => {
                  event.preventDefault()
                  goNext()
                }}
                noValidate
                aria-busy={formBusy}
              >
                <div className="relative min-w-0">
                  {formBusy ? (
                    <div
                      className="absolute inset-0 z-20 flex items-center justify-center rounded-[16px] bg-white/75 backdrop-blur-[1px]"
                      role="status"
                      aria-live="polite"
                    >
                      <div className="mx-4 flex max-w-sm flex-col items-center gap-3 rounded-[18px] border border-[#E4E9E6] bg-white px-6 py-5 text-center shadow-[0_16px_40px_-28px_rgba(7,61,45,0.45)]">
                        <span
                          className="size-9 animate-spin rounded-full border-[2.5px] border-[#E4E9E6] border-t-[#0F6B4F]"
                          style={{ animationDuration: '0.85s' }}
                          aria-hidden="true"
                        />
                        <p className="text-[14.5px] font-semibold tracking-[-0.02em] text-[#073D2D]">
                          {submitting ? t('submitting') : t('continuing')}
                        </p>
                        <p className="text-[12.5px] leading-relaxed text-[#68736C]">{t('saveSaving')}</p>
                      </div>
                    </div>
                  ) : null}
                  <fieldset disabled={formBusy} className="min-w-0 max-w-full border-0 p-0 pb-24 lg:pb-0">
                    <p className="mb-5 text-[13px] leading-relaxed text-[#68736C]">
                      <span className="font-semibold text-[#B42318]" aria-hidden="true">
                        *
                      </span>{' '}
                      {t('requiredFieldsHint')}
                    </p>
                    <RemainingQuestions step={step} t={t} uploadKeys={uploadKeys || []} />
                    {isLast && !uploadKeys && !submitError ? <p role="alert">{t('docs.unavailable')}</p> : null}
                    <StepView uploadKeys={uploadKeys || []} verified={identity?.prefill} t={t} onEdit={setStep} />
                    {submitError ? (
                      <p className="mt-6 whitespace-pre-line text-[14px] text-[#B42318]">{submitError}</p>
                    ) : null}
                  </fieldset>
                </div>
                <FormNavigation
                  step={step}
                  isLast={isLast}
                  busy={formBusy}
                  busyLabel={submitting ? t('submitting') : t('continuing')}
                  t={t}
                  onBack={() => setStep((s) => Math.max(0, s - 1))}
                />
              </form>
            </FormProvider>
          </div>
        </div>
      </div>
    </div>
  )
}
