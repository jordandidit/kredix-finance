import { formatDate } from '../utils/money'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCircle2, LoaderCircle, ShieldCheck } from 'lucide-react'
import { userMessageFromError } from '../api/errors'
import { refreshAccessToken } from '../api/http'
import { useAuth } from '../auth/AuthContext'
import { getKycDetails, getKycStatus, startKycVerification } from '../services/kycService'
import { resolveKycView, kycActionLabel } from '../utils/kycDisplay'
import {
  Alert,
  Card,
  DefinitionList,
  LoadingScreen,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
} from '../components/portal/ui'

const POLL_MS = 3000
const POLL_TIMEOUT_MS = 2 * 60 * 1000
const NEXT_STORAGE_KEY = 'kredix.kyc.next'

function readStoredNext() {
  try {
    return sessionStorage.getItem(NEXT_STORAGE_KEY) || ''
  } catch {
    return ''
  }
}

function storeNext(path) {
  try {
    if (path) sessionStorage.setItem(NEXT_STORAGE_KEY, path)
    else sessionStorage.removeItem(NEXT_STORAGE_KEY)
  } catch {
    /* ignore */
  }
}

function clearDiditQueryParams(searchParams, setSearchParams) {
  const keys = ['verificationSessionId', 'status', 'session_id', 'sessionId']
  if (!keys.some((key) => searchParams.has(key))) return
  const next = new URLSearchParams(searchParams)
  keys.forEach((key) => next.delete(key))
  setSearchParams(next, { replace: true })
}

