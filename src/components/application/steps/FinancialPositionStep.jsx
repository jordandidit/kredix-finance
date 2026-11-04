import { useEffect } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import FormSection from '../fields/FormSection'
import FormInput from '../fields/FormInput'
import CurrencyInput from '../fields/CurrencyInput'
import RadioGroup from '../fields/RadioGroup'
import { formatRwfDisplay, toNumber } from '../../../utils/currency'
import { createLiability } from '../../../types/loanApplication'
import { YES_NO } from '../../../utils/applicationConfig'

export default function FinancialPositionStep({ t }) {
  const { setValue, getValues } = useFormContext()
  const position = useWatch({ name: 'financialPosition' })
  const hasLiabilities = useWatch({ name: 'hasLiabilities' })
  const liabilities = useWatch({ name: 'liabilities' }) || []

  useEffect(() => {
    if (hasLiabilities === 'yes' && !liabilities.length) {
      setValue('liabilities', [createLiability()], { shouldDirty: true })
    }
  }, [hasLiabilities, liabilities.length, setValue])

  const income = toNumber(position?.salaryIncome) + toNumber(position?.otherIncome)
  const expenses =
    toNumber(position?.rent) +
    toNumber(position?.utilities) +
    toNumber(position?.schoolFees) +
    toNumber(position?.food) +
    toNumber(position?.transport) +
    toNumber(position?.existingLoanRepayments) +
    toNumber(position?.otherExpenses)

  return (
    <div className="space-y-10">
      <FormSection title={t('sections.financial')} description={t('sections.financialHint')}>
        <div className="rounded-[16px] border border-[#E4E9E6] bg-[#F3FAF6] p-4 md:p-5">
          <dl className="grid gap-4 sm:grid-cols-3">
            <div>
              <dt className="text-[12px] text-[#68736C]">{t('sections.monthlyIncome')}</dt>
              <dd className="mt-1 text-[18px] font-semibold text-[#073D2D]">{formatRwfDisplay(income)}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-[#68736C]">{t('sections.monthlyExpenses')}</dt>
              <dd className="mt-1 text-[18px] font-semibold text-[#073D2D]">{formatRwfDisplay(expenses)}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-[#68736C]">{t('sections.estimatedBalance')}</dt>
              <dd className="mt-1 text-[18px] font-semibold text-[#073D2D]">{formatRwfDisplay(income - expenses)}</dd>
            </div>
          </dl>
        </div>

        <div className="mt-6">
          <h3 className="text-[16px] font-semibold text-[#111814]">{t('sections.income')}</h3>
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            <CurrencyInput name="financialPosition.salaryIncome" label={t('fields.salaryIncome')} />
            <CurrencyInput name="financialPosition.otherIncome" label={t('fields.financialOtherIncome')} />
          </div>
        </div>
        <div className="mt-6">
          <h3 className="text-[16px] font-semibold text-[#111814]">{t('sections.expenses')}</h3>
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            <CurrencyInput name="financialPosition.rent" label={t('fields.rent')} />
            <CurrencyInput name="financialPosition.utilities" label={t('fields.utilities')} />
            <CurrencyInput name="financialPosition.schoolFees" label={t('fields.schoolFees')} />
            <CurrencyInput name="financialPosition.food" label={t('fields.food')} />
            <CurrencyInput name="financialPosition.transport" label={t('fields.transport')} />
            <CurrencyInput name="financialPosition.existingLoanRepayments" label={t('fields.existingLoanRepayments')} />
            <CurrencyInput name="financialPosition.otherExpenses" label={t('fields.otherExpenses')} />
          </div>
        </div>
      </FormSection>

      <FormSection title={t('sections.liabilities')}>
        <RadioGroup
          name="hasLiabilities"
          label={t('fields.hasLiabilities')}
          required
          options={YES_NO.map((value) => ({ value, label: t(value) }))}
        />
        {hasLiabilities === 'yes' ? (
          <div className="mt-5 space-y-4">
            {liabilities.map((row, index) => (
              <div key={row.id || index} className="rounded-[16px] border border-[#E4E9E6] bg-white p-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-[14px] font-medium text-[#111814]">
                    {t('sections.liabilities')} {index + 1}
                  </p>
                  <button
                    type="button"
                    className="text-[13px] font-medium text-[#68736C]"
                    onClick={() =>
                      setValue(
                        'liabilities',
                        getValues('liabilities').filter((_, i) => i !== index),
                        { shouldDirty: true },
                      )
                    }
                  >
                    {t('remove')}
                  </button>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <FormInput name={`liabilities.${index}.lender`} label={t('fields.lender')} required />
                  <CurrencyInput name={`liabilities.${index}.originalAmount`} label={t('fields.originalAmount')} required />
                  <CurrencyInput
                    name={`liabilities.${index}.outstandingBalance`}
                    label={t('fields.outstandingBalance')}
                    required
                  />
                  <CurrencyInput
                    name={`liabilities.${index}.monthlyInstallment`}
                    label={t('fields.monthlyInstallment')}
                    required
                  />
                </div>
              </div>
            ))}
            <button
              type="button"
              className="inline-flex min-h-11 items-center rounded-full border border-[#DDE4DF] px-4 text-[14px] font-medium text-[#073D2D]"
              onClick={() => setValue('liabilities', [...getValues('liabilities'), createLiability()], { shouldDirty: true })}
            >
              {t('addAnotherLoan')}
            </button>
          </div>
        ) : null}
      </FormSection>
    </div>
  )
}
