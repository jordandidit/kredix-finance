import PreApplicationDocuments from './PreApplicationDocuments'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Check } from 'lucide-react'
import { messageFromError } from '../../api/errors'
import { MIN_PRINCIPAL_RWF } from '../../constants/lending'
import { COUNTRY_CODES, countryByIso, toE164 } from '../../data/countryCodes'
import { dictionaries, translate } from '../../i18n/application'
import { createPreApplication } from '../../services/preApplicationService'
import {
  EMPLOYMENT_STATUSES,
  isValidTenureMonths,
  LOAN_PRODUCTS,
  LOAN_USES,
  PRE_APPLICATION_TENURE_MAX_MONTHS,
} from '../../utils/applicationConfig'
import { productFromSearch, saveApplyIntent } from '../../utils/applyIntent'
import { formatRwfDisplay } from '../../utils/currency'
import AuthLayout from '../portal/AuthLayout'
import { Alert, Field, PrimaryButton, inputClass } from '../portal/ui'
import LanguageToggle from './LanguageToggle'

const LANG_KEY = 'kredix.apply.lang'

function readSavedLang() {
  try {
    const saved = sessionStorage.getItem(LANG_KEY)
    if (saved === 'rw' || saved === 'en') return saved
  } catch {
    /* ignore */
  }
  return 'en'
}

