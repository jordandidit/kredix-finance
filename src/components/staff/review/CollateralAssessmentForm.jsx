import { useEffect, useState } from 'react'
import { Field, PrimaryButton, SecondaryButton, inputClass, textareaClass } from '../../portal/ui'
import { ActionFeedback } from './ActionFeedback'

export const COLLATERAL_ASSESSMENT_STATUS_OPTIONS = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'ACCEPTED', label: 'Accepted' },
  { value: 'REJECTED', label: 'Rejected' },
]

/** Shared rating enum for legalEnforceability / adequacy / liquidity (SecurityJudgement). */
export const COLLATERAL_RATING_OPTIONS = [
  { value: 'NOT_ASSESSED', label: 'Not assessed' },
  { value: 'ACCEPTABLE', label: 'Acceptable' },
  { value: 'UNACCEPTABLE', label: 'Unacceptable' },
]

function emptyForm() {
  return {
    status: 'PENDING',
    ownershipVerified: false,
    marketValue: '',
    forcedSaleValue: '',
    valuationDate: '',
    valuerName: '',
    insuranceRequired: false,
    insuranceVerified: false,
    insuranceCompany: '',
    insurancePolicyNumber: '',
    insuranceCoverageAmount: '',
    insuranceExpiryDate: '',
    institutionInterestNoted: false,
    legalEnforceability: 'NOT_ASSESSED',
    adequacy: 'NOT_ASSESSED',
    liquidity: 'NOT_ASSESSED',
    conditionAssessment: '',
    riskNotes: '',
  }
}

function formFromAssessment(assessment) {
  if (!assessment) return emptyForm()
  return {
    status: assessment.status || 'PENDING',
    ownershipVerified: Boolean(assessment.ownershipVerified),
    marketValue: assessment.marketValue ?? '',
    forcedSaleValue: assessment.forcedSaleValue ?? '',
    valuationDate: assessment.valuationDate ? String(assessment.valuationDate).slice(0, 10) : '',
    valuerName: assessment.valuerName || '',
    insuranceRequired: Boolean(assessment.insuranceRequired),
    insuranceVerified: Boolean(assessment.insuranceVerified),
    insuranceCompany: assessment.insuranceCompany || '',
    insurancePolicyNumber: assessment.insurancePolicyNumber || '',
    insuranceCoverageAmount: assessment.insuranceCoverageAmount ?? '',
    insuranceExpiryDate: assessment.insuranceExpiryDate
      ? String(assessment.insuranceExpiryDate).slice(0, 10)
      : '',
    institutionInterestNoted: Boolean(assessment.institutionInterestNoted),
    legalEnforceability: assessment.legalEnforceability || 'NOT_ASSESSED',
    adequacy: assessment.adequacy || 'NOT_ASSESSED',
    liquidity: assessment.liquidity || 'NOT_ASSESSED',
    conditionAssessment: assessment.conditionAssessment || '',
    riskNotes: assessment.riskNotes || '',
  }
}

function toPayload(form) {
  const numberOrUndefined = (value) => {
    if (value === '' || value == null) return undefined
    const n = Number(value)
    return Number.isFinite(n) ? n : undefined
  }
  return {
    status: form.status,
    ownershipVerified: Boolean(form.ownershipVerified),
    marketValue: numberOrUndefined(form.marketValue) ?? 0,
    forcedSaleValue: numberOrUndefined(form.forcedSaleValue) ?? 0,
    valuationDate: form.valuationDate || undefined,
    valuerName: form.valuerName.trim() || undefined,
    insuranceRequired: Boolean(form.insuranceRequired),
    insuranceVerified: Boolean(form.insuranceVerified),
    insuranceCompany: form.insuranceCompany.trim() || undefined,
    insurancePolicyNumber: form.insurancePolicyNumber.trim() || undefined,
    insuranceCoverageAmount: numberOrUndefined(form.insuranceCoverageAmount) ?? 0,
    insuranceExpiryDate: form.insuranceExpiryDate || undefined,
    institutionInterestNoted: Boolean(form.institutionInterestNoted),
    legalEnforceability: form.legalEnforceability,
    adequacy: form.adequacy,
    liquidity: form.liquidity,
    conditionAssessment: form.conditionAssessment.trim() || undefined,
    riskNotes: form.riskNotes.trim() || undefined,
  }
}

