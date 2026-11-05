import { useWatch } from 'react-hook-form'
import FormSection from '../fields/FormSection'
import FormInput, { FormTextarea } from '../fields/FormInput'
import CurrencyInput from '../fields/CurrencyInput'
import RadioGroup from '../fields/RadioGroup'
import DocumentUpload from '../fields/DocumentUpload'
import { COLLATERAL_PRESENCE, OWNERSHIP_STATUSES, YES_NO } from '../../../utils/applicationConfig'

export default function CollateralStep({ t }) {
  const hasCollateral = useWatch({ name: 'collateral.hasCollateral' })
  const ownershipProof = useWatch({ name: 'collateral.ownershipProof' })

  return (
    <FormSection title={t('sections.collateral')}>
      <RadioGroup
        name="collateral.hasCollateral"
        label={t('fields.hasCollateral')}
        required
        options={COLLATERAL_PRESENCE.map((value) => ({
          value,
          label: value === 'notApplicable' ? t('notApplicable') : t(value),
        }))}
        columns={3}
      />
      {hasCollateral === 'yes' ? (
        <div className="mt-5 grid gap-4">
          <FormInput name="collateral.type" label={t('fields.collateralType')} required />
          <CurrencyInput name="collateral.marketValue" label={t('fields.marketValue')} required />
          <FormTextarea name="collateral.description" label={t('fields.collateralDescription')} required />
          <RadioGroup
            name="collateral.ownershipStatus"
            label={t('fields.ownershipStatus')}
            required
            options={OWNERSHIP_STATUSES.map((value) => ({ value, label: t(`options.${value}`) }))}
          />
          <RadioGroup
            name="collateral.ownershipProof"
            label={t('fields.ownershipProof')}
            options={YES_NO.map((value) => ({ value, label: t(value) }))}
          />
          <RadioGroup
            name="collateral.insurance"
            label={t('fields.insurance')}
            options={YES_NO.map((value) => ({ value, label: t(value) }))}
          />
          {ownershipProof === 'yes' ? (
            <DocumentUpload
              name="documents.files.ownershipDocument"
              label={t('fields.ownershipDocument')}
              required
              t={t}
            />
          ) : null}
        </div>
      ) : null}
    </FormSection>
  )
}
