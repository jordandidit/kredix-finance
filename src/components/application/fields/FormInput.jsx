import { useFormContext } from 'react-hook-form'
import { FieldError, RequiredMark } from './FormSection'

const inputClass =
  'h-12 w-full rounded-[12px] border bg-white px-3.5 text-[15px] text-[#111814] placeholder:text-[#9AA59E] transition-shadow focus:border-[#0F6B4F] focus:outline-none focus:shadow-[0_0_0_3px_rgba(15,107,79,0.08)] disabled:bg-[#FAFBFA]'

export default function FormInput({
  name,
  readOnly = false,
  maxLength,
  label,
  type = 'text',
  required = false,
  optionalLabel,
  placeholder,
  autoComplete,
  min,
  max,
  step,
  inputMode,
  hint,
}) {
  const {
    register,
    formState: { errors },
  } = useFormContext()
  const error = name.split('.').reduce((acc, key) => acc?.[key], errors)
  const errorId = `${name}-error`
  const hintId = hint ? `${name}-hint` : undefined
  const describedBy = [error?.message ? errorId : null, hintId].filter(Boolean).join(' ') || undefined

  return (
    <div>
      <label htmlFor={name} className="mb-1.5 block text-[14px] font-medium text-[#111814]">
        {label}
        {required ? <RequiredMark /> : null}
        {!required && optionalLabel ? (
          <span className="ml-2 text-[12px] font-normal text-[#68736C]">{optionalLabel}</span>
        ) : null}
      </label>
      <input
        id={name}
        readOnly={readOnly}
        maxLength={maxLength}
        type={type}
        autoComplete={autoComplete}
        placeholder={placeholder}
        min={min}
        max={max}
        step={step}
        inputMode={inputMode}
        aria-invalid={Boolean(error?.message)}
        aria-describedby={describedBy}
        className={`${inputClass} ${error?.message ? 'border-[#E4A0A0]' : 'border-[#DDE4DF]'}`}
        {...register(name)}
      />
      {hint ? (
        <p id={hintId} className="mt-1.5 text-[12.5px] text-[#68736C]">
          {hint}
        </p>
      ) : null}
      <FieldError id={errorId} message={error?.message} />
    </div>
  )
}

export function FormTextarea({ name, label, required = false, rows = 4 }) {
  const {
    register,
    formState: { errors },
  } = useFormContext()
  const error = name.split('.').reduce((acc, key) => acc?.[key], errors)
  const errorId = `${name}-error`

  return (
    <div>
      <label htmlFor={name} className="mb-1.5 block text-[14px] font-medium text-[#111814]">
        {label}
        {required ? <RequiredMark /> : null}
      </label>
      <textarea
        id={name}
        rows={rows}
        aria-invalid={Boolean(error?.message)}
        aria-describedby={error?.message ? errorId : undefined}
        className={`w-full rounded-[12px] border bg-white px-3.5 py-3 text-[15px] text-[#111814] focus:border-[#0F6B4F] focus:outline-none focus:shadow-[0_0_0_3px_rgba(15,107,79,0.08)] ${
          error?.message ? 'border-[#E4A0A0]' : 'border-[#DDE4DF]'
        }`}
        {...register(name)}
      />
      <FieldError id={errorId} message={error?.message} />
    </div>
  )
}

export function FormSelect({
  name,
  label,
  required = false,
  options,
  placeholder,
  disabled = false,
  onValueChange,
}) {
  const {
    register,
    formState: { errors },
  } = useFormContext()
  const error = name.split('.').reduce((acc, key) => acc?.[key], errors)
  const errorId = `${name}-error`
  const registration = register(name)

  return (
    <div>
      <label htmlFor={name} className="mb-1.5 block text-[14px] font-medium text-[#111814]">
        {label}
        {required ? <RequiredMark /> : null}
      </label>
      <select
        id={name}
        aria-invalid={Boolean(error?.message)}
        aria-describedby={error?.message ? errorId : undefined}
        disabled={disabled}
        className={`h-12 w-full rounded-[12px] border bg-white px-3.5 text-[15px] text-[#111814] focus:border-[#0F6B4F] focus:outline-none focus:shadow-[0_0_0_3px_rgba(15,107,79,0.08)] disabled:bg-[#F4F6F5] disabled:text-[#8A938C] ${
          error?.message ? 'border-[#E4A0A0]' : 'border-[#DDE4DF]'
        }`}
        {...registration}
        onChange={(event) => {
          registration.onChange(event)
          onValueChange?.(event.target.value)
        }}
      >
        <option value="">{placeholder || '—'}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <FieldError id={errorId} message={error?.message} />
    </div>
  )
}
