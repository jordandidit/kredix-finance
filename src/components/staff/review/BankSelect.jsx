import { useBankOptions } from '../../../hooks/useBankOptions'
import { withCurrentBank } from '../../../utils/bankOptions'
import { Field, inputClass } from '../../portal/ui'

export default function BankSelect({ value, onChange, disabled = false, label = 'Bank name' }) {
  const { status, options, retry } = useBankOptions()

  return (
    <div>
      <Field label={label} required>
        <select
          className={inputClass}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          required
          disabled={disabled || status === 'loading'}
        >
          <option value="">{status === 'loading' ? 'Loading banks…' : 'Select bank'}</option>
          {withCurrentBank(options, value).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </Field>
      {status === 'error' ? (
        <p className="mt-1.5 text-[12.5px] text-[#B42318]" role="alert">
          Could not load the bank list.{' '}
          <button type="button" className="font-semibold underline" onClick={retry}>
            Try again
          </button>
        </p>
      ) : null}
    </div>
  )
}