export default function CollateralAssessmentForm({
  collateralId,
  existingAssessment,
  busy,
  onSave,
}) {
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(() => formFromAssessment(existingAssessment))

  useEffect(() => {
    setForm(formFromAssessment(existingAssessment))
  }, [existingAssessment, collateralId])

  if (!collateralId) {
    return (
      <p className="mt-2 text-[12.5px] text-[#7A5B00]">
        This collateral record is incomplete, so appraisal cannot be saved yet.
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
    await onSave(collateralId, toPayload(form))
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
        {open ? 'Hide appraisal' : 'Staff collateral appraisal'}
      </SecondaryButton>
      {open ? (
        <form
          className="mt-3 grid gap-3 rounded-[12px] border border-[#E4E9E6] bg-[#FAFBFA] p-3 md:grid-cols-2"
          onSubmit={submit}
        >
          <p className="md:col-span-2 text-[12.5px] text-[#68736C]">
            Verifying a document is not the same as accepting the collateral. Record your appraisal here.
          </p>
          <Field label="Status" required>
            <select className={inputClass} value={form.status} onChange={set('status')} required>
              {COLLATERAL_ASSESSMENT_STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>
          <label className="flex items-center gap-2 self-end pb-2 text-[14px] text-[#3D4A44]">
            <input type="checkbox" checked={form.ownershipVerified} onChange={set('ownershipVerified')} />
            Ownership verified
          </label>
          <Field label="Market value">
            <input className={inputClass} type="number" min="0" step="1" value={form.marketValue} onChange={set('marketValue')} />
          </Field>
          <Field label="Forced sale value">
            <input
              className={inputClass}
              type="number"
              min="0"
              step="1"
              value={form.forcedSaleValue}
              onChange={set('forcedSaleValue')}
            />
          </Field>
          <Field label="Valuation date">
            <input className={inputClass} type="date" value={form.valuationDate} onChange={set('valuationDate')} />
          </Field>
          <Field label="Valuer name">
            <input className={inputClass} value={form.valuerName} onChange={set('valuerName')} />
          </Field>
          <label className="flex items-center gap-2 text-[14px] text-[#3D4A44]">
            <input type="checkbox" checked={form.insuranceRequired} onChange={set('insuranceRequired')} />
            Insurance required
          </label>
          <label className="flex items-center gap-2 text-[14px] text-[#3D4A44]">
            <input type="checkbox" checked={form.insuranceVerified} onChange={set('insuranceVerified')} />
            Insurance verified
          </label>
          <Field label="Insurance company">
            <input className={inputClass} value={form.insuranceCompany} onChange={set('insuranceCompany')} />
          </Field>
          <Field label="Policy number">
            <input
              className={inputClass}
              value={form.insurancePolicyNumber}
              onChange={set('insurancePolicyNumber')}
            />
          </Field>
          <Field label="Coverage amount">
            <input
              className={inputClass}
              type="number"
              min="0"
              step="1"
              value={form.insuranceCoverageAmount}
              onChange={set('insuranceCoverageAmount')}
            />
          </Field>
          <Field label="Insurance expiry">
            <input
              className={inputClass}
              type="date"
              value={form.insuranceExpiryDate}
              onChange={set('insuranceExpiryDate')}
            />
          </Field>
          <label className="flex items-center gap-2 text-[14px] text-[#3D4A44] md:col-span-2">
            <input
              type="checkbox"
              checked={form.institutionInterestNoted}
              onChange={set('institutionInterestNoted')}
            />
            Institution interest noted
          </label>
          <Field label="Legal enforceability">
            <select
              className={inputClass}
              value={form.legalEnforceability}
              onChange={set('legalEnforceability')}
            >
              {COLLATERAL_RATING_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Adequacy">
            <select className={inputClass} value={form.adequacy} onChange={set('adequacy')}>
              {COLLATERAL_RATING_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Liquidity">
            <select className={inputClass} value={form.liquidity} onChange={set('liquidity')}>
              {COLLATERAL_RATING_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>
          <div className="md:col-span-2">
            <Field label="Condition assessment">
              <textarea
                className={textareaClass}
                rows={2}
                value={form.conditionAssessment}
                onChange={set('conditionAssessment')}
              />
            </Field>
          </div>
          <div className="md:col-span-2">
            <Field label="Risk notes">
              <textarea className={textareaClass} rows={2} value={form.riskNotes} onChange={set('riskNotes')} />
            </Field>
          </div>
          <div className="md:col-span-2">
            <PrimaryButton type="submit" disabled={Boolean(busy)}>
              {busy === `collateral-${collateralId}` || busy === 'collateral-assessment'
                ? 'Saving…'
                : 'Save collateral appraisal'}
            </PrimaryButton>
            <ActionFeedback action={`collateral-${collateralId}`} />
            <ActionFeedback action="collateral-assessment" />
          </div>
        </form>
      ) : null}
    </div>
  )
}
