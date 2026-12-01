import { useEffect, useState } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import FormSection from '../fields/FormSection'
import FormInput, { FormSelect } from '../fields/FormInput'
import CurrencyInput from '../fields/CurrencyInput'
import RadioGroup from '../fields/RadioGroup'
import { listBanks } from '../../../services/lendingService'
import { LOAN_PRODUCTS, LOAN_USES, REPAYMENT_MODES } from '../../../utils/applicationConfig'

function bankOptionsFromApi(payload) {
  const rows = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.content)
      ? payload.content
      : Array.isArray(payload?.banks)
        ? payload.banks
        : []
  return rows
    .map((row) => {
      if (typeof row === 'string') return { value: row, label: row }
      const name = row.name || row.bankName || row.label
      if (!name) return null
      return { value: name, label: name }
    })
    .filter(Boolean)
}

export default function FinancingRequestStep({ t }) {
  const { setValue } = useFormContext()
  const purpose = useWatch({ name: 'financing.purpose' })
  const [bankOptions, setBankOptions] = useState([])

  useEffect(() => {
    setValue('financing.disbursementMethod', 'bank', { shouldValidate: false, shouldDirty: false })
  }, [setValue])

  useEffect(() => {
    let cancelled = false
    listBanks()
      .then((payload) => {
        if (!cancelled) setBankOptions(bankOptionsFromApi(payload))
      })
      .catch(() => {
        if (!cancelled) setBankOptions([])
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="space-y-8">
      <FormSection title={t('sections.financing')} description={t('sections.financingHint')}>
        <div className="grid gap-4">
          <CurrencyInput name="financing.amount" label={t('fields.amount')} required />
          <FormSelect
            name="financing.productType"
            label={t('fields.productType')}
            required
            placeholder={t('fields.selectProduct')}
            options={LOAN_PRODUCTS.map((value) => ({
              value,
              label: t(`options.${value}`),
            }))}
          />
          <FormSelect
            name="financing.purpose"
            label={t('fields.purpose')}
            required
            placeholder={t('fields.selectPurpose')}
            options={LOAN_USES.map((value) => ({
              value,
              label: t(`options.${value}`),
            }))}
          />
          {purpose === 'other' ? (
            <FormInput name="financing.otherPurpose" label={t('fields.otherPurpose')} required />
          ) : null}
          <FormInput
            name="financing.period"
            label={t('fields.period')}
            type="number"
            required
            min={1}
            step={1}
            inputMode="numeric"
            placeholder={t('fields.periodPlaceholder')}
            hint={t('hints.period')}
          />
          <RadioGroup
            name="financing.repaymentMode"
            label={t('fields.repaymentMode')}
            required
            options={REPAYMENT_MODES.map((value) => ({ value, label: t(`options.${value}`) }))}
          />
          <div className="rounded-[12px] border border-[#E4E9E6] bg-[#FAFBFA] p-4">
            <p className="text-[14px] font-medium text-[#1A2420]">
              {t('fields.disbursementMethod')}
              <span className="ml-0.5 font-semibold text-[#B42318]" aria-hidden="true">
                *
              </span>
            </p>
            <p className="mt-1 text-[13px] text-[#68736C]">{t('hints.bankTransferOnly')}</p>
            <p className="mt-2 text-[14.5px] font-semibold text-[#0F6B4F]">{t('options.bank')}</p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {bankOptions.length ? (
              <FormSelect
                name="financing.bankName"
                label={t('fields.bankName')}
                required
                placeholder={t('fields.selectBank') || 'Select bank'}
                options={bankOptions}
              />
            ) : (
              <FormInput name="financing.bankName" label={t('fields.bankName')} required />
            )}
            <FormInput name="financing.accountHolderName" label={t('fields.accountHolderName')} required />
            <div className="md:col-span-2">
              <FormInput name="financing.accountNumber" label={t('fields.accountNumber')} required />
            </div>
          </div>
        </div>
      </FormSection>
    </div>
  )
}
