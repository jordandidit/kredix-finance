import { APPLICATION_EXTENDED_FIELDS } from '../../../constants/lending'
import { loanTypeFromPurpose } from '../../../utils/applicationConfig'
import { useWatch, useFormContext } from 'react-hook-form'
import FormSection from '../fields/FormSection'
import FormInput, { FormSelect } from '../fields/FormInput'
import CurrencyInput from '../fields/CurrencyInput'
import RadioGroup from '../fields/RadioGroup'
import { useBankOptions } from '../../../hooks/useBankOptions'
import { withCurrentBank } from '../../../utils/bankOptions'
import { DISBURSEMENT_METHODS, LOAN_PRODUCTS, LOAN_USES, REPAYMENT_MODES } from '../../../utils/applicationConfig'

export default function FinancingRequestStep({ t }) {
  const purpose = useWatch({ name: 'financing.purpose' })
  const { setValue } = useFormContext()
  const derived = loanTypeFromPurpose(purpose)
  const method = useWatch({ name: 'financing.disbursementMethod' })
  const bankName = useWatch({ name: 'financing.bankName' })
  const banks = useBankOptions()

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
            onValueChange={() => setValue('financing.loanType', '')}
            label={t('fields.purpose')}
            required
            placeholder={t('fields.selectPurpose')}
            options={LOAN_USES.map((value) => ({
              value,
              label: t(`options.${value}`),
            }))}
          />
          {APPLICATION_EXTENDED_FIELDS && purpose && (derived ? (
            <FormSelect name="financing.loanType" label={t('loanUseLabel')} placeholder={t(derived)}
              options={[{ value: derived === 'BUSINESS' ? 'CONSUMER' : 'BUSINESS', label: t(derived === 'BUSINESS' ? 'CONSUMER' : 'BUSINESS') }]} />
          ) : (
            <RadioGroup name="financing.loanType" label={t('forBusiness')} required
              options={[{ value: 'BUSINESS', label: t('yes') }, { value: 'CONSUMER', label: t('no') }]} />
          ))}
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
          <div>
            <RadioGroup
              name="financing.disbursementMethod"
              label={t('fields.disbursementMethod')}
              required
              options={DISBURSEMENT_METHODS.map((value) => ({ value, label: t(`options.${value}`) }))}
            />
            <p className="mt-2 text-[13px] text-[#68736C]">{t('hints.disbursementChoice')}</p>
          </div>
          {method === 'mobileMoney' ? (
            <div className="grid gap-4 md:grid-cols-2">
              <FormInput name="financing.mobileMoneyNumber" label={t('fields.mobileMoneyNumber')} type="tel" required />
              <FormInput name="financing.mobileMoneyName" label={t('fields.mobileMoneyName')} required />
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <FormSelect
                  name="financing.bankName"
                  label={t('fields.bankName')}
                  required
                  placeholder={banks.status === 'loading' ? t('fields.loadingBanks') : t('fields.selectBank')}
                  options={withCurrentBank(banks.options, bankName)}
                />
                {banks.status === 'error' ? (
                  <p className="mt-1.5 text-[12.5px] text-[#B42318]" role="alert">
                    {t('fields.banksFailed')}{' '}
                    <button type="button" className="font-semibold underline" onClick={banks.retry}>
                      {t('fields.banksRetry')}
                    </button>
                  </p>
                ) : null}
              </div>
              <FormInput name="financing.accountHolderName" label={t('fields.accountHolderName')} required />
              <div className="md:col-span-2">
                <FormInput name="financing.accountNumber" label={t('fields.accountNumber')} required />
              </div>
            </div>
          )}
        </div>
      </FormSection>
    </div>
  )
}
