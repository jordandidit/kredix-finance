import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { messageFromError } from '../api/errors'
import { activatePrivilegedInvite } from '../services/authService'
import AuthLayout from '../components/portal/AuthLayout'
import PasswordField from '../components/portal/PasswordField'
import { Alert, PrimaryButton } from '../components/portal/ui'

export default function StaffActivate() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const token = String(params.get('token') || '').trim()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event) => {
    event.preventDefault()
    setError('')

    if (!token) {
      setError('This page needs the link from your invitation email.')
      return
    }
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
      // Invite link token is an activation token. Set the password on the same call —
      // reset-password-by-token expects a different (forgot-password) token type.
      await activatePrivilegedInvite({
        token,
        password,
        confirmPassword,
        mfaCode: null,
      })

      navigate('/login?next=/staff/dashboard', {
        replace: true,
        state: {
          message: 'Your staff account is ready. Sign in with your new password.',
        },
      })
    } catch (err) {
      const message = messageFromError(err, '')
      if (err?.status === 429) {
        setError('Too many attempts. Please try again shortly.')
      } else if (/not pending activation|already (accepted|activated|active)/i.test(message)) {
        setError(
          'This invitation was already activated. Sign in if you already set a password, or use Forgot password if you need a new one.',
        )
      } else if (/invalid or expired/i.test(message)) {
        setError(
          'This invitation link is invalid or has expired. Ask your Kredix admin to resend the invite.',
        )
      } else if (/mfa/i.test(message)) {
        setError(
          message ||
            'This account requires an authenticator code. Complete MFA setup from the invitation email, then try again.',
        )
      } else {
        setError(message || 'Could not activate your account. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="Activate your staff account"
      description="Choose a password to accept your invitation. Use the link from your invitation email — no extra code is needed."
      footer={
        <>
          Already set up?{' '}
          <Link to="/login?next=/staff/dashboard" className="font-semibold text-[#073D2D]">
            Sign in
          </Link>
          {' · '}
          <Link to="/reset-password" className="font-semibold text-[#073D2D]">
            Forgot password
          </Link>
        </>
      }
    >
      <div className="space-y-4">
        {error ? <Alert>{error}</Alert> : null}

        {!token ? (
          <Alert tone="warning">
            Open the invitation email from Kredix and use the activation link. It looks like
            /staff/activate?token=…
          </Alert>
        ) : (
          <form className="space-y-4" onSubmit={submit} noValidate>
            <PasswordField
              id="staff-new-password"
              label="New password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              minLength={12}
              showStrength
            />
            <PasswordField
              id="staff-confirm-password"
              label="Confirm password"
              name="confirmPassword"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              autoComplete="new-password"
              minLength={12}
            />
            <p className="text-[12.5px] leading-relaxed text-[#68736C]">
              Use at least 12 characters. Your invitation is accepted and this password is saved in one
              step.
            </p>
            <PrimaryButton type="submit" className="w-full" disabled={submitting || !password || !confirmPassword}>
              {submitting ? 'Activating…' : 'Activate and set password'}
            </PrimaryButton>
          </form>
        )}
      </div>
    </AuthLayout>
  )
}
