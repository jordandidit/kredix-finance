import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { messageFromError } from '../api/errors'
import { confirmPasswordReset, requestPasswordReset, resetPasswordByToken } from '../services/authService'
import AuthLayout from '../components/portal/AuthLayout'
import PasswordField from '../components/portal/PasswordField'
import { Alert, Field, PrimaryButton, SecondaryButton, inputClass } from '../components/portal/ui'

export default function ForgotPassword() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const tokenFromLink = String(params.get('token') || '').trim()
  const [step, setStep] = useState(tokenFromLink ? 2 : 1)
  const [emailOrPhoneNumber, setEmailOrPhoneNumber] = useState('')
  const [otp, setOtp] = useState('')
  const [token, setToken] = useState(tokenFromLink)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState(
    tokenFromLink ? 'Enter a new password to finish resetting your account.' : '',
  )

  const requestCode = async (event) => {
    event.preventDefault()
    setError('')
    setMessage('')
    setSubmitting(true)
    try {
      const result = await requestPasswordReset(emailOrPhoneNumber)
      setMessage(
        result?.message ||
          'If an account exists for that email or phone, a reset code or link has been sent.',
      )
      setStep(2)
    } catch (err) {
      if (err?.status === 429) {
        setError('Too many attempts. Please try again shortly.')
      } else {
        setError(messageFromError(err, 'Could not start password reset. Please try again.'))
      }
    } finally {
      setSubmitting(false)
    }
  }

  const submitReset = async (event) => {
    event.preventDefault()
    setError('')
    setMessage('')
    if (password.length < 12 || password.length > 128) {
      setError('Use a password between 12 and 128 characters.')
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    setSubmitting(true)
    try {
      let result
      if (token) {
        result = await resetPasswordByToken({ token, newPassword: password })
      } else {
        result = await confirmPasswordReset({
          emailOrPhoneNumber,
          otp,
          newPassword: password,
        })
      }
      navigate('/login', {
        replace: true,
        state: {
          message: result?.message || 'Password updated. Sign in with your new password.',
        },
      })
    } catch (err) {
      if (err?.status === 429) {
        setError('Too many attempts. Please try again shortly.')
      } else {
        setError(messageFromError(err, 'Could not reset your password. Check the code and try again.'))
      }
    } finally {
      setSubmitting(false)
    }
  }

  const resend = async () => {
    setError('')
    setSubmitting(true)
    try {
      const result = await requestPasswordReset(emailOrPhoneNumber)
      setMessage(result?.message || 'A new reset message has been sent.')
    } catch (err) {
      setError(messageFromError(err, 'Could not resend the code.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="Forgot password"
      description={
        step === 1
          ? 'Enter the email or phone number on your Kredix account. We will send reset steps by email or SMS.'
          : token
            ? 'Choose a new password for your account.'
            : 'Enter the code from your message, then choose a new password.'
      }
      footer={
        <>
          Remembered it?{' '}
          <Link to="/login" className="font-semibold text-[#073D2D]">
            Sign in
          </Link>
        </>
      }
    >
      {step === 1 ? (
        <form className="space-y-4" onSubmit={requestCode}>
          {error ? <Alert>{error}</Alert> : null}
          {message ? <Alert tone="success">{message}</Alert> : null}
          <Field label="Email or phone number">
            <input
              className={inputClass}
              value={emailOrPhoneNumber}
              onChange={(event) => setEmailOrPhoneNumber(event.target.value)}
              autoComplete="username"
              required
            />
          </Field>
          <PrimaryButton type="submit" className="w-full" disabled={submitting}>
            {submitting ? 'Sending…' : 'Send reset steps'}
          </PrimaryButton>
        </form>
      ) : (
        <form className="space-y-4" onSubmit={submitReset}>
          {error ? <Alert>{error}</Alert> : null}
          {message ? <Alert tone="success">{message}</Alert> : null}
          {!token ? (
            <>
              <Field label="Email or phone number">
                <input
                  className={inputClass}
                  value={emailOrPhoneNumber}
                  onChange={(event) => setEmailOrPhoneNumber(event.target.value)}
                  autoComplete="username"
                  required
                />
              </Field>
              <Field label="Reset code">
                <input
                  className={inputClass}
                  value={otp}
                  onChange={(event) => setOtp(event.target.value)}
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  required
                />
              </Field>
            </>
          ) : (
            <Field label="Reset token">
              <input
                className={inputClass}
                value={token}
                onChange={(event) => setToken(event.target.value)}
                required
              />
            </Field>
          )}
          <PasswordField
            label="New password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            minLength={12}
            showStrength
            id="new-password"
            name="new-password"
          />
          <PasswordField
            label="Confirm new password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            autoComplete="new-password"
            minLength={12}
            id="confirm-password"
            name="confirm-password"
          />
          <PrimaryButton type="submit" className="w-full" disabled={submitting}>
            {submitting ? 'Updating password…' : 'Update password'}
          </PrimaryButton>
          {!token ? (
            <SecondaryButton
              type="button"
              className="w-full"
              onClick={resend}
              disabled={submitting || !emailOrPhoneNumber}
            >
              Resend code
            </SecondaryButton>
          ) : null}
          <button
            type="button"
            className="w-full text-center text-[14px] font-medium text-[#0F6B4F]"
            onClick={() => {
              setStep(1)
              setError('')
              setOtp('')
              setToken('')
              setPassword('')
              setConfirmPassword('')
            }}
          >
            Use a different email or phone
          </button>
        </form>
      )}
    </AuthLayout>
  )
}