export default function GetStartedForm() {
  const [lang, setLang] = useState(readSavedLang)
  const dict = dictionaries[lang] || dictionaries.en
  const t = useMemo(() => (key, vars) => translate(dict, key, vars), [dict])

  const [searchParams] = useSearchParams()
  const [form, setForm] = useState({
    amount: '',
    tenureMonths: '12',
    productType: productFromSearch(searchParams),
    purpose: '',
    purposeDetail: '',
    employmentStatus: '',
    monthlyIncome: '',
    firstname: '',
    lastname: '',
    countryCode: 'RW',
    phoneNumber: '',
    email: '',
    consent: false,
  })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(null)

  const changeLang = (next) => {
    setLang(next)
    try {
      sessionStorage.setItem(LANG_KEY, next)
    } catch {
      /* ignore */
    }
  }

  const set = (key) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value
    setForm((current) => ({ ...current, [key]: value }))
  }

  const onSubmit = async (event) => {
    event.preventDefault()
    setError('')

    const fullName = [form.firstname, form.lastname]
      .map((part) => String(part || '').trim())
      .filter(Boolean)
      .join(' ')
    if (!fullName) {
      setError(t('getStarted.errors.fullName'))
      return
    }

    const amount = Number(form.amount)
    if (!Number.isFinite(amount) || amount < MIN_PRINCIPAL_RWF) {
      setError(t('getStarted.errors.minAmount', { amount: formatRwfDisplay(MIN_PRINCIPAL_RWF) }))
      return
    }
    if (!isValidTenureMonths(form.tenureMonths, { maxMonths: PRE_APPLICATION_TENURE_MAX_MONTHS })) {
      setError(t('getStarted.errors.period'))
      return
    }
    if (!LOAN_PRODUCTS.includes(form.productType)) {
      setError(t('getStarted.errors.productType'))
      return
    }
    if (!LOAN_USES.includes(form.purpose)) {
      setError(t('getStarted.errors.purpose'))
      return
    }
    if (form.purpose === 'other' && !String(form.purposeDetail || '').trim()) {
      setError(t('getStarted.errors.otherPurpose'))
      return
    }
    if (!EMPLOYMENT_STATUSES.includes(form.employmentStatus)) {
      setError(t('getStarted.errors.employmentStatus'))
      return
    }
    const monthlyIncome = Number(form.monthlyIncome)
    if (!Number.isFinite(monthlyIncome) || monthlyIncome <= 0) {
      setError(t('getStarted.errors.monthlyIncome'))
      return
    }
    const phone = toE164(form.countryCode, form.phoneNumber)
    if (!phone) {
      setError(t('getStarted.errors.phone'))
      return
    }
    if (!form.consent) {
      setError(t('getStarted.errors.consent'))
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
        consent: form.consent,
      })
      const message =
        result?.message ||
        result?.data?.message ||
        t('getStarted.defaultDoneMessage')
      setDone({ message, email: form.email, requiredDocuments: result?.data?.requiredDocuments ?? result?.requiredDocuments })
    } catch (err) {
      if (err?.status === 429) {
        setError(t('getStarted.errors.rateLimited'))
      } else {
        setError(messageFromError(err, t('getStarted.errors.submitFailed')))
      }
    } finally {
      setSubmitting(false)
    }
  }

  const selected = countryByIso(form.countryCode)
  const langToggle = <LanguageToggle lang={lang} onChange={changeLang} t={t} />

  if (done) {
    return (
      <AuthLayout
        title={t('getStarted.checkEmailTitle')}
        description={t('getStarted.checkEmailDescription')}
        footer={
          <>
            {t('getStarted.finishedSteps')}{' '}
            <Link to={`/login?next=${encodeURIComponent('/apply')}`} className="inline-flex min-h-11 items-center font-semibold text-[#073D2D]">
              {t('getStarted.signIn')}
            </Link>
          </>
        }
      >
        <div className="mb-5">{langToggle}</div>
        <div className="text-center">
          <span className="inline-flex size-14 items-center justify-center rounded-full bg-[#E9F8EF] text-[#0F6B4F]">
            <Check className="size-7" aria-hidden />
          </span>
          <p className="mt-5 text-[15px] leading-relaxed text-[#3D4A44]">{done.message}</p>
          <PreApplicationDocuments types={done.requiredDocuments} t={t} />
          {done.email ? (
            <p className="mt-3 text-[14px] text-[#68736C]">
              {t('getStarted.sentTo')} <span className="font-semibold text-[#111814]">{done.email}</span>
            </p>
          ) : null}
          <p className="mt-6 text-[13.5px] leading-relaxed text-[#68736C]">{t('getStarted.checkEmailHelp')}</p>
          <Link
            to="/"
            className="mt-8 inline-flex min-h-12 items-center rounded-full border border-[#DDE4DF] px-6 text-[14.5px] font-semibold"
          >
            {t('getStarted.backHome')}
          </Link>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title={t('getStarted.title')}
      description={t('getStarted.description')}
      footer={
        <>
          {t('getStarted.haveAccount')}{' '}
          <Link to={`/login?next=${encodeURIComponent('/apply')}`} className="inline-flex min-h-11 items-center font-semibold text-[#073D2D]">
            {t('getStarted.signIn')}
          </Link>
        </>
      }
    >
      <div className="mb-5">{langToggle}</div>
      <form className="space-y-4" onSubmit={onSubmit}>
        {error ? <Alert>{error}</Alert> : null}
        <p className="text-[13px] leading-relaxed text-[#68736C]">
          <span className="font-semibold text-[#B42318]" aria-hidden="true">
            *
          </span>{' '}
          {t('requiredFieldsHint')}
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('getStarted.amount')} required>
            <input
              className={inputClass}
              type="number"
              min={MIN_PRINCIPAL_RWF}
              step="1"
              inputMode="numeric"
              value={form.amount}
              onChange={set('amount')}
              placeholder={t('getStarted.amountPlaceholder')}
              required
            />
          </Field>
          <Field
            label={t('getStarted.tenure')}
            required
            hint={t('getStarted.tenureHint')}
          >
            <input
              className={inputClass}
              type="number"
              min={1}
              max={PRE_APPLICATION_TENURE_MAX_MONTHS}
              step={1}
              inputMode="numeric"
              value={form.tenureMonths}
              onChange={set('tenureMonths')}
              placeholder={t('getStarted.tenurePlaceholder')}
              required
            />
          </Field>
        </div>

        <Field label={t('getStarted.productType')} required>
          <select className={inputClass} value={form.productType} onChange={set('productType')} required>
            <option value="">{t('getStarted.selectProduct')}</option>
            {LOAN_PRODUCTS.map((value) => (
              <option key={value} value={value}>
                {t(`options.${value}`)}
              </option>
            ))}
          </select>
        </Field>

        <Field label={t('getStarted.purpose')} required>
          <select className={inputClass} value={form.purpose} onChange={set('purpose')} required>
            <option value="">{t('getStarted.selectPurpose')}</option>
            {LOAN_USES.map((value) => (
              <option key={value} value={value}>
                {t(`options.${value}`)}
              </option>
            ))}
          </select>
        </Field>
        {form.purpose === 'other' ? (
          <Field label={t('getStarted.otherPurpose')} required>
            <input
              className={inputClass}
              value={form.purposeDetail}
              onChange={set('purposeDetail')}
              required
            />
          </Field>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('getStarted.employmentStatus')} required>
            <select
              className={inputClass}
              value={form.employmentStatus}
              onChange={set('employmentStatus')}
              required
            >
              <option value="">{t('getStarted.selectEmployment')}</option>
              {EMPLOYMENT_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {t(`options.${value}`)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('getStarted.monthlyIncome')} required>
            <input
              className={inputClass}
              type="number"
              min={1}
              step="1"
              inputMode="numeric"
              value={form.monthlyIncome}
              onChange={set('monthlyIncome')}
              placeholder={t('getStarted.incomePlaceholder')}
              required
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('getStarted.firstName')} required>
            <input
              className={inputClass}
              value={form.firstname}
              onChange={set('firstname')}
              autoComplete="given-name"
              required
            />
          </Field>
          <Field label={t('getStarted.lastName')} required>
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
          <p className="mb-1.5 text-[14px] font-medium text-[#111814]">
            {t('getStarted.phone')}
            <span className="ml-0.5 font-semibold text-[#B42318]" aria-hidden="true">
              *
            </span>
          </p>
          <div className="grid gap-2 min-[420px]:grid-cols-[9.75rem_minmax(0,1fr)]">
            <select
              className="h-12 w-full min-w-0 rounded-[12px] border border-[#DDE4DF] bg-white px-2.5 text-[14px] text-[#111814] focus:border-[#0F6B4F] focus:outline-none focus:shadow-[0_0_0_3px_rgba(15,107,79,0.08)]"
              value={form.countryCode}
              onChange={set('countryCode')}
              aria-label={t('getStarted.countryCode')}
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
              placeholder={t('getStarted.phonePlaceholder')}
              aria-label={t('getStarted.phoneAfter', { dial: selected.dial })}
              required
            />
          </div>
          <p className="mt-1.5 text-[12.5px] text-[#68736C]">{t('getStarted.phoneHint')}</p>
        </div>

        <Field label={t('getStarted.email')} required>
          <input
            className={inputClass}
            type="email"
            value={form.email}
            onChange={set('email')}
            autoComplete="email"
            required
          />
        </Field>

        <label className="flex items-start gap-3 py-2 text-[14px] text-[#3D4A44]">
          <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[#073D2D]" checked={form.consent} onChange={set('consent')} required />
          <span>
            {t('getStarted.consent')}
            <span className="ml-0.5 font-semibold text-[#B42318]" aria-hidden="true">
              *
            </span>
          </span>
        </label>
        <PrimaryButton type="submit" className="w-full" disabled={submitting}>
          {submitting ? t('getStarted.submitting') : t('getStarted.submit')}
        </PrimaryButton>
      </form>
    </AuthLayout>
  )
}
