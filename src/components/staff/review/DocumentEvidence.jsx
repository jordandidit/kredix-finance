import { useEffect, useState } from 'react'
import { listEmployerConfirmations, recordEmployerConfirmation } from '../../../services/adminLendingService'
import { userMessageFromError } from '../../../api/errors'
import { Alert, Field, PrimaryButton, SecondaryButton, inputClass, textareaClass } from '../../portal/ui'

const methods = { PHONE: 'Phone', EMAIL: 'Email', IN_PERSON: 'In person', LETTER: 'Letter from the employer' }
const outcomes = { CONFIRMED: 'Confirmed as declared', DISCREPANCY: 'Discrepancy' }
const proofs = {
  LAND_TITLE: 'Land / property title',
  VEHICLE_REGISTRATION: 'Vehicle registration (log book)',
  PURCHASE_INVOICE: 'Purchase invoice or receipt',
  SALE_AGREEMENT: 'Sale or transfer agreement',
  OTHER: 'Other',
}

function choices(labels) {
  return Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)
}

export function EmployerConfirmation({ loanId, employment, canPatch, busy }) {
  const [latest, setLatest] = useState(null)
  const [saving, setSaving] = useState(false)
  const [outcome, setOutcome] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const employer = employment?.employerOrBusinessName?.trim()
  const eligible = employer && employment.employmentStatus === 'EMPLOYED'
  useEffect(() => {
    let active = true
    listEmployerConfirmations(loanId)
      .then(rows => { if (active) setLatest(rows?.[0] || null) })
      .catch(err => { if (active) setError(userMessageFromError(err, 'Could not load employer confirmations.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [loanId, employer, employment?.employmentStatus])

  if (!latest && (!eligible || !canPatch) && !error) return null
  const today = new Date()
  const maxDate = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
  const submit = async event => {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    const text = key => fields.get(key)?.trim() || null
    const data = {
      contactName: text('contactName'), contactPosition: text('contactPosition'),
      contactDetail: text('contactDetail'), method: text('method'), confirmedOn: text('confirmedOn'),
      outcome, notes: text('notes'),
    }
    if (!data.contactName || (outcome === 'DISCREPANCY' && !data.notes)) {
      setError('Enter the contact name and describe any discrepancy.')
      return
    }
    setSaving(true)
    setError('')
    try {
      setLatest(await recordEmployerConfirmation(loanId, data))
      form.reset()
      setOutcome('')
    } catch (err) {
      setError(userMessageFromError(err, 'Could not record the confirmation.'))
    } finally {
      setSaving(false)
    }
  }
  return (
    <div className="my-4 space-y-3 rounded-xl border border-[#D5DFD9] p-4 text-sm">
      <h3 className="font-semibold">Employer confirmation · S3A_03</h3>
      {error && <Alert>{error}</Alert>}
      {latest && <div role="status" className="space-y-1">
        <p>{latest.declaredEmployer} · {outcomes[latest.outcome]} · {latest.confirmedOn}</p>
        <p>{[latest.contactName, latest.contactPosition, methods[latest.method], latest.contactDetail].filter(Boolean).join(' · ')}</p>
        {latest.notes && <p>{latest.notes}</p>}
        {latest.current === false && <Alert tone="warning">Confirmed with a previous employer. Confirm again.</Alert>}
      </div>}
      {eligible && canPatch && <details>
        <summary className="cursor-pointer font-medium text-[#0F6B4F]">Confirm with employer · {employer}</summary>
        <form className="mt-3 grid gap-3 md:grid-cols-2" onSubmit={submit}>
          <Field label="Contact name" required><input className={inputClass} name="contactName" required maxLength={255} /></Field>
          <Field label="Position"><input className={inputClass} name="contactPosition" maxLength={255} /></Field>
          <Field label="Phone or email used"><input className={inputClass} name="contactDetail" maxLength={255} /></Field>
          <Field label="Method" required hint="Use Letter only for a direct reply to your request.">
            <select className={inputClass} required name="method"><option value="">Choose method</option>{choices(methods)}</select>
          </Field>
          <Field label="Confirmation date" required><input type="date" className={inputClass} name="confirmedOn" required max={maxDate} /></Field>
          <Field label="Outcome" required>
            <select className={inputClass} required value={outcome} onChange={event => setOutcome(event.target.value)}>
              <option value="">Choose outcome</option>{choices(outcomes)}
            </select>
          </Field>
          {outcome === 'DISCREPANCY' && <Field label="Describe discrepancy" required>
            <textarea name="notes" className={textareaClass} maxLength={4000} required />
          </Field>}
          <PrimaryButton type="submit" disabled={loading || saving || Boolean(busy)}>Add confirmation</PrimaryButton>
        </form>
      </details>}
    </div>
  )
}

export function OwnershipLink({ doc, collateral = [], canPatch, busy, onLink }) {
  const [item, setItem] = useState(doc.collateralId || '')
  const [proof, setProof] = useState(doc.ownershipProofType || '')
  const items = (collateral || []).filter(row => row.id)
  const linked = items.find(row => row.id === doc.collateralId)
  const editable = canPatch && doc.status !== 'REJECTED'
  if (!doc.collateralId && (!editable || !items.length)) return null
  return (
    <div className="w-full space-y-2 rounded-xl bg-[#F5F8F6] p-3 text-sm">
      {doc.collateralId && <p>Linked to {linked?.description || doc.collateralId} · {proofs[doc.ownershipProofType]}</p>}
      {editable && <div className="flex flex-wrap items-end gap-2">
        <Field label="Proves ownership of">
          <select className={inputClass} value={item} onChange={event => setItem(event.target.value)}>
            <option value="">Select collateral</option>
            {items.map(row => <option key={row.id} value={row.id}>{row.description || row.id}</option>)}
          </select>
        </Field>
        <Field label="Proof type">
          <select className={inputClass} value={proof} onChange={event => setProof(event.target.value)}>
            <option value="">Select proof</option>{choices(proofs)}
          </select>
        </Field>
        <SecondaryButton disabled={Boolean(busy) || !items.some(row => row.id === item) || !proof ||
          (item === doc.collateralId && proof === doc.ownershipProofType)}
          onClick={() => onLink(doc.id, { collateralId: item, proofType: proof })}>
          {doc.collateralId ? 'Replace link' : 'Link document'}
        </SecondaryButton>
        {doc.collateralId && <SecondaryButton disabled={Boolean(busy)} onClick={() => onLink(doc.id, null)}>Remove link</SecondaryButton>}
      </div>}
      <p className="text-xs">S5_03 · Linking leaves document verification and ownership assessment unchanged.</p>
    </div>
  )
}
