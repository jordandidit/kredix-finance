import { APPLICATION_EXTENDED_FIELDS, GUARANTOR_SELF_CONFIRM } from '../../../constants/lending'
import { GuarantorFinances } from './ApplicationFacts'
import { useWatch } from 'react-hook-form'
import FormSection from '../fields/FormSection'
import FormInput from '../fields/FormInput'
import RadioGroup, { CheckboxField } from '../fields/RadioGroup'
import AddressFields from '../fields/AddressFields'
import { YES_NO } from '../../../utils/applicationConfig'

export default function GuarantorStep({ t }) {
  const included = useWatch({ name: 'guarantor.included' })

  return (
    <FormSection
      title={t('sections.guarantor')}
      description={t('declaredBy')}
    >
      <RadioGroup
        name="guarantor.included"
        label={`${t('fields.includeGuarantor')} (${t('optional')})`}
        required
        options={YES_NO.map((value) => ({ value, label: t(value) }))}
      />
      {included === 'yes' ? (
        <div className="mt-6 space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <FormInput name="guarantor.fullName" label={t('fields.fullName')} required />
            </div>
            <FormInput name="guarantor.nationalId" label={t('fields.nationalId')} required />
            <FormInput name="guarantor.telephone" label={t('fields.telephone')} type="tel" required />
            <FormInput name="guarantor.email" label={t('fields.email')} type="email" optionalLabel={t('optional')} />
            <FormInput name="guarantor.occupation" label={t('fields.occupation')} required />
            <FormInput name="guarantor.employerName" label={t('fields.employerOrBusiness')} optionalLabel={t('optional')} />
            <FormInput name="guarantor.relationship" label={t('fields.relationship')} required />
          </div>
          <AddressFields prefix="guarantor" t={t} required={false} />
          {GUARANTOR_SELF_CONFIRM && (
            <p className="rounded-[16px] border border-[#E4E9E6] bg-[#F3FAF6] p-4 text-[14px] leading-relaxed text-[#3D4A44]">
              {t('guarantorInviteNote')}
            </p>
          )}
          {APPLICATION_EXTENDED_FIELDS && !GUARANTOR_SELF_CONFIRM && <GuarantorFinances t={t} />}
          {!GUARANTOR_SELF_CONFIRM && <div className="rounded-[16px] border border-[#E4E9E6] bg-[#FAFBFA] p-4">
            <p className="whitespace-pre-line text-[14.5px] leading-relaxed text-[#111814]">{t('guarantorDeclaration')}</p>
            <p className="mt-3 text-[13px] leading-relaxed text-[#68736C]">{t('guarantorNote')}</p>
            <div className="mt-4">
              <CheckboxField
                name="guarantor.declarationAck"
                label={t('fields.guarantorDeclarationAck')}
                required
              />
            </div>
          </div>}
        </div>
      ) : null}
    </FormSection>
  )
}
