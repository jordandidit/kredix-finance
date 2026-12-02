import { useState } from 'react'
import { getRefreshToken } from '../../auth/tokenStorage'
import { messageFromError } from '../../api/errors'
import { changePassword } from '../../services/authService'
import { changePasswordProblem } from '../../utils/changePassword'
import PasswordField from './PasswordField'
import { Alert, Card, PrimaryButton } from './ui'

const EMPTY = { current: '', next: '', confirm: '' }

export default function ChangePasswordCard() {
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const set = (key) => (event) => {
    const value = event.target.value
    setForm((current) => ({ ...current, [key]: value }))
  }

  const submit = async (event) => {
    event.preventDefault()
    if (saving) return
    setSuccess('')
    const problem = changePasswordProblem(form)
    setError(problem)
    if (problem) return
    setSaving(true)
    try {
      await changePassword({
        currentPassword: form.current,
        newPassword: form.next,
        confirmationPassword: form.confirm,
        // Keeps this device signed in; the server signs out the others.
        refreshToken: getRefreshToken() || undefined,
      })
      setForm(EMPTY)
      setSuccess('Password changed. Your other devices have been signed out.')
    } catch (err) {
      setError(messageFromError(err, 'Could not change your password. Please try again.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <h2 className="text-[17px] font-semibold tracking-[-0.03em]">Change password</h2>
      <form className="mt-5 space-y-4" onSubmit={submit} noValidate>
        {error ? <Alert>{error}</Alert> : null}
        {success ? <Alert tone="success">{success}</Alert> : null}
        <PasswordField
          label="Current password"
          id="current-password"
          name="current-password"
          value={form.current}
          onChange={set('current')}
        />
        <PasswordField
          label="New password"
          id="new-password"
          name="new-password"
          autoComplete="new-password"
          value={form.next}
          onChange={set('next')}
          showStrength
        />
        <PasswordField
          label="Confirm new password"
          id="confirm-password"
          name="confirm-password"
          autoComplete="new-password"
          value={form.confirm}
          onChange={set('confirm')}
        />
        <PrimaryButton type="submit" disabled={saving}>
          {saving ? 'Changing…' : 'Change password'}
        </PrimaryButton>
      </form>
    </Card>
  )
}
