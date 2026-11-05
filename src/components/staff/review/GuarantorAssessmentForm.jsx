import { useEffect, useState } from 'react'
import { Field, PrimaryButton, SecondaryButton, inputClass, textareaClass } from '../../portal/ui'
import { ActionFeedback } from './ActionFeedback'

export const GUARANTOR_ASSESSMENT_STATUS_OPTIONS = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'ACCEPTED', label: 'Accepted' },
  { value: 'REJECTED', label: 'Rejected' },
]

function emptyForm() {
  return {
    status: 'PENDING',
    identityVerified: false,
    contactVerified: false,
    relationshipVerified: false,
    employmentOrIncomeVerified: false,
    documentsVerified: false,
    assessmentNotes: '',
  }
}

function formFromAssessment(assessment) {
  if (!assessment) return emptyForm()
  return {
    status: assessment.status || 'PENDING',
    identityVerified: Boolean(assessment.identityVerified),
    contactVerified: Boolean(assessment.contactVerified),
    relationshipVerified: Boolean(assessment.relationshipVerified),
    employmentOrIncomeVerified: Boolean(assessment.employmentOrIncomeVerified),
    documentsVerified: Boolean(assessment.documentsVerified),
    assessmentNotes: assessment.assessmentNotes || '',
  }
}

function toPayload(form) {
  return {
    status: form.status,
    identityVerified: Boolean(form.identityVerified),
    contactVerified: Boolean(form.contactVerified),
    relationshipVerified: Boolean(form.relationshipVerified),
    employmentOrIncomeVerified: Boolean(form.employmentOrIncomeVerified),
    documentsVerified: Boolean(form.documentsVerified),
    assessmentNotes: form.assessmentNotes.trim() || undefined,
  }
}

export default function GuarantorAssessmentForm({
  guarantorId,
  existingAssessment,
  busy,
  onSave,
}) {
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(() => formFromAssessment(existingAssessment))

  useEffect(() => {
    setForm(formFromAssessment(existingAssessment))
  }, [existingAssessment, guarantorId])

  if (!guarantorId) {
    return (
      <p className="mt-2 text-[12.5px] text-[#7A5B00]">
        This guarantor record is incomplete, so appraisal cannot be saved yet.
      </p>
    )
  }

  const set = (key) => (event) => {
    const value =
      event.target.type === 'checkbox' ? event.target.checked : event.target.value
    setForm((current) => ({ ...current, [key]: value }))
  }

  const submit = async (event) => {
    event.preventDefault()
    await onSave(guarantorId, toPayload(form))
  }

  return (
    <div className="mt-3">
      <SecondaryButton
        type="button"
        data-appraisal-toggle="true"
        aria-expanded={open}
        className="min-h-10 px-4 text-[13.5px]"
        onClick={() => setOpen((value) => !value)}
      >
        {open ? 'Hide appraisal' : 'Staff guarantor appraisal'}
      </SecondaryButton>
      {open ? (
        <form
          className="mt-3 grid gap-3 rounded-[12px] border border-[#E4E9E6] bg-[#FAFBFA] p-3 md:grid-cols-2"
          onSubmit={submit}
        >
          <p className="md:col-span-2 text-[12.5px] text-[#68736C]">
            Verifying a document is not the same as accepting the guarantor. This form does not replace
            a signed guarantee.
          </p>
          <Field label="Status" required>
            <select className={inputClass} value={form.status} onChange={set('status')} required>
              {GUARANTOR_ASSESSMENT_STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>
          <div className="md:col-span-2 grid gap-2 sm:grid-cols-2">
            <label className="flex items-center gap-2 text-[14px] text-[#3D4A44]">
              <input type="checkbox" checked={form.identityVerified} onChange={set('identityVerified')} />
              Identity verified
            </label>
            <label className="flex items-center gap-2 text-[14px] text-[#3D4A44]">
              <input type="checkbox" checked={form.contactVerified} onChange={set('contactVerified')} />
              Contact verified
            </label>
            <label className="flex items-center gap-2 text-[14px] text-[#3D4A44]">
              <input
                type="checkbox"
                checked={form.relationshipVerified}
                onChange={set('relationshipVerified')}
              />
              Relationship verified
            </label>
            <label className="flex items-center gap-2 text-[14px] text-[#3D4A44]">
              <input
                type="checkbox"
                checked={form.employmentOrIncomeVerified}
                onChange={set('employmentOrIncomeVerified')}
              />
              Employment / income verified
            </label>
            <label className="flex items-center gap-2 text-[14px] text-[#3D4A44]">
              <input type="checkbox" checked={form.documentsVerified} onChange={set('documentsVerified')} />
              Documents verified
            </label>
          </div>
          <div className="md:col-span-2">
            <Field label="Assessment notes">
              <textarea
                className={textareaClass}
                rows={3}
                value={form.assessmentNotes}
                onChange={set('assessmentNotes')}
              />
            </Field>
          </div>
          <div className="md:col-span-2">
            <PrimaryButton type="submit" disabled={Boolean(busy)}>
              {busy === `guarantor-${guarantorId}` ? 'Saving…' : 'Save guarantor appraisal'}
            </PrimaryButton>
            <ActionFeedback action={`guarantor-${guarantorId}`} />
          </div>
        </form>
      ) : null}
    </div>
  )
}
