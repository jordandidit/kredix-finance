import { useEffect } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import FormSection from '../fields/FormSection'
import FormInput, { FormSelect } from '../fields/FormInput'
import CurrencyInput from '../fields/CurrencyInput'
import RadioGroup, { CheckboxField } from '../fields/RadioGroup'
import AddressFields from '../fields/AddressFields'
import { BUSINESS_TYPES, EMPLOYMENT_STATUSES } from '../../../utils/applicationConfig'

export default function EmploymentStep({ t }) {
  const { setValue, getValues } = useFormContext()
  const status = useWatch({ name: 'employment.status' })
  const businessType = useWatch({ name: 'employment.position' })
  const same = useWatch({ name: 'workAddress.sameAsResidential' })
  const notEmployed = status === 'notEmployed'
  const businessLike = status === 'selfEmployed' || status === 'businessOwner'

  useEffect(() => {
    if (!same) return
    const residential = getValues('residentialAddress')
    setValue('workAddress.province', residential.province)
    setValue('workAddress.district', residential.district)
    setValue('workAddress.sector', residential.sector)
    setValue('workAddress.cell', residential.cell)
    setValue('workAddress.village', residential.village)
  }, [same, getValues, setValue])

  return (
    <div className="space-y-10">
      <FormSection title={t('sections.employment')} description={t('sections.employmentHint')}>
        <RadioGroup
          name="employment.status"
          label={t('fields.employmentStatus')}
          required
          options={EMPLOYMENT_STATUSES.map((value) => ({ value, label: t(`options.${value}`) }))}
        />
        {!notEmployed ? (
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <FormInput
              name="employment.employerName"
              label={businessLike ? t('fields.businessName') : t('fields.employerName')}
              required
            />
            {businessLike ? (
              <>
                <FormSelect
                  name="employment.position"
                  label={t('fields.natureOfBusiness')}
                  required
                  placeholder={t('fields.selectBusinessType')}
                  options={BUSINESS_TYPES.map((value) => ({
                    value,
                    label: t(`options.${value}`),
                  }))}
                />
                {businessType === 'other' ? (
                  <FormInput
                    name="employment.otherBusinessType"
                    label={t('fields.otherBusinessType')}
                    required
                  />
                ) : null}
              </>
            ) : (
              <FormInput name="employment.position" label={t('fields.position')} required />
            )}
            <FormInput
              name="employment.duration"
              label={businessLike ? t('fields.yearsInBusiness') : t('fields.duration')}
            />
            <CurrencyInput name="employment.monthlyIncome" label={t('fields.monthlyIncome')} required />
            <CurrencyInput name="employment.otherIncome" label={t('fields.otherIncome')} optionalLabel={t('optional')} />
            <FormInput name="employment.otherIncomeSource" label={t('fields.otherIncomeSource')} optionalLabel={t('optional')} />
          </div>
        ) : (
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <CurrencyInput name="employment.monthlyIncome" label={t('fields.monthlyIncome')} required />
            <CurrencyInput name="employment.otherIncome" label={t('fields.otherIncome')} optionalLabel={t('optional')} />
            <FormInput name="employment.otherIncomeSource" label={t('fields.otherIncomeSource')} optionalLabel={t('optional')} />
          </div>
        )}
      </FormSection>

      <FormSection title={t('sections.workAddress')}>
        <CheckboxField name="workAddress.sameAsResidential" label={t('sameAsResidential')} />
        <div className={`mt-4 ${same ? 'pointer-events-none opacity-60' : ''}`}>
          <AddressFields prefix="workAddress" t={t} includeTelephone />
        </div>
      </FormSection>
    </div>
  )
}
