import { useFieldArray, useWatch } from 'react-hook-form'
import FormSection from '../fields/FormSection'
import FormInput, { FormSelect } from '../fields/FormInput'
import CurrencyInput from '../fields/CurrencyInput'
import RadioGroup, { CheckboxField } from '../fields/RadioGroup'
import { ageBands, assetKeys, businessKeys, businessStep, incomeTypes, lenderTypes } from '../../../utils/applicationFacts'

const grid = 'grid gap-4 sm:grid-cols-2'
const button = 'min-h-11 font-semibold text-[#0F6B4F] underline'
const options = (keys, t) => keys.map(value => ({ value, label: t(value) }))

function Amounts({ keys, prefix, t }) {
  return <div className={grid}>{keys.map(key => (
    <CurrencyInput key={key} name={prefix + '.' + key} label={t(key)} optionalLabel={t('optional')} />
  ))}</div>
}

function Household({ t }) {
  const { fields, append, remove } = useFieldArray({ name: 'facts.householdComposition' })
  return <FormSection title={t('householdTitle')} description={t('householdHint')}>
    <p aria-live="polite">{t('peopleCount')} · {fields.length}</p>
    {fields.map((row, i) => (
      <fieldset key={row.id} className="mt-3 rounded-xl border border-gray-200 p-4">
        <legend className="px-2">{i + 1}</legend>
        <div className={grid}>
          <FormSelect name={'facts.householdComposition.' + i + '.ageBand'} label={t('ageBand')} options={options(ageBands, t)} required />
          <RadioGroup name={'facts.householdComposition.' + i + '.sex'} label={t('personSex')} options={options(['MALE', 'FEMALE'], t)} required />
        </div>
      </fieldset>
    ))}
    <div className="flex flex-wrap gap-4">
      <button type="button" className={button} onClick={() => append({ ageBand: '', sex: '' })}>{t('addPerson')}</button>
      {fields.length > 1 && <button type="button" className={button} onClick={() => remove(fields.length - 1)}>{t('removePerson')}</button>}
    </div>
  </FormSection>
}

export function IncomeLines({ t }) {
  const { fields, append, remove } = useFieldArray({ name: 'facts.incomeLines' })
  return <FormSection title={t('incomeTitle')}>
    {fields.map((row, i) => <div key={row.id} className={grid}>
      <FormSelect name={'facts.incomeLines.' + i + '.type'} label={t('incomeType')} options={options(incomeTypes, t)} required />
      <CurrencyInput name={'facts.incomeLines.' + i + '.amount'} label={t('lineAmount')} required />
      <button type="button" className={button} onClick={() => remove(i)}>{t('remove')}</button>
    </div>)}
    <button type="button" className={button} onClick={() => append({ type: '', amount: '' })}>{t('addIncome')}</button>
  </FormSection>
}

export function LenderType({ index, t }) {
  return <FormSelect name={'liabilities.' + index + '.lenderType'} label={t('lenderType')} options={options(lenderTypes, t)} required />
}

export function BusinessFigures({ step, t }) {
  const [employment, financing] = useWatch({ name: ['employment', 'financing'] })
  if (businessStep({ employment, financing }) !== step) return null
  return <FormSection title={t('businessTitle')}><Amounts keys={businessKeys} prefix="facts.business" t={t} /></FormSection>
}

export function WorkFacts({ t }) {
  const [maritalStatus, none, borrowed, late] = useWatch({
    name: ['personal.maritalStatus', 'facts.noAssets', 'facts.borrowedBefore', 'facts.lateOver30'],
  })
  const yesNo = options(['yes', 'no'], t)
  return <>
    <Household t={t} />
    <FormSection title={t('assetsTitle')}>
      <CheckboxField name="facts.noAssets" label={t('noAssets')} />
      {!none && <Amounts keys={assetKeys} prefix="facts.assets" t={t} />}
    </FormSection>
    {maritalStatus === 'married' && <FormSection title={t('spouseTitle')}>
      <div className={grid}>
        <CurrencyInput name="facts.spouseIncome" label={t('spouseIncome')} />
        <FormInput name="facts.spouseIncomeSource" label={t('spouseIncomeSource')} />
      </div>
      <CheckboxField name="facts.spouseConsent" label={t('spouseConsent')} />
    </FormSection>}
    <FormSection title={t('creditHistory')}>
      <RadioGroup name="facts.borrowedBefore" label={t('borrowedBefore')} options={yesNo} required />
      {borrowed === 'yes' && <div className="mt-4 space-y-4">
        <RadioGroup name="facts.lateOver30" label={t('lateOver30')} options={yesNo} required />
        {late && <FormInput name="facts.worstDaysPastDue24Months" type="number" min={late === 'yes' ? 31 : 0}
          max={late === 'no' ? 30 : undefined} step={1} label={t('worstDaysPastDue24Months')} required />}
      </div>}
    </FormSection>
    <BusinessFigures step="workMoney" t={t} />
  </>
}

export function Referees({ t }) {
  return [0, 1].map(i => <FormSection key={i} title={t('referee', { number: i + 1 })}>
    <div className={grid}>
      <FormInput name={'facts.references.' + i + '.name'} label={t('fields.fullName')} required />
      <FormInput name={'facts.references.' + i + '.phone'} type="tel" label={t('fields.telephone')} required />
      <FormInput name={'facts.references.' + i + '.relationship'} label={t('fields.relationship')} required />
    </div>
  </FormSection>)
}

export function GuarantorFinances({ t }) {
  const guarantees = useWatch({ name: 'guarantor.guaranteesOthers' })
  return <div className="space-y-3">
    <Amounts keys={['monthlyIncome', 'monthlyObligations']} prefix="guarantor" t={t} />
    <RadioGroup name="guarantor.guaranteesOthers" label={t('guaranteesOthers')} options={options(['yes', 'no'], t)} />
    {guarantees === 'yes' && <CurrencyInput name="guarantor.installmentsGuaranteedForOthers" label={t('installmentsGuaranteedForOthers')} />}
  </div>
}
