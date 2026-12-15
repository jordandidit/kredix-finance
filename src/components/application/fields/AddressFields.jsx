import { useMemo } from 'react'
import { useFormContext } from 'react-hook-form'
import {
  RWANDA_PROVINCES,
  cellsOf,
  districtsOf,
  provinceLabel,
  sectorsOf,
  toSelectOptions,
  villagesOf,
} from '../../../data/rwandaAdmin'
import FormInput, { FormSelect } from './FormInput'

export default function AddressFields({
  prefix,
  t,
  includeYears = false,
  includeTelephone = false,
  required: requiredProp,
}) {
  const { watch, setValue } = useFormContext()
  const required = requiredProp ?? !includeTelephone

  const province = watch(`${prefix}.province`) || ''
  const district = watch(`${prefix}.district`) || ''
  const sector = watch(`${prefix}.sector`) || ''
  const cell = watch(`${prefix}.cell`) || ''

  const provinceOptions = useMemo(
    () =>
      RWANDA_PROVINCES.map((name) => ({
        value: name,
        label: provinceLabel(name),
      })),
    [],
  )
  const districtOptions = useMemo(() => toSelectOptions(districtsOf(province)), [province])
  const sectorOptions = useMemo(() => toSelectOptions(sectorsOf(province, district)), [province, district])
  const cellOptions = useMemo(
    () => toSelectOptions(cellsOf(province, district, sector)),
    [province, district, sector],
  )
  const villageOptions = useMemo(
    () => toSelectOptions(villagesOf(province, district, sector, cell)),
    [province, district, sector, cell],
  )

  const clearFrom = (keys) => {
    keys.forEach((key) => {
      setValue(`${prefix}.${key}`, '', { shouldDirty: true, shouldValidate: false })
    })
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <FormSelect
        name={`${prefix}.province`}
        label={t('fields.province')}
        required={required}
        options={provinceOptions}
        placeholder={t('fields.selectProvince')}
        onValueChange={() => clearFrom(['district', 'sector', 'cell', 'village'])}
      />
      <FormSelect
        name={`${prefix}.district`}
        label={t('fields.district')}
        required={required}
        options={districtOptions}
        placeholder={t('fields.selectDistrict')}
        disabled={!province}
        onValueChange={() => clearFrom(['sector', 'cell', 'village'])}
      />
      <FormSelect
        name={`${prefix}.sector`}
        label={t('fields.sector')}
        required={required}
        options={sectorOptions}
        placeholder={t('fields.selectSector')}
        disabled={!district}
        onValueChange={() => clearFrom(['cell', 'village'])}
      />
      <FormSelect
        name={`${prefix}.cell`}
        label={t('fields.cell')}
        required={required}
        options={cellOptions}
        placeholder={t('fields.selectCell')}
        disabled={!sector}
        onValueChange={() => clearFrom(['village'])}
      />
      <FormSelect
        name={`${prefix}.village`}
        label={t('fields.village')}
        required={required}
        options={villageOptions}
        placeholder={t('fields.selectVillage')}
        disabled={!cell}
      />
      {includeYears && <>
        <FormInput name="residentialAddress.street" label={t('street')} maxLength={128} optionalLabel={t('optional')} />
        <FormInput name="residentialAddress.houseNumber" label={t('houseNumber')} maxLength={128} optionalLabel={t('optional')} />
        <FormInput name="residentialAddress.yearsAtResidence" type="number" min={0} step={1} label={t('residenceYears')} required />
        <FormInput name="residentialAddress.monthsAtResidence" type="number" min={0} max={11} step={1} label={t('extraMonths')} required />
      </>}
      {includeTelephone ? (
        <FormInput name={`${prefix}.telephone`} label={t('fields.workTelephone')} type="tel" autoComplete="tel" />
      ) : null}
    </div>
  )
}
