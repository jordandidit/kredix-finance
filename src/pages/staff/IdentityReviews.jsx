import { useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { messageFromError } from '../../api/errors'
import { useAuth } from '../../auth/AuthContext'
import { canReviewKycIdentity } from '../../auth/roles'
import {
  Alert, Card, DestructiveButton, EmptyState, Field, LoadingScreen, PageHeader,
  PrimaryButton, SecondaryButton, textareaClass,
} from '../../components/portal/ui'
import { decideIdentityReview, listIdentityReviews, listVerifiedMismatches } from '../../services/kycService'

function heldSince(value) {
  const minutes = Math.floor((Date.now() - Date.parse(value)) / 60000)
  if (!Number.isFinite(minutes)) return '—'
  if (minutes < 1) return 'Just now'
  const relative = new Intl.RelativeTimeFormat('en')
  if (minutes < 60) return relative.format(-minutes, 'minute')
  if (minutes < 1440) return relative.format(-Math.floor(minutes / 60), 'hour')
  return relative.format(-Math.floor(minutes / 1440), 'day')
}

function DecisionDialog({ row, decision, onClose, onSuccess, onInvalid }) {
  const dialog = useRef(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const approve = decision === 'APPROVE'
  const Confirm = approve ? PrimaryButton : DestructiveButton

  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])

  async function submit(event) {
    event.preventDefault()
    if (busy || !reason.trim() || reason.length > 1000) return
    setBusy(true)
    setError('')
    try {
      await decideIdentityReview(row.verificationId, decision, reason.trim())
      onSuccess(row.verificationId, approve ? 'Verification approved.' : 'Verification rejected.')
    } catch (err) {
      const message = messageFromError(err, 'Could not record the decision.')
      if (err.status === 400 || err.status === 404) {
        onInvalid(err.status, message)
        return
      }
      setError(message)
      setBusy(false)
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="decision-title" onCancel={event => {
      if (busy) event.preventDefault()
      else onClose()
    }} className="m-auto w-[min(92vw,30rem)] rounded-2xl p-6 backdrop:bg-black/40">
      <form onSubmit={submit} className="space-y-4">
        <h2 id="decision-title" className="text-xl font-semibold">{approve ? 'Approve' : 'Reject'} verification?</h2>
        <p className="break-words text-sm">Account: {row.accountName || '—'}<br />Name on ID: {row.nameOnId || '—'}</p>
        <p>{approve ? 'The borrower will be verified and can apply for loans.' : 'The verification will be marked as failed.'}</p>
        <Field label="Reason" required hint={`${reason.length}/1000`}>
          <textarea className={textareaClass} required maxLength={1000} rows={4} disabled={busy}
            value={reason} onChange={event => setReason(event.target.value)} />
        </Field>
        {error && <Alert>{error}</Alert>}
        <div className="flex flex-wrap justify-end gap-2">
          <SecondaryButton disabled={busy} onClick={onClose}>Cancel</SecondaryButton>
          <Confirm type="submit" disabled={busy || !reason.trim()}>
            {busy ? 'Saving…' : approve ? 'Confirm approval' : 'Confirm rejection'}
          </Confirm>
        </div>
      </form>
    </dialog>
  )
}

function ReviewList({ pending }) {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [unavailable, setUnavailable] = useState(false)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [selection, setSelection] = useState(null)
  const [decisionError, setDecisionError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    const list = pending ? listIdentityReviews : listVerifiedMismatches
    list().then(data => {
      if (!cancelled) setRows(Array.isArray(data) ? data : [])
    }).catch(err => {
      if (cancelled) return
      if (err.status === 404) setUnavailable(true)
      else setError(messageFromError(err, 'Could not load identity reviews.'))
    }).finally(() => {
      if (!cancelled) setLoading(false)
    })
    return () => { cancelled = true }
  }, [pending, attempt])

  useEffect(() => {
    if (!success) return
    const timer = setTimeout(() => setSuccess(''), 4000)
    return () => clearTimeout(timer)
  }, [success])

  function choose(row, decision) {
    setDecisionError('')
    setSuccess('')
    setSelection({ row, decision })
  }

  if (unavailable) return <EmptyState title="Not available yet" />
  return (
    <div className="space-y-4">
      {!pending && <Alert tone="info">Verified before name checks were enforced. No automatic action; handle these individually.</Alert>}
      {decisionError && <Alert>{decisionError}</Alert>}
      {success && <div role="status" className="fixed bottom-6 right-6 z-50 shadow-lg"><Alert tone="success">{success}</Alert></div>}
      {loading ? <LoadingScreen label="Loading identity reviews" /> : error ? (
        <>
          <Alert>{error}</Alert>
          <SecondaryButton onClick={() => setAttempt(value => value + 1)}>Try again</SecondaryButton>
        </>
      ) : !rows.length ? (
        <EmptyState title={pending ? 'No pending reviews' : 'No verified mismatches'} />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm [&_td]:p-3 [&_th]:p-3">
              <thead className="bg-[#F5F8F6] text-[#3D4A44]">
                <tr>
                  <th>Account name</th><th>Name on ID</th><th>Date of birth on ID</th>
                  {pending && <><th>ID type / country</th><th>Held since</th><th>Decision</th></>}
                </tr>
              </thead>
              <tbody>
                {rows.map(row => (
                  <tr key={pending ? row.verificationId : row.userId} className="border-b border-[#E4EBE7]">
                    <td className="font-medium">
                      {row.accountName || '—'}
                      {pending && row.alreadyVerified && (
                        <span className="mt-1 block w-fit rounded-full bg-[#E9F8EF] px-2 py-1 text-xs text-[#0F6B4F]">Already verified</span>
                      )}
                    </td>
                    <td>{row.nameOnId || '—'}</td>
                    <td className="whitespace-nowrap">{row.dateOfBirthOnId || '—'}</td>
                    {pending && <>
                      <td>{[row.idType, row.country].filter(Boolean).join(' / ') || '—'}</td>
                      <td><time dateTime={row.heldAt} title={row.heldAt}>{heldSince(row.heldAt)}</time></td>
                      <td>
                        <div className="flex gap-2">
                          <PrimaryButton onClick={() => choose(row, 'APPROVE')}>Approve</PrimaryButton>
                          <DestructiveButton onClick={() => choose(row, 'REJECT')}>Reject</DestructiveButton>
                        </div>
                      </td>
                    </>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      {selection && <DecisionDialog {...selection} onClose={() => setSelection(null)}
        onSuccess={(id, message) => {
          setSelection(null)
          setRows(current => current.filter(row => row.verificationId !== id))
          setSuccess(message)
        }}
        onInvalid={(status, message) => {
          setSelection(null)
          if (status === 404) setUnavailable(true)
          else {
            setDecisionError(message)
            setAttempt(value => value + 1)
          }
        }} />}
    </div>
  )
}

export default function IdentityReviews() {
  const { user } = useAuth()
  const [pending, setPending] = useState(true)
  if (!canReviewKycIdentity(user)) return <Navigate to="/staff/dashboard" replace />
  return (
    <div>
      <PageHeader eyebrow="Operations" title="Identity reviews" />
      <div className="mb-5 flex gap-5 border-b border-[#E4EBE7]">
        {['Pending', 'Already verified'].map((label, index) => (
          <button key={label} type="button" aria-pressed={pending === (index === 0)}
            className="border-b-2 border-transparent py-3 text-sm font-semibold text-[#68736C] aria-pressed:border-[#0F6B4F] aria-pressed:text-[#0F6B4F]"
            onClick={() => setPending(index === 0)}>{label}</button>
        ))}
      </div>
      <ReviewList key={String(pending)} pending={pending} />
    </div>
  )
}
