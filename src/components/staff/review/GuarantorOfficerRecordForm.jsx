import { useState } from 'react'
import { Field, PrimaryButton, SecondaryButton, inputClass, textareaClass } from '../../portal/ui'
import {
  OFFICER_METHODS,
  OFFICER_OUTCOMES,
  buildOfficerGuarantorRecord,
  emptyOfficerRecord,
  officerRecordErrors,
} from '../../../utils/guarantorRecord'

/**
 * Lets a loan officer record the guarantor's own confirmation and finances when the guarantor
 * has no email or didn't use the link. Shown only behind GUARANTOR_OFFICER_RECORD.
 */
export default function GuarantorOfficerRecordForm({ guarantorId, busy, onSave }) {
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(emptyOfficerRecord)
  const [errors, setErrors] = useState({})
  const [failure, setFailure] = useState('')

  if (!guarantorId) return null

  const set = key => event => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value
    setForm(current => ({ ...current, [key]: value }))
  }
  const error = key => (errors[key] ? <p className="mt-1 text-[12.5px] text-[#B42318]">{errors[key]}</p> : null)

  const submit = async event => {
    event.preventDefault()
    const found = officerRecordErrors(form)
    setErrors(found)
    if (Object.keys(found).length) return
    setFailure('')
    try {
      await onSave(guarantorId, buildOfficerGuarantorRecord(form))
    } catch (err) {
      setFailure(err?.message || 'Could not save the confirmation.')
    }
  }

  const confirmed = form.outcome === 'CONFIRMED'
  return (
    <div className="mt-3">
      <SecondaryButton type="button" aria-expanded={open} className="min-h-10 px-4 text-[13.5px]"
        onClick={() => setOpen(value => !value)}>
        {open ? 'Hide' : 'Record guarantor confirmation'}
      </SecondaryButton>
      {open ? (
        <form noValidate onSubmit={submit}
          className="mt-3 grid gap-3 rounded-[12px] border border-[#E4E9E6] bg-[#FAFBFA] p-3 md:grid-cols-2">
          <p className="md:col-span-2 text-[12.5px] text-[#68736C]">
            Use this when the guarantor has no email or didn’t use the link. Record only what the guarantor
            told you themselves, and how you confirmed it.
          </p>
          <Field label="Outcome" required>
            <select className={inputClass} value={form.outcome} onChange={set('outcome')}>
              <option value="">Choose…</option>
              {OFFICER_OUTCOMES.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            {error('outcome')}
          </Field>
          <Field label="How you confirmed it" required>
            <select className={inputClass} value={form.method} onChange={set('method')}>
              <option value="">Choose…</option>
              {OFFICER_METHODS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
            {error('method')}
          </Field>
          <div className="md:col-span-2">
            <Field label="Evidence" required hint="Who you spoke to, when, and what you checked (ID, payslip, statement).">
              <textarea className={textareaClass} rows={3} value={form.evidenceNotes} onChange={set('evidenceNotes')} />
              {error('evidenceNotes')}
            </Field>
          </div>
          {confirmed ? (
            <>
              <Field label="Guarantor's monthly income (RWF)" required>
                <input className={inputClass} inputMode="numeric" value={form.monthlyIncome} onChange={set('monthlyIncome')} />
                {error('monthlyIncome')}
              </Field>
              <Field label="Guarantor's monthly obligations (RWF)" required>
                <input className={inputClass} inputMode="numeric" value={form.monthlyObligations} onChange={set('monthlyObligations')} />
                {error('monthlyObligations')}
              </Field>
              <Field label="Already a guarantor for other loans?" required>
                <select className={inputClass} value={form.guaranteesOthers} onChange={set('guaranteesOthers')}>
                  <option value="">Choose…</option>
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                </select>
                {error('guaranteesOthers')}
              </Field>
              {form.guaranteesOthers === 'yes' ? (
                <Field label="Monthly instalments already guaranteed (RWF)" required>
                  <input className={inputClass} inputMode="numeric" value={form.installmentsGuaranteedForOthers}
                    onChange={set('installmentsGuaranteedForOthers')} />
                  {error('installmentsGuaranteedForOthers')}
                </Field>
              ) : null}
              <label className="md:col-span-2 flex items-start gap-2 text-[14px] text-[#3D4A44]">
                <input type="checkbox" className="mt-1" checked={form.declarationByGuarantor} onChange={set('declarationByGuarantor')} />
                The guarantor read and accepted the guarantor declaration themselves.
              </label>
              <div className="md:col-span-2">{error('declarationByGuarantor')}</div>
            </>
          ) : null}
          {failure ? <p role="alert" className="md:col-span-2 text-[13px] text-[#B42318]">{failure}</p> : null}
          <div className="md:col-span-2">
            <PrimaryButton type="submit" disabled={Boolean(busy)}>Save confirmation</PrimaryButton>
          </div>
        </form>
      ) : null}
    </div>
  )
}
