import FormSection from '../fields/FormSection'
import FormInput, { FormSelect } from '../fields/FormInput'
import RadioGroup from '../fields/RadioGroup'
import AddressFields from '../fields/AddressFields'
import { GENDERS, MARITAL_STATUSES } from '../../../utils/applicationConfig'

export default function PersonalDetailsStep({ t, verified = {} }) {
  return (
    <div className="space-y-10">
      <FormSection title={t('sections.personal')} description={t('sections.personalHint')}>
        {Object.keys(verified).length > 0 && <p>{t('verifiedNote')}</p>}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <FormInput name="personal.fullName" readOnly={Boolean(verified.fullName)} label={t('fields.fullName')} required autoComplete="name" />
          </div>
          <RadioGroup
            name="personal.gender"
            label={t('fields.gender')}
            required
            options={GENDERS.map((value) => ({ value, label: t(`options.${value}`) }))}
            columns={3}
          />
          <FormInput name="personal.dateOfBirth" readOnly={Boolean(verified.dateOfBirth)} label={t('fields.dateOfBirth')} type="date" required />
          <FormInput name="personal.nationality" label={t('fields.nationality')} required />
          <FormSelect
            name="personal.maritalStatus"
            label={t('fields.maritalStatus')}
            required
            options={MARITAL_STATUSES.map((value) => ({ value, label: t(`options.${value}`) }))}
          />
          <FormInput name="personal.nationalId" readOnly={Boolean(verified.nationalId)} label={t('fields.nationalId')} required />
          <FormInput name="personal.tin" label={t('fields.tin')} optionalLabel={t('optional')} />
          <FormInput name="personal.telephone" label={t('fields.telephone')} type="tel" required autoComplete="tel" />
          <FormInput name="personal.altTelephone" label={t('fields.altTelephone')} type="tel" optionalLabel={t('optional')} />
          <div className="md:col-span-2">
            <FormInput name="personal.email" label={t('fields.email')} type="email" required autoComplete="email" />
          </div>
        </div>
      </FormSection>

      <FormSection title={t('sections.address')} description={t('sections.addressHint')}>
        <AddressFields prefix="residentialAddress" t={t} includeYears />
      </FormSection>
    </div>
  )
}
