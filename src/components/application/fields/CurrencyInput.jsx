import { Controller, useFormContext } from 'react-hook-form'
import { formatAmountInput, parseAmount } from '../../../utils/currency'
import { FieldError, RequiredMark } from './FormSection'

export default function CurrencyInput({ name, label, required = false, optionalLabel, suffix = 'RWF', onAmount }) {
  const {
    control,
    formState: { errors },
  } = useFormContext()
  const error = name.split('.').reduce((acc, key) => acc?.[key], errors)
  const errorId = `${name}-error`

  return (
    <div>
      <label htmlFor={name} className="mb-1.5 block text-[14px] font-medium text-[#111814]">
        {label}
        {required ? <RequiredMark /> : null}
        {!required && optionalLabel ? (
          <span className="ml-2 text-[12px] font-normal text-[#68736C]">{optionalLabel}</span>
        ) : null}
      </label>
      <Controller
        name={name}
        control={control}
        render={({ field }) => (
          <div className="relative">
            <input
              id={name}
              name={field.name}
              ref={field.ref}
              inputMode="numeric"
              autoComplete="off"
              value={formatAmountInput(field.value)}
              onChange={(event) => {
                const parsed = parseAmount(event.target.value)
                field.onChange(parsed)
                onAmount?.(parsed)
              }}
              onBlur={field.onBlur}
              aria-invalid={Boolean(error?.message)}
              aria-describedby={error?.message ? errorId : undefined}
              className={`h-12 w-full rounded-[12px] border bg-white py-0 pl-3.5 pr-16 text-[15px] text-[#111814] focus:border-[#0F6B4F] focus:outline-none focus:shadow-[0_0_0_3px_rgba(15,107,79,0.08)] ${
                error?.message ? 'border-[#E4A0A0]' : 'border-[#DDE4DF]'
              }`}
            />
            <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-[13px] font-medium text-[#68736C]">
              {suffix}
            </span>
          </div>
        )}
      />
      <FieldError id={errorId} message={error?.message} />
    </div>
  )
}
