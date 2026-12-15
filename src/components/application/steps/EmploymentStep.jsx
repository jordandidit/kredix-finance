import { APPLICATION_EXTENDED_FIELDS } from '../../../constants/lending'
import { IncomeLines } from './ApplicationFacts'
import { useWatch } from 'react-hook-form'
import FormSection from '../fields/FormSection'
import FormInput, { FormSelect } from '../fields/FormInput'
import CurrencyInput from '../fields/CurrencyInput'
import RadioGroup, { CheckboxField } from '../fields/RadioGroup'
import AddressFields from '../fields/AddressFields'
import { BUSINESS_TYPES, EMPLOYMENT_STATUSES } from '../../../utils/applicationConfig'

export default function EmploymentStep({ t }) {
  const status = useWatch({ name: 'employment.status' })
  const businessType = useWatch({ name: 'employment.position' })
  const same = useWatch({ name: 'workAddress.sameAsResidential' })
  const notEmployed = status === 'notEmployed'
  const businessLike = status === 'selfEmployed' || status === 'businessOwner'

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
            <FormInput name="employment.durationYears" type="number" min={0} step={1} label={t('workYears')} required />
            <FormInput name="employment.durationMonths" type="number" min={0} max={11} step={1} label={t('extraMonths')} required />
          </div>
        ) : null}
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <CurrencyInput name="employment.monthlyIncome" label={t('fields.monthlyIncome')} required />
            {status === 'employed' && <RadioGroup name="financialPosition.incomeBasis" label={t('basisQuestion')} required
              options={[{ value: 'NET_SALARY', label: t('yes') }, { value: 'UNSPECIFIED', label: t('no') }]} />}
          {!APPLICATION_EXTENDED_FIELDS && <>
            <CurrencyInput name="employment.otherIncome" label={t('fields.otherIncome')} optionalLabel={t('optional')} />
            <FormInput name="employment.otherIncomeSource" label={t('fields.otherIncomeSource')} optionalLabel={t('optional')} />
          </>}
        </div>
      </FormSection>
      {APPLICATION_EXTENDED_FIELDS && <IncomeLines t={t} />}

      <FormSection title={t('sections.workAddress')}>
        <CheckboxField name="workAddress.sameAsResidential" label={t('sameAsResidential')} />
        {same ? <FormInput name="workAddress.telephone" label={t('fields.workTelephone')} type="tel" />
          : <AddressFields prefix="workAddress" t={t} includeTelephone />}
      </FormSection>
    </div>
  )
}