export default function Kyc() {
  const { user, refreshUser } = useAuth()
  const navigate = useNavigate()
  const [params, setSearchParams] = useSearchParams()
  const [details, setDetails] = useState(null)
  const [kycStatus, setKycStatus] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [polling, setPolling] = useState(false)
  const [pollTimedOut, setPollTimedOut] = useState(false)
  const mountedRef = useRef(true)
  const refreshed = useRef(user?.kycVerified === true)
  const nextPath = params.get('next') || readStoredNext() || '/apply'

  const loadStatus = useCallback(async () => {
    try {
      const payload = await getKycStatus()
      if (mountedRef.current) setKycStatus(payload)
      return payload
    } catch (err) {
      if (mountedRef.current) setError(userMessageFromError(err, 'Could not load identity status.'))
      return null
    }
  }, [])

  useEffect(() => {
    mountedRef.current = true
    if (params.get('next')) storeNext(params.get('next'))
    clearDiditQueryParams(params, setSearchParams)
    void loadStatus().finally(() => {
      if (mountedRef.current) setLoading(false)
    })
    return () => { mountedRef.current = false }
    // Read callback parameters only on entry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const view = resolveKycView({ status: kycStatus, details })
  const verified = view.state === 'verified'

  useEffect(() => {
    if (loading) return
    let cancelled = false
    getKycDetails().then(data => {
      if (!cancelled) setDetails(data)
    }).catch(() => { /* Optional masked fields */ })
    return () => { cancelled = true }
  }, [loading, verified])

  useEffect(() => {
    if (!verified) {
      if (kycStatus) refreshed.current = false
      return
    }
    if (refreshed.current) return
    refreshed.current = true
    // The loan application reads verification from the access token.
    refreshAccessToken().catch(() => {}).then(() => refreshUser()).catch(() => {})
  }, [verified, kycStatus, refreshUser])

  useEffect(() => {
    if (!polling) return
    let cancelled = false
    const deadline = Date.now() + POLL_TIMEOUT_MS
    let timer
    async function tick() {
      const payload = await loadStatus()
      if (cancelled) return
      const pending = resolveKycView({ status: payload }).state === 'in_progress'
      if (pending && Date.now() + POLL_MS <= deadline) {
        timer = setTimeout(tick, POLL_MS)
        return
      }
      setPollTimedOut(pending)
      setPolling(false)
      setBusy(false)
    }
    timer = setTimeout(tick, POLL_MS)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [polling, loadStatus])

  const start = useCallback(
    async ({ redirect = false } = {}) => {
      setError('')
      setPollTimedOut(false)
      setBusy(true)
      storeNext(nextPath)

      try {
        const started = await startKycVerification()
        const verificationUrl = started?.verificationUrl
        if (!verificationUrl) {
          throw new Error('missing_verification_url')
        }

        if (redirect) {
          window.location.href = verificationUrl
          return
        }

        const { DiditSdk } = await import('@didit-protocol/sdk-web')
        DiditSdk.shared.onComplete = (result) => {
          if (!mountedRef.current) return
          if (result?.type === 'completed') {
            setPolling(true)
            return
          }
          if (result?.type === 'cancelled') {
            setBusy(false)
            void loadStatus()
            return
          }
          setBusy(false)
          setError(
            result?.error?.type === 'cameraAccessDenied'
              ? 'Camera access is needed to verify your ID. Allow it in your browser settings and try again.'
              : 'Verification could not be completed. Please try again.',
          )
          void loadStatus()
        }

        await DiditSdk.shared.startVerification({
          url: verificationUrl,
          configuration: { closeModalOnComplete: true },
        })
      } catch (err) {
        if (!mountedRef.current) return
        setBusy(false)
        setError(userMessageFromError(err, 'Verification is temporarily unavailable. Please try again.'))
      }
    },
    [loadStatus, nextPath],
  )

  const unavailable = !kycStatus
  const pending = view.state === 'in_progress'
  const underReview = view.state === 'under_review'
  const showStart = !unavailable && ['start', 'continue', 'retry'].includes(view.action)
  const detailFields = [
    ...(view.maskedName ? [{ label: 'Name on ID', value: view.maskedName }] : []),
    ...(view.dateOfBirth ? [{ label: 'Date of birth on ID', value: /^\d{4}-\d{2}-\d{2}$/.test(view.dateOfBirth) ? formatDate(view.dateOfBirth).replace(/^.*(\d{4})$/, '•• ••• $1') : '•••' }] : []),
  ]

  if (loading) return <LoadingScreen label="Loading identity status" />

  return (
    <div>
      <PageHeader
        eyebrow="Identity"
        title="Verify your identity"
      />

      {error && !verified ? (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      ) : null}

      {pollTimedOut && pending ? (
        <div className="mb-4">
          <Alert tone="info">Still checking. Refresh status to check again.</Alert>
        </div>
      ) : null}

      <Card className="mb-4">
        <div className="flex items-start gap-3">
          <span
            className={`inline-flex size-11 shrink-0 items-center justify-center rounded-full ${
              verified
                ? 'bg-[#E9F8EF] text-[#0F6B4F]'
                : underReview || pending || polling
                  ? 'bg-[#FFF8E8] text-[#7A5B00]'
                  : 'bg-[#EEF3F0] text-[#3D4A44]'
            }`}
          >
            {verified ? (
              <CheckCircle2 className="size-5" aria-hidden />
            ) : underReview || pending || polling ? (
              <LoaderCircle className={`size-5 ${polling || busy ? 'animate-spin' : ''}`} aria-hidden />
            ) : (
              <ShieldCheck className="size-5" aria-hidden />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] uppercase tracking-[0.08em] text-[#68736C]">Account status</p>
            <p className="mt-1 text-[22px] font-semibold tracking-[-0.03em]">
              {unavailable ? 'Identity status unavailable' : view.title}
            </p>
            <p className="mt-2 text-[14.5px] leading-relaxed text-[#68736C]">
              {unavailable ? 'Refresh status to check again.' : view.body}
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          {verified ? (
            <PrimaryButton type="button" onClick={() => navigate(nextPath)}>
              Continue to apply
            </PrimaryButton>
          ) : !showStart ? null : (
            <>
              <PrimaryButton type="button" disabled={busy} onClick={() => start({ redirect: false })}>
                {busy && !polling ? 'Opening verification…' : polling ? 'Checking…' : kycActionLabel(view.action === 'retry' ? 'FAILED' : pending ? 'PENDING' : '')}
              </PrimaryButton>
              <SecondaryButton type="button" disabled={busy} onClick={() => start({ redirect: true })}>
                Open in browser
              </SecondaryButton>
            </>
          )}
          {(unavailable || (pollTimedOut && pending) || (error && showStart)) && (
            <button type="button" className="text-[14px] font-medium text-[#0F6B4F]" disabled={busy}
              onClick={async () => {
                setBusy(true)
                setError('')
                await loadStatus()
                setBusy(false)
              }}>
              Refresh status
            </button>
          )}
        </div>

        {showStart ? (
          <p className="mt-4 text-[12.5px] leading-relaxed text-[#68736C]">
            Camera access requires HTTPS (or localhost). If the camera fails in the modal, use{' '}
            <span className="font-medium text-[#3D4A44]">Open in browser</span>.
          </p>
        ) : null}
      </Card>

      {detailFields.length > 0 && <Card><DefinitionList items={detailFields} /></Card>}
    </div>
  )
}
