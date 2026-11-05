import { useMemo, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { passwordStrengthTone, scorePassword } from '../../utils/passwordStrength'
import { Field, inputClass } from './ui'

export default function PasswordField({
  label = 'Password',
  value,
  onChange,
  autoComplete = 'current-password',
  required = true,
  minLength,
  showStrength = false,
  id = 'password',
  name = 'password',
}) {
  const [showPassword, setShowPassword] = useState(false)
  const strength = useMemo(() => scorePassword(value), [value])
  const strengthTone = passwordStrengthTone(strength.score)
  const strengthId = `${id}-strength`

  return (
    <Field label={label}>
      <div className="relative">
        <input
          id={id}
          name={name}
          className={`${inputClass} pr-12`}
          type={showPassword ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          required={required}
          minLength={minLength}
          aria-describedby={showStrength ? strengthId : undefined}
        />
        <button
          type="button"
          className="absolute inset-y-0 right-0 inline-flex w-12 items-center justify-center text-[#68736C] hover:text-[#073D2D]"
          onClick={() => setShowPassword((open) => !open)}
          aria-label={showPassword ? 'Hide password' : 'Show password'}
        >
          {showPassword ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
        </button>
      </div>
      {showStrength ? (
        value ? (
          <div id={strengthId} className="mt-2.5" aria-live="polite">
            <div className="flex gap-1.5">
              {[1, 2, 3, 4].map((segment) => (
                <span
                  key={segment}
                  className={`h-1.5 flex-1 rounded-full ${
                    strength.score >= segment ? strengthTone.bar : 'bg-[#E4E9E6]'
                  }`}
                />
              ))}
            </div>
            <p className={`mt-1.5 text-[12.5px] font-medium ${strengthTone.text}`}>
              {strength.label}
              {!strength.meetsPolicy
                ? ' — use 8+ characters with mixed case, a number, and a symbol.'
                : ''}
            </p>
          </div>
        ) : (
          <p className="mt-1.5 text-[12.5px] text-[#68736C]">
            At least 8 characters. Mix letters, numbers, and a symbol.
          </p>
        )
      ) : null}
    </Field>
  )
}
