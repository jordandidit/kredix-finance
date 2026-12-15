import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { messageFromError } from '../api/errors'
import { useAuth } from '../auth/AuthContext'
import { postLoginPathFor } from '../auth/roles'
import { isActivationOtpRequired, resendActivationOtp, sessionNeedsActivationOtp } from '../services/authService'
import AuthLayout from '../components/portal/AuthLayout'
import { Alert, Field, PrimaryButton, inputClass } from '../components/portal/ui'

export default function Login() {
  const { login, isAuthenticated, loading, homePath, user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const [emailOrPhoneNumber, setEmailOrPhoneNumber] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [info] = useState(location.state?.message || '')

  const onSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const { user: signedIn, session, needsOtp } = await login({ emailOrPhoneNumber, password })
      if (needsOtp || sessionNeedsActivationOtp(session)) {
        await resendActivationOtp(emailOrPhoneNumber)
        navigate('/verify-otp', {
          replace: true,
          state: {
            emailOrPhoneNumber: emailOrPhoneNumber.trim(),
            next: params.get('next'),
            message: 'Your account still needs verification. A new code has been sent.',
          },
        })
        return
      }
      navigate(postLoginPathFor(signedIn, params.get('next')), { replace: true })
    } catch (err) {
      if (isActivationOtpRequired(err)) {
        try {
          await resendActivationOtp(emailOrPhoneNumber)
          navigate('/verify-otp', {
            replace: true,
            state: {
              emailOrPhoneNumber: emailOrPhoneNumber.trim(),
              next: params.get('next'),
              message: 'Your verification code has expired or was not used. A new code has been sent.',
            },
          })
          return
        } catch (resendErr) {
          setError(messageFromError(resendErr, 'Could not send a verification code. Please try again.'))
          return
        }
      }
      setError(messageFromError(err, 'Could not sign in. Check your details and try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  if (!loading && isAuthenticated) {
    return <Navigate to={postLoginPathFor(user, params.get('next')) || homePath} replace />
  }

  return (
    <AuthLayout
      title="Sign in"
      description="Use your Kredix finance email or phone number to continue your application or manage a loan. Kredix staff sign in here too, with their work account."
      footer={
        <>
          New to Kredix finance?{' '}
          <Link to="/apply" className="inline-flex min-h-11 items-center font-semibold text-[#073D2D]">
            Apply for loan
          </Link>
        </>
      }
    >
      <form className="space-y-4" onSubmit={onSubmit}>
        {info ? <Alert tone="success">{info}</Alert> : null}
        {error ? <Alert>{error}</Alert> : null}
        <Field label="Email or phone number">
          <input
            className={inputClass}
            value={emailOrPhoneNumber}
            onChange={(event) => setEmailOrPhoneNumber(event.target.value)}
            autoComplete="username"
            required
          />
        </Field>
        <Field label="Password">
          <div className="relative">
            <input
              className={`${inputClass} pr-12`}
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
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
          <div className="mt-0.5 text-right">
            <Link to="/reset-password" className="inline-flex min-h-11 items-center text-[13.5px] font-semibold text-[#0F6B4F] hover:text-[#073D2D]">
              Forgot password?
            </Link>
          </div>
        </Field>
        <PrimaryButton type="submit" className="w-full" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </PrimaryButton>
      </form>
    </AuthLayout>
  )
}
