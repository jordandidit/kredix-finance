import { Controller, useFormContext } from 'react-hook-form'
import { FieldError, RequiredMark } from './FormSection'

export default function RadioGroup({ name, label, required = false, options, columns = 2, onSelect }) {
  const {
    control,
    formState: { errors },
  } = useFormContext()
  const error = name.split('.').reduce((acc, key) => acc?.[key], errors)
  const errorId = `${name}-error`

  return (
    <fieldset>
      {label ? (
        <legend className="mb-2.5 text-[14px] font-medium text-[#111814]">
          {label}
          {required ? <RequiredMark /> : null}
        </legend>
      ) : null}
      <Controller
        name={name}
        control={control}
        render={({ field }) => (
          <div
            className={`grid gap-2.5 ${
              columns === 4
                ? 'sm:grid-cols-3 md:grid-cols-4'
                : columns === 3
                  ? 'sm:grid-cols-3'
                  : columns === 1
                    ? ''
                    : 'sm:grid-cols-2'
            }`}
          >
            {options.map((option) => {
              const selected = field.value === option.value
              return (
                <label
                  key={option.value}
                  className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-[12px] border px-3.5 py-2.5 text-[14.5px] transition-colors ${
                    selected
                      ? 'border-[#0F6B4F] bg-[#E9F8EF] text-[#073D2D]'
                      : 'border-[#DDE4DF] bg-white text-[#111814] hover:border-[#B7C7BE]'
                  }`}
                >
                  <input
                    type="radio"
                    aria-label={option.label}
                    className="size-4 accent-[#0F6B4F]"
                    name={name}
                    value={option.value}
                    checked={selected}
                    onChange={() => { field.onChange(option.value); onSelect?.(option.value) }}
                  />
                  <span>{option.label}</span>
                </label>
              )
            })}
          </div>
        )}
      />
      <FieldError id={errorId} message={error?.message} />
    </fieldset>
  )
}

export function CheckboxField({ name, label, required = false }) {
  const {
    register,
    formState: { errors },
  } = useFormContext()
  const error = name.split('.').reduce((acc, key) => acc?.[key], errors)
  const errorId = `${name}-error`

  return (
    <div>
      <label className="flex min-h-11 cursor-pointer items-start gap-3 text-[14.5px] leading-snug text-[#111814]">
        <input
          type="checkbox"
          className="mt-0.5 size-5 shrink-0 accent-[#0F6B4F]"
          aria-invalid={Boolean(error?.message)}
          aria-describedby={error?.message ? errorId : undefined}
          {...register(name, { valueAsBoolean: true })}
        />
        <span>
          {label}
          {required ? <RequiredMark /> : null}
        </span>
      </label>
      <FieldError id={errorId} message={error?.message} />
    </div>
  )
}
