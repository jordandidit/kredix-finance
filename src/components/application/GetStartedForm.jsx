import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check } from 'lucide-react'
import { messageFromError } from '../../api/errors'
import { MIN_PRINCIPAL_RWF } from '../../constants/lending'
import { COUNTRY_CODES, countryByIso, toE164 } from '../../data/countryCodes'
import { createPreApplication } from '../../services/preApplicationService'
import {
  EMPLOYMENT_STATUSES,
  LOAN_PERIODS,
  LOAN_PRODUCTS,
  LOAN_PRODUCT_LABELS,
  LOAN_USES,
  LOAN_USE_LABELS,
} from '../../utils/applicationConfig'
import { saveApplyIntent } from '../../utils/applyIntent'
import { formatRwfDisplay } from '../../utils/currency'
import AuthLayout from '../portal/AuthLayout'
import { Alert, Field, PrimaryButton, inputClass } from '../portal/ui'

const EMPLOYMENT_LABELS = {
  employed: 'Employed',
  selfEmployed: 'Self-employed',
  businessOwner: 'Business owner',
  casualWorker: 'Casual worker',
  notEmployed: 'Not employed',
}

export default function GetStartedForm() {
  const [form, setForm] = useState({
    amount: '',
    tenureMonths: '12',
    productType: '',
    purpose: '',
    purposeDetail: '',
    employmentStatus: '',
    monthlyIncome: '',
    firstname: '',
    lastname: '',
    countryCode: 'RW',
    phoneNumber: '',
    email: '',
    consent: true,
  })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(null)

  const set = (key) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value
    setForm((current) => ({ ...current, [key]: value }))
  }

  const onSubmit = async (event) => {
    event.preventDefault()
    setError('')

    const fullName = [form.firstname, form.lastname].map((part) => String(part || '').trim()).filter(Boolean).join(' ')
    if (!fullName) {
      setError('Enter your first and last name.')
      return
    }

    const amount = Number(form.amount)
    if (!Number.isFinite(amount) || amount < MIN_PRINCIPAL_RWF) {
      setError(`Enter an amount of at least ${formatRwfDisplay(MIN_PRINCIPAL_RWF)}.`)
      return
    }
    if (!LOAN_PERIODS.includes(String(form.tenureMonths))) {
      setError('Choose a valid financing period.')
      return
    }
    if (!LOAN_PRODUCTS.includes(form.productType)) {
      setError('Choose a Kredix product (loan type).')
      return
    }
    if (!LOAN_USES.includes(form.purpose)) {
      setError('Choose the use of the loan.')
      return
    }
    if (form.purpose === 'other' && !String(form.purposeDetail || '').trim()) {
      setError('Please specify the use of the loan.')
      return
    }
    if (!EMPLOYMENT_STATUSES.includes(form.employmentStatus)) {
      setError('Choose your employment status.')
      return
    }
    const monthlyIncome = Number(form.monthlyIncome)
    if (!Number.isFinite(monthlyIncome) || monthlyIncome <= 0) {
      setError('Enter your average monthly income.')
      return
    }
    const phone = toE164(form.countryCode, form.phoneNumber)
    if (!phone) {
      setError('Enter your phone number after the country code.')
      return
    }
    if (!form.consent) {
      setError('Please agree to be contacted about your application.')
      return
    }

    setSubmitting(true)
    try {
      saveApplyIntent({
        amount,
        tenureMonths: form.tenureMonths,
        productType: form.productType,
        purpose: form.purpose,
      })
      const result = await createPreApplication({
        firstname: form.firstname,
        lastname: form.lastname,
        fullName,
        phone,
        phoneNumber: phone,
        countryCode: form.countryCode,
        email: form.email,
        amount,
        tenureMonths: form.tenureMonths,
        productType: form.productType,
        purpose: form.purpose,
        purposeDetail: form.purpose === 'other' ? form.purposeDetail : '',
        employmentStatus: form.employmentStatus,
        monthlyIncome,
        consent: true,
      })
      const message =
        result?.message ||
        result?.data?.message ||
        'Check your email for the next steps to create your password, activate your account, and continue your application.'
      setDone({ message, email: form.email })
    } catch (err) {
      if (err?.status === 429) {
        setError('Too many attempts. Please try again shortly.')
      } else {
        setError(messageFromError(err, 'Could not submit your request. Please try again.'))
      }
    } finally {
      setSubmitting(false)
    }
  }

  const selected = countryByIso(form.countryCode)

  if (done) {
    return (
      <AuthLayout
        title="Check your email"
        description="We received your request. Kredix will email the steps to set your password and continue."
        footer={
          <>
            Already finished those steps?{' '}
            <Link to={`/login?next=${encodeURIComponent('/apply')}`} className="font-semibold text-[#073D2D]">
              Sign in
            </Link>
          </>
        }
      >
        <div className="text-center">
          <span className="inline-flex size-14 items-center justify-center rounded-full bg-[#E9F8EF] text-[#0F6B4F]">
            <Check className="size-7" aria-hidden />
          </span>
          <p className="mt-5 text-[15px] leading-relaxed text-[#3D4A44]">{done.message}</p>
          {done.email ? (
            <p className="mt-3 text-[14px] text-[#68736C]">
              Sent to <span className="font-semibold text-[#111814]">{done.email}</span>
            </p>
          ) : null}
          <p className="mt-6 text-[13.5px] leading-relaxed text-[#68736C]">
            Use the link in the email to set your password, then claim your application and finish KYC and
            documents in your account.
          </p>
          <Link
            to="/"
            className="mt-8 inline-flex min-h-12 items-center rounded-full border border-[#DDE4DF] px-6 text-[14.5px] font-semibold"
          >
            Back to home
          </Link>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title="Get started"
      description="Tell us what you need. No password yet — we will email the steps to create your account and continue."
      footer={
        <>
          Already have an account?{' '}
          <Link to={`/login?next=${encodeURIComponent('/apply')}`} className="font-semibold text-[#073D2D]">
            Sign in
          </Link>
        </>
      }
    >
      <form className="space-y-4" onSubmit={onSubmit}>
        {error ? <Alert>{error}</Alert> : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Amount needed (FRW)">
            <input
              className={inputClass}
              type="number"
              min={MIN_PRINCIPAL_RWF}
              step="1"
              inputMode="numeric"
              value={form.amount}
              onChange={set('amount')}
              placeholder="e.g. 500000"
              required
            />
          </Field>
          <Field label="Tenure">
            <select className={inputClass} value={form.tenureMonths} onChange={set('tenureMonths')} required>
              {LOAN_PERIODS.map((months) => (
                <option key={months} value={months}>
                  {months} month{months === '1' ? '' : 's'}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="Loan type">
          <select className={inputClass} value={form.productType} onChange={set('productType')} required>
            <option value="">Select Kredix product</option>
            {LOAN_PRODUCTS.map((value) => (
              <option key={value} value={value}>
                {LOAN_PRODUCT_LABELS[value] || value}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Use of the loan">
          <select className={inputClass} value={form.purpose} onChange={set('purpose')} required>
            <option value="">Select use of the loan</option>
            {LOAN_USES.map((value) => (
              <option key={value} value={value}>
                {LOAN_USE_LABELS[value] || value}
              </option>
            ))}
          </select>
        </Field>
        {form.purpose === 'other' ? (
          <Field label="Specify use of the loan">
            <input
              className={inputClass}
              value={form.purposeDetail}
              onChange={set('purposeDetail')}
              required
            />
          </Field>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Employment status">
            <select
              className={inputClass}
              value={form.employmentStatus}
              onChange={set('employmentStatus')}
              required
            >
              <option value="">Select status</option>
              {EMPLOYMENT_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {EMPLOYMENT_LABELS[value] || value}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Monthly income (FRW)">
            <input
              className={inputClass}
              type="number"
              min={1}
              step="1"
              inputMode="numeric"
              value={form.monthlyIncome}
              onChange={set('monthlyIncome')}
              placeholder="e.g. 200000"
              required
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name">
            <input
              className={inputClass}
              value={form.firstname}
              onChange={set('firstname')}
              autoComplete="given-name"
              required
            />
          </Field>
          <Field label="Last name">
            <input
              className={inputClass}
              value={form.lastname}
              onChange={set('lastname')}
              autoComplete="family-name"
              required
            />
          </Field>
        </div>

        <div>
          <p className="mb-1.5 text-[14px] font-medium text-[#111814]">Phone number</p>
          <div className="flex items-stretch gap-2">
            <select
              className="h-12 w-[9.75rem] max-w-[9.75rem] shrink-0 grow-0 rounded-[12px] border border-[#DDE4DF] bg-white px-2.5 text-[14px] text-[#111814] focus:border-[#0F6B4F] focus:outline-none focus:shadow-[0_0_0_3px_rgba(15,107,79,0.08)]"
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
          <input
            className={inputClass}
            type="email"
            value={form.email}
            onChange={set('email')}
            autoComplete="email"
            required
          />
        </Field>

        <label className="flex items-start gap-3 text-[14px] text-[#3D4A44]">
          <input type="checkbox" className="mt-1" checked={form.consent} onChange={set('consent')} required />
          I agree to be contacted about my application and account.
        </label>
        <PrimaryButton type="submit" className="w-full" disabled={submitting || !form.consent}>
          {submitting ? 'Submitting…' : 'Continue'}
        </PrimaryButton>
      </form>
    </AuthLayout>
  )
}
