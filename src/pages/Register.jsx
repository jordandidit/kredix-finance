import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { messageFromError } from '../api/errors'
import { COUNTRY_CODES, countryByIso, toE164 } from '../data/countryCodes'
import { registerUser, resendActivationOtp } from '../services/authService'
import AuthLayout from '../components/portal/AuthLayout'
import { Alert, Field, PrimaryButton, inputClass } from '../components/portal/ui'

export default function Register() {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    firstname: '',
    lastname: '',
    countryCode: 'RW',
    phoneNumber: '',
    email: '',
    password: '',
    optedIn: false,
  })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const set = (key) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value
    setForm((current) => ({ ...current, [key]: value }))
  }

  const onSubmit = async (event) => {
    event.preventDefault()
    setError('')
    const phoneNumber = toE164(form.countryCode, form.phoneNumber)
    if (!phoneNumber) {
      setError('Enter your phone number after the country code.')
      return
    }
    setSubmitting(true)
    try {
      const result = await registerUser({
        firstname: form.firstname,
        lastname: form.lastname,
        phoneNumber,
        countryCode: form.countryCode,
        email: form.email,
        password: form.password,
        optedIn: form.optedIn,
      })
      const emailOrPhoneNumber = phoneNumber
      try {
        await resendActivationOtp(emailOrPhoneNumber)
      } catch {
        /* Register may already have issued a code; still continue to verify. */
      }
      navigate('/verify-otp', {
        replace: true,
        state: {
          emailOrPhoneNumber,
          next: '/apply',
          message:
            result?.message ||
            'Registration successful. A verification code has been sent. Enter it to activate your account.',
        },
      })
    } catch (err) {
      setError(messageFromError(err, 'Could not create your account.'))
    } finally {
      setSubmitting(false)
    }
  }

  const selected = countryByIso(form.countryCode)

  return (
    <AuthLayout
      title="Create an account"
      description={
        <>
          Coming from a loan application email? Finish the password steps in that message, then{' '}
          <Link to="/login" className="font-semibold text-[#073D2D]">
            sign in
          </Link>
          . Or register here if you already have a temporary password from Kredix.
        </>
      }
      footer={
        <>
          Already have an account?{' '}
          <Link to={`/login?next=${encodeURIComponent('/apply')}`} className="inline-flex min-h-11 items-center font-semibold text-[#073D2D]">
            Sign in
          </Link>
        </>
      }
    >
      <form className="space-y-4" onSubmit={onSubmit}>
        {error ? <Alert>{error}</Alert> : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name">
            <input className={inputClass} value={form.firstname} onChange={set('firstname')} autoComplete="given-name" required />
          </Field>
          <Field label="Last name">
            <input className={inputClass} value={form.lastname} onChange={set('lastname')} autoComplete="family-name" required />
          </Field>
        </div>
        <div>
          <p className="mb-1.5 text-[14px] font-medium text-[#111814]">Phone number</p>
          <div className="grid gap-2 min-[420px]:grid-cols-[9.75rem_minmax(0,1fr)]">
            <select
              className="h-12 w-full min-w-0 rounded-[12px] border border-[#DDE4DF] bg-white px-2.5 text-[14px] text-[#111814] focus:border-[#0F6B4F] focus:outline-none focus:shadow-[0_0_0_3px_rgba(15,107,79,0.08)]"
              value={form.countryCode}
              onChange={set('countryCode')}
              aria-label="Country code"
              autoComplete="tel-country-code"
            >
              {COUNTRY_CODES.map((country) => (
                <option key={country.iso} value={country.iso}>
                  {country.dial} {country.name}
                </option>
              ))}
            </select>
            <input
              className="h-12 min-w-0 flex-1 rounded-[12px] border border-[#DDE4DF] bg-white px-3.5 text-[15px] text-[#111814] placeholder:text-[#9AA59E] focus:border-[#0F6B4F] focus:outline-none focus:shadow-[0_0_0_3px_rgba(15,107,79,0.08)]"
              value={form.phoneNumber}
              onChange={set('phoneNumber')}
              autoComplete="tel-national"
              inputMode="numeric"
              placeholder="7xx xxx xxx"
              aria-label={`Phone number after ${selected.dial}`}
              required
            />
          </div>
          <p className="mt-1.5 text-[12.5px] text-[#68736C]">
            Choose the country code, then enter the rest of the number. A leading 0 is not needed.
          </p>
        </div>
        <Field label="Email">
          <input className={inputClass} type="email" value={form.email} onChange={set('email')} autoComplete="email" required />
        </Field>
        <Field label="Password">
          <input
            className={inputClass}
            type="password"
            value={form.password}
            onChange={set('password')}
            autoComplete="new-password"
            required
          />
        </Field>
        <label className="flex items-start gap-3 py-2 text-[14px] text-[#3D4A44]">
          <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[#073D2D]" checked={form.optedIn} onChange={set('optedIn')} />
          I agree to be contacted about my application and account.
        </label>
        <PrimaryButton type="submit" className="w-full" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Create account'}
        </PrimaryButton>
      </form>
    </AuthLayout>
  )
}
