import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCircle2, IdCard, LoaderCircle, ShieldCheck } from 'lucide-react'
import { messageFromError, userMessageFromError } from '../api/errors'
import { refreshAccessToken } from '../api/http'
import { useAuth } from '../auth/AuthContext'
import { getKycDetails, getKycStatus, startKycVerification } from '../services/kycService'
import {
  flattenKycFields,
  kycActionLabel,
  kycFailureMessage,
  kycStatusHeadline,
  kycVerifiedFromPayload,
  normalizeKycStatus,
} from '../utils/kycDisplay'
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
  const pollTimer = useRef(null)
  const mountedRef = useRef(true)

  const nextPath = params.get('next') || readStoredNext() || '/apply'
  const blockedFromApply = params.get('reason') === 'kyc-required'
  const returnedFromDidit = Boolean(
    params.get('verificationSessionId') ||
      params.get('session_id') ||
      params.get('sessionId') ||
      params.get('status'),
  )

  const stopPolling = useCallback(() => {
    if (pollTimer.current) {
      clearTimeout(pollTimer.current)
      pollTimer.current = null
    }
    if (mountedRef.current) setPolling(false)
  }, [])

  const loadStatus = useCallback(async () => {
    const [detailsResult, statusResult] = await Promise.allSettled([getKycDetails(), getKycStatus()])
    if (!mountedRef.current) return null

    const nextDetails = detailsResult.status === 'fulfilled' ? detailsResult.value : null
    const nextStatus = statusResult.status === 'fulfilled' ? statusResult.value : null
    setDetails(nextDetails)
    setKycStatus(nextStatus)

    if (detailsResult.status === 'rejected' && statusResult.status === 'rejected') {
      setError(messageFromError(detailsResult.reason, 'Could not load identity status.'))
    }

    return nextStatus
  }, [])

  const afterVerified = useCallback(async () => {
    try {
      await refreshAccessToken()
    } catch {
      /* JWT refresh is best-effort; still reload profile below */
    }
    try {
      await refreshUser()
    } catch {
      /* ignore profile refresh errors; status payload already shows verified */
    }
  }, [refreshUser])

  const pollUntilSettled = useCallback(async () => {
    stopPolling()
    setPolling(true)
    setPollTimedOut(false)
    setBusy(true)
    const startedAt = Date.now()

    const tick = async () => {
      if (!mountedRef.current) return
      let statusPayload = null
      try {
        statusPayload = await loadStatus()
      } catch {
        statusPayload = null
      }

      const status = normalizeKycStatus(statusPayload)
      if (status && status !== 'PENDING') {
        if (kycVerifiedFromPayload(statusPayload)) await afterVerified()
        setBusy(false)
        setPolling(false)
        return
      }

      if (Date.now() - startedAt > POLL_TIMEOUT_MS) {
        setBusy(false)
        setPolling(false)
        setPollTimedOut(true)
        return
      }

      pollTimer.current = setTimeout(tick, POLL_MS)
    }

    await tick()
  }, [afterVerified, loadStatus, stopPolling])

  useEffect(() => {
    mountedRef.current = true
    if (params.get('next')) storeNext(params.get('next'))

    ;(async () => {
      setLoading(true)
      setError('')
      try {
        const statusPayload = await loadStatus()
        if (returnedFromDidit) {
          clearDiditQueryParams(params, setSearchParams)
          const status = normalizeKycStatus(statusPayload)
          if (status === 'PENDING' || !statusPayload) {
            await pollUntilSettled()
          } else if (kycVerifiedFromPayload(statusPayload)) {
            await afterVerified()
          }
        }
      } finally {
        if (mountedRef.current) setLoading(false)
      }
    })()

    return () => {
      mountedRef.current = false
      stopPolling()
    }
    // Initial mount / return-from-Didit only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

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
            void pollUntilSettled()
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
        const status = err?.status
        if (status === 400) {
          setError('Verification is temporarily unavailable. Please try again.')
        } else {
          setError(
            userMessageFromError(err, 'Verification is temporarily unavailable. Please try again.'),
          )
        }
      }
    },
    [loadStatus, nextPath, pollUntilSettled],
  )

  const verified =
    Boolean(user?.kycVerified) ||
    kycVerifiedFromPayload(kycStatus) ||
    kycVerifiedFromPayload(details)
  const statusKey = normalizeKycStatus(kycStatus || details)
  const remoteStatus = kycStatusHeadline(kycStatus) || kycStatusHeadline(details)
  const statusFields = flattenKycFields(kycStatus)
  const detailFields = flattenKycFields(details)
  const underReview = statusKey === 'UNDER_REVIEW' || statusKey === 'IN_REVIEW'
  const failed = statusKey === 'FAILED'
  const pending = statusKey === 'PENDING'
  const canStart = !verified && !underReview && !busy

  if (loading) return <LoadingScreen label="Loading identity status" />

  return (
    <div>
      <PageHeader
        eyebrow="Identity"
        title="Verify your identity"
        description={
          verified
            ? 'Your identity is verified on your account.'
            : 'Confirm your identity with a secure Didit check. Kredix never handles your ID photos in the browser.'
        }
      />

      {error ? (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      ) : null}

      {blockedFromApply && !verified ? (
        <div className="mb-4">
          <Alert tone="warning">
            Your application could not be submitted until identity verification is complete. Verify
            below, then continue to apply.
          </Alert>
        </div>
      ) : null}

      {failed && !busy ? (
        <div className="mb-4">
          <Alert tone="warning">{kycFailureMessage(kycStatus?.resultCode || details?.resultCode)}</Alert>
        </div>
      ) : null}

      {pollTimedOut && pending ? (
        <div className="mb-4">
          <Alert tone="info">Still checking — we&apos;ll update this shortly. You can refresh status anytime.</Alert>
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
              {verified ? 'Verified' : remoteStatus || 'Not verified yet'}
            </p>
            <p className="mt-2 text-[14.5px] leading-relaxed text-[#68736C]">
              {verified
                ? 'Your identity has been verified. You can continue to a financing application.'
                : underReview
                  ? "We're reviewing your documents. This can take a little while."
                  : pending || polling
                    ? busy || polling
                      ? 'Checking your verification…'
                      : 'Your verification is in progress. Continue when you are ready.'
                    : 'Start a secure identity check. You will complete selfie and document capture in Didit.'}
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          {verified ? (
            <PrimaryButton type="button" onClick={() => navigate(nextPath)}>
              Continue to apply
            </PrimaryButton>
          ) : underReview ? null : (
            <>
              <PrimaryButton type="button" disabled={!canStart} onClick={() => start({ redirect: false })}>
                {busy && !polling ? 'Opening verification…' : polling ? 'Checking…' : kycActionLabel(statusKey)}
              </PrimaryButton>
              <SecondaryButton type="button" disabled={!canStart} onClick={() => start({ redirect: true })}>
                Open in browser
              </SecondaryButton>
            </>
          )}
          <button
            type="button"
            className="text-[14px] font-medium text-[#0F6B4F]"
            disabled={busy}
            onClick={() => {
              setError('')
              setPollTimedOut(false)
              void loadStatus().then((payload) => {
                if (kycVerifiedFromPayload(payload)) void afterVerified()
              })
            }}
          >
            Refresh status
          </button>
        </div>

        {!verified && !underReview ? (
          <p className="mt-4 text-[12.5px] leading-relaxed text-[#68736C]">
            Camera access requires HTTPS (or localhost). If the camera fails in the modal, use{' '}
            <span className="font-medium text-[#3D4A44]">Open in browser</span>.
          </p>
        ) : null}
      </Card>

      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="text-[16px] font-semibold">Verification status</h2>
          <p className="mt-1 text-[13px] text-[#68736C]">Current identity check for your account.</p>
          {statusFields.length ? (
            <div className="mt-4">
              <DefinitionList items={statusFields} />
            </div>
          ) : (
            <p className="mt-3 text-[14.5px] text-[#68736C]">No identity status to show yet.</p>
          )}
        </Card>
        <Card>
          <h2 className="text-[16px] font-semibold">Identity details</h2>
          <p className="mt-1 text-[13px] text-[#68736C]">Details from your verified ID.</p>
          {detailFields.length ? (
            <div className="mt-4">
              <DefinitionList items={detailFields} />
            </div>
          ) : (
            <p className="mt-3 text-[14.5px] text-[#68736C]">No identity details to show yet.</p>
          )}
        </Card>
      </div>

      {!verified ? (
        <Card>
          <div className="flex items-start gap-3">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-[#E8F3EE] text-[#0F6B4F]">
              <IdCard className="size-5" aria-hidden />
            </span>
            <div>
              <h2 className="text-[16px] font-semibold">How verification works</h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[14px] leading-relaxed text-[#3D4A44]">
                <li>Kredix opens a secure Didit session — you never upload ID photos into this app.</li>
                <li>Complete selfie, liveness, and document capture in the Didit flow.</li>
                <li>We only mark you verified after our servers receive Didit&apos;s result.</li>
              </ul>
              {nextPath && nextPath !== '/kyc' ? (
                <p className="mt-4 text-[13.5px] text-[#68736C]">
                  After verifying you can{' '}
                  <Link to={nextPath} className="font-semibold text-[#0F6B4F]">
                    continue where you left off
                  </Link>
                  .
                </p>
              ) : null}
            </div>
          </div>
        </Card>
      ) : null}
    </div>
  )
}
