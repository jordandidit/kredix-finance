import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { messageFromError } from '../api/errors'
import { useAuth } from '../auth/AuthContext'
import { postLoginPathFor } from '../auth/roles'
import { resendActivationOtp } from '../services/authService'
import AuthLayout from '../components/portal/AuthLayout'
import { Alert, Field, PrimaryButton, SecondaryButton, inputClass } from '../components/portal/ui'

export default function VerifyOtp() {
  const navigate = useNavigate()
  const location = useLocation()
  const { activateWithOtp } = useAuth()
  const [emailOrPhoneNumber, setEmailOrPhoneNumber] = useState(location.state?.emailOrPhoneNumber || '')
  const [otp, setOtp] = useState('')
  const [message, setMessage] = useState(location.state?.message || '')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const onSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const { user, result } = await activateWithOtp({ emailOrPhoneNumber, otp })
      const next = location.state?.next || '/apply'
      if (user) {
        navigate(postLoginPathFor(user, next), { replace: true })
        return
      }
      setMessage(result?.message || 'Account activated. You can now sign in.')
      navigate(`/login?next=${encodeURIComponent(next)}`, { replace: true })
    } catch (err) {
      setError(messageFromError(err, 'Could not verify this code.'))
    } finally {
      setSubmitting(false)
    }
  }

  const resend = async () => {
    setError('')
    try {
      const result = await resendActivationOtp(emailOrPhoneNumber)
      setMessage(result?.message || 'A new verification code has been sent.')
    } catch (err) {
      setError(messageFromError(err, 'Could not resend the code.'))
    }
  }

  return (
    <AuthLayout
      title="Verify your account"
      description="Enter the one-time code sent to your phone or email."
      footer={
        <>
          <Link to="/login" className="inline-flex min-h-11 items-center font-semibold text-[#073D2D]">
            Back to sign in
          </Link>
        </>
      }
    >
      <form className="space-y-4" onSubmit={onSubmit}>
        {message ? <Alert tone="success">{message}</Alert> : null}
        {error ? <Alert>{error}</Alert> : null}
        <Field label="Email or phone number">
          <input
            className={inputClass}
            value={emailOrPhoneNumber}
            onChange={(event) => setEmailOrPhoneNumber(event.target.value)}
            required
          />
        </Field>
        <Field label="Verification code">
          <input className={inputClass} value={otp} onChange={(event) => setOtp(event.target.value)} required />
        </Field>
        <PrimaryButton type="submit" className="w-full" disabled={submitting}>
          {submitting ? 'Verifying…' : 'Verify and continue'}
        </PrimaryButton>
        <SecondaryButton className="w-full" onClick={resend} disabled={!emailOrPhoneNumber}>
          Resend code
        </SecondaryButton>
      </form>
    </AuthLayout>
  )
}
