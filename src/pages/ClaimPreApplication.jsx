import PreApplicationDocuments from '../components/application/PreApplicationDocuments'
import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { messageFromError } from '../api/errors'
import { useAuth } from '../auth/AuthContext'
import { isBorrowerUser } from '../auth/roles'
import { COUNTRY_CODES, countryByIso, toE164 } from '../data/countryCodes'
import { registerUser, resendActivationOtp } from '../services/authService'
import { claimPreApplication } from '../services/preApplicationService'
import AuthLayout from '../components/portal/AuthLayout'
import BrandLoader from '../components/portal/BrandLoader'
import PasswordField from '../components/portal/PasswordField'
import { Alert, Field, PrimaryButton, inputClass } from '../components/portal/ui'

/**
 * Email claim link: /apply/claim?token=...
 *
 * 1) Guest → create account (or sign in), keeping the token in ?next=
 * 2) Verify OTP
 * 3) Signed-in borrower → claim token → continue apply
 */
export default function ClaimPreApplication() {
  const { user, loading, isAuthenticated } = useAuth()
  const [params] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const token = String(params.get('token') || '').trim()
  const [mode, setMode] = useState('create') // create | signin-hint
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [claiming, setClaiming] = useState(false)
  const [claimed, setClaimed] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({
    firstname: '',
    lastname: '',
    countryCode: 'RW',
    phoneNumber: '',
    email: '',
    password: '',
    optedIn: true,
  })

  const claimPath = location.pathname.startsWith('/apply/claim') ? '/apply/claim' : '/claim'
  const next = token ? `${claimPath}?token=${encodeURIComponent(token)}` : claimPath
  const selected = countryByIso(form.countryCode)

  const set = (key) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value
    setForm((current) => ({ ...current, [key]: value }))
  }

  useEffect(() => {
    if (loading || !isAuthenticated || !isBorrowerUser(user) || !token || claimed) return undefined
    let cancelled = false
    setClaiming(true)
    setError('')
    claimPreApplication(token)
      .then((result) => {
        if (cancelled) return
        setClaimed({ requiredDocuments: result?.requiredDocuments })
        setMessage(
          result?.message ||
            'Your application was linked to your account. Continue to finish your details and documents.',
        )
      })
      .catch((err) => {
        if (!cancelled) setError(messageFromError(err, 'Could not claim this application.'))
      })
      .finally(() => {
        if (!cancelled) setClaiming(false)
      })
    return () => {
      cancelled = true
    }
  }, [loading, isAuthenticated, user, token, claimed])

  const onCreateAccount = async (event) => {
    event.preventDefault()
    setError('')
    if (form.password.length < 8) {
      setError('Use a password with at least 8 characters.')
      return
    }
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
      try {
        await resendActivationOtp(phoneNumber)
      } catch {
        /* Register may already have issued a code. */
      }
      navigate('/verify-otp', {
        replace: true,
        state: {
          emailOrPhoneNumber: phoneNumber,
          next,
          message:
            result?.message ||
            'Account created. Enter the verification code we sent, then we will link your financing request.',
        },
      })
    } catch (err) {
      setError(messageFromError(err, 'Could not create your account.'))
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <BrandLoader fullScreen />

  if (!token) {
    return (
      <AuthLayout title="Invalid link" description="This claim link is missing a token.">
        <Alert>Ask Kredix to resend your application email, or start again from Apply for loan.</Alert>
        <div className="mt-6">
          <Link to="/apply" className="font-semibold text-[#073D2D]">
            Apply for loan
          </Link>
        </div>
      </AuthLayout>
    )
  }

  if (!isAuthenticated) {
    return (
      <AuthLayout
        title={mode === 'create' ? 'Create your account' : 'Sign in to continue'}
        description={
          mode === 'create'
            ? 'This link is from your loan application email. Create your Kredix account here, verify the code we send, and we will attach your financing request.'
            : 'Use the email or phone from your loan application, then we will link the application.'
        }
        footer={
          mode === 'create' ? (
            <>
              Already finished account setup?{' '}
              <button
                type="button"
                className="font-semibold text-[#073D2D]"
                onClick={() => setMode('signin-hint')}
              >
                Sign in instead
              </button>
            </>
          ) : (
            <>
              New here?{' '}
              <button
                type="button"
                className="font-semibold text-[#073D2D]"
                onClick={() => setMode('create')}
              >
                Create an account
              </button>
            </>
          )
        }
      >
        {mode === 'create' ? (
          <form className="space-y-4" onSubmit={onCreateAccount}>
            <Alert tone="info">
              Step 1 of 3 — create account, then verify your code, then we link this application.
            </Alert>
            {error ? <Alert>{error}</Alert> : null}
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
            <PasswordField
              value={form.password}
              onChange={set('password')}
              autoComplete="new-password"
              minLength={8}
              showStrength
              id="claim-password"
            />
            <label className="flex items-start gap-3 text-[14px] text-[#3D4A44]">
              <input type="checkbox" className="mt-1" checked={form.optedIn} onChange={set('optedIn')} />
              I agree to be contacted about my application and account.
            </label>
            <PrimaryButton type="submit" className="w-full" disabled={submitting}>
              {submitting ? 'Creating account…' : 'Create account and continue'}
            </PrimaryButton>
          </form>
        ) : (
          <div className="space-y-4">
            <Alert tone="info">
              Sign in with the account you created. We will return here and link your financing request.
            </Alert>
            <PrimaryButton
              className="w-full"
              onClick={() =>
                navigate(`/login?next=${encodeURIComponent(next)}`, {
                  state: {
                    message: 'Sign in, then we will link the application from your email.',
                  },
                })
              }
            >
              Go to sign in
            </PrimaryButton>
            <button
              type="button"
              className="w-full text-center text-[14px] font-medium text-[#0F6B4F]"
              onClick={() => setMode('create')}
            >
              Back to create account
            </button>
          </div>
        )}
      </AuthLayout>
    )
  }

  if (!isBorrowerUser(user)) {
    return <Navigate to="/staff/dashboard" replace />
  }

  return (
    <AuthLayout
      title={claimed ? 'Application linked' : 'Linking your application'}
      description={
        claimed
          ? 'Your pre-application is on your account. Continue to complete the remaining application steps.'
          : 'One moment while we attach the request from your email to this account.'
      }
      footer={
        <Link to="/loans" className="font-semibold text-[#073D2D]">
          My loans
        </Link>
      }
    >
      {error ? <Alert>{error}</Alert> : null}
      {message ? <Alert tone="success">{message}</Alert> : null}
      <PreApplicationDocuments types={claimed?.requiredDocuments} />
      {claiming ? <p className="text-[14.5px] text-[#68736C]">Claiming…</p> : null}
      {claimed ? (
        <PrimaryButton className="mt-6 w-full" onClick={() => navigate('/apply', { replace: true })}>
          Continue application
        </PrimaryButton>
      ) : null}
      {error && !claiming ? (
        <PrimaryButton className="mt-6 w-full" onClick={() => window.location.reload()}>
          Try again
        </PrimaryButton>
      ) : null}
    </AuthLayout>
  )
}
