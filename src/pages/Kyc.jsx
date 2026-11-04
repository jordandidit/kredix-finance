import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { messageFromError, userMessageFromError } from '../api/errors'
import { useAuth } from '../auth/AuthContext'
import { getKycDetails, getKycStatus, startKycVerification } from '../services/kycService'
import {
  flattenKycFields,
  kycStatusHeadline,
  kycVerifiedFromPayload,
} from '../utils/kycDisplay'
import {
  Alert,
  Card,
  DefinitionList,
  Field,
  LoadingScreen,
  PageHeader,
  PrimaryButton,
  inputClass,
} from '../components/portal/ui'

const IMAGE_ACCEPT = 'image/jpeg,image/png,image/jpg,image/webp,.jpg,.jpeg,.png,.webp'
const MAX_BYTES = 10 * 1024 * 1024

const ID_TYPE_OPTIONS = [
  { value: 'IDENTITY_CARD', label: 'National ID / identity card' },
  { value: 'PASSPORT', label: 'Passport' },
]

function validateImage(file, label) {
  if (!file) return `${label} is required.`
  if (file.size > MAX_BYTES) return `${label} must be 10 MB or smaller.`
  if (file.type && !String(file.type).startsWith('image/')) {
    return `${label} must be an image (JPG, PNG, or WebP).`
  }
  return null
}

export default function Kyc() {
  const { user, refreshUser } = useAuth()
  const [params] = useSearchParams()
  const [details, setDetails] = useState(null)
  const [kycStatus, setKycStatus] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const [idType, setIdType] = useState('IDENTITY_CARD')
  const [selfie, setSelfie] = useState(null)
  const [liveness, setLiveness] = useState([])
  const [documentFile, setDocumentFile] = useState(null)
  const [documentBack, setDocumentBack] = useState(null)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const [detailsResult, statusResult] = await Promise.allSettled([
        getKycDetails(),
        getKycStatus(),
      ])
      setDetails(detailsResult.status === 'fulfilled' ? detailsResult.value : null)
      setKycStatus(statusResult.status === 'fulfilled' ? statusResult.value : null)
      if (detailsResult.status === 'rejected' && statusResult.status === 'rejected') {
        setError(messageFromError(detailsResult.reason, 'Could not load identity details.'))
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const startVerification = async (event) => {
    event.preventDefault()
    setError('')
    setMessage('')

    const errors = [
      validateImage(selfie, 'Selfie'),
      validateImage(documentFile, 'ID document (front)'),
    ]
    if (!liveness.length) errors.push('Add at least one liveness photo.')
    else {
      for (const file of liveness) {
        const err = validateImage(file, 'Liveness photo')
        if (err) {
          errors.push(err)
          break
        }
      }
    }
    if (documentBack) {
      const backErr = validateImage(documentBack, 'ID document (back)')
      if (backErr) errors.push(backErr)
    }
    const firstError = errors.find(Boolean)
    if (firstError) {
      setError(firstError)
      return
    }

    setBusy(true)
    try {
      const result = await startKycVerification({
        country: 'RW',
        idType,
        selfie,
        liveness,
        document: documentFile,
        documentBack: documentBack || undefined,
      })
      setMessage('Verification submitted. You can refresh this page to see the latest status.')
      setSelfie(null)
      setLiveness([])
      setDocumentFile(null)
      setDocumentBack(null)
      await refreshUser()
      await load()
    } catch (err) {
      setError(userMessageFromError(err, 'Identity verification could not be started.'))
    } finally {
      setBusy(false)
    }
  }

  const verified =
    Boolean(user?.kycVerified) ||
    kycVerifiedFromPayload(kycStatus) ||
    kycVerifiedFromPayload(details)
  const remoteStatus = kycStatusHeadline(kycStatus) || kycStatusHeadline(details)
  const statusFields = flattenKycFields(kycStatus)
  const detailFields = flattenKycFields(details)
  const next = params.get('next') || '/apply'
  const blockedFromApply = params.get('reason') === 'kyc-required'

  if (loading) return <LoadingScreen label="Loading identity status" />

  return (
    <div>
      <PageHeader
        eyebrow="Identity"
        title="Verify your identity"
        description={
          verified
            ? 'Your identity status is verified on your account.'
            : 'Upload a selfie, liveness photos, and your Rwandan ID so we can confirm your identity.'
        }
      />
      {error ? (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      ) : null}
      {message ? (
        <div className="mb-4">
          <Alert tone="success">{message}</Alert>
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

      <Card className="mb-4">
        <p className="text-[13px] uppercase tracking-[0.08em] text-[#68736C]">Account status</p>
        <p className="mt-1 text-[22px] font-semibold tracking-[-0.03em]">
          {verified ? 'Verified' : remoteStatus || 'Not verified'}
        </p>
        <p className="mt-2 text-[14.5px] leading-relaxed text-[#68736C]">
          {verified
            ? 'Your identity has been verified. You can continue to a financing application.'
            : 'Verification is still in progress. Refresh this page after you finish submitting your photos.'}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to={next}
            className="inline-flex min-h-12 items-center rounded-full bg-[#073D2D] px-6 text-[14.5px] font-semibold text-white"
          >
            {verified ? 'Continue to apply' : 'Continue without verifying'}
          </Link>
          <button
            type="button"
            className="text-[14px] font-medium text-[#0F6B4F]"
            onClick={() => refreshUser().then(load)}
          >
            Refresh status
          </button>
        </div>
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
          <h2 className="text-[16px] font-semibold">Submit documents</h2>
          <p className="mt-1 text-[13px] text-[#68736C]">
            Use a Rwanda national ID or passport. Capture clear photos in good light — up to 10 MB
            each.
          </p>
          <form className="mt-5 grid gap-4 md:grid-cols-2" onSubmit={startVerification}>
            <Field label="ID type">
              <select
                className={inputClass}
                value={idType}
                onChange={(event) => setIdType(event.target.value)}
                disabled={busy}
              >
                {ID_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Selfie" hint="Clear face photo · required">
              <input
                className={inputClass}
                type="file"
                accept={IMAGE_ACCEPT}
                capture="user"
                disabled={busy}
                onChange={(event) => setSelfie(event.target.files?.[0] || null)}
              />
            </Field>
            <Field
              label="Liveness photos"
              hint="Add one or more clear face photos · required"
            >
              <input
                className={inputClass}
                type="file"
                accept={IMAGE_ACCEPT}
                capture="user"
                multiple
                disabled={busy}
                onChange={(event) => setLiveness(Array.from(event.target.files || []))}
              />
            </Field>
            <Field label="ID document (front)" hint="Required">
              <input
                className={inputClass}
                type="file"
                accept={IMAGE_ACCEPT}
                capture="environment"
                disabled={busy}
                onChange={(event) => setDocumentFile(event.target.files?.[0] || null)}
              />
            </Field>
            <Field label="ID document (back)" hint="Optional for some ID types">
              <input
                className={inputClass}
                type="file"
                accept={IMAGE_ACCEPT}
                capture="environment"
                disabled={busy}
                onChange={(event) => setDocumentBack(event.target.files?.[0] || null)}
              />
            </Field>
            <div className="md:col-span-2">
              <PrimaryButton type="submit" disabled={busy}>
                {busy ? 'Submitting…' : 'Submit for verification'}
              </PrimaryButton>
            </div>
          </form>
        </Card>
      ) : null}
    </div>
  )
}
