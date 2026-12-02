import { useEffect, useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { messageFromError } from '../../api/errors'
import { useAuth } from '../../auth/AuthContext'
import { isTrustAdmin } from '../../auth/roles'
import {
  REASON_CODE_OPTIONS,
  STAFF_ROLE_LABELS,
  STAFF_ROLE_OPTIONS,
  deleteStaffAccount,
  getStaffDashboard,
  groupStaffRows,
  provisionStaffAccount,
  resendStaffInvite,
  revokeStaffRole,
} from '../../services/staffAccountsService'
import { formatDateTime } from '../../utils/money'
import {
  Alert,
  Card,
  EmptyState,
  Field,
  LoadingScreen,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  inputClass,
  textareaClass,
} from '../../components/portal/ui'

const EMPTY_FORM = {
  email: '',
  targetRole: 'LOAN_OFFICER',
  reasonCode: 'NEW_HIRE',
  customReasonCode: '',
  reasonDetail: '',
  ticketReference: '',
  validUntil: '',
}

function StatusPill({ status }) {
  const active = status === 'ACTIVE'
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-[12px] font-semibold ${
        active ? 'bg-[#E9F8EF] text-[#0F6B4F]' : 'bg-[#FFF4D6] text-[#7A5B00]'
      }`}
    >
      {active ? 'Active' : status === 'PENDING_ACTIVATION' ? 'Invite pending' : status || '—'}
    </span>
  )
}

export default function StaffAccounts() {
  const { user } = useAuth()
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [form, setForm] = useState(EMPTY_FORM)
  const [revoking, setRevoking] = useState(null)
  const [revokeReason, setRevokeReason] = useState('')
  const [deleting, setDeleting] = useState(null)
  const [deleteReason, setDeleteReason] = useState('')
  const [deleteEmail, setDeleteEmail] = useState('')

  const allowed = isTrustAdmin(user)

  const load = async () => {
    setLoading(true)
    try {
      setDashboard(await getStaffDashboard())
    } catch (err) {
      setError(messageFromError(err, 'Could not load staff accounts.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (allowed) load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allowed])

  const people = useMemo(() => groupStaffRows(dashboard?.currentPrivilegedUsers), [dashboard])
  const activity = Array.isArray(dashboard?.recentActivity) ? dashboard.recentActivity.slice(0, 10) : []
  const roleInfo = STAFF_ROLE_OPTIONS.find((role) => role.value === form.targetRole)

  if (!allowed) return <Navigate to="/staff/dashboard" replace />

  const setField = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  const run = async (label, action, successMessage) => {
    setBusy(label)
    setError('')
    setMessage('')
    try {
      await action()
      setMessage(successMessage)
      await load()
      return true
    } catch (err) {
      const text = messageFromError(err, 'Action failed.')
      const lendingRole = ['LOAN_OFFICER', 'MANAGING_DIRECTOR', 'CREDIT_COMMITTEE', 'ACCOUNTANT'].includes(form.targetRole)
      setError(
        label === 'provision' && lendingRole && /malformed/i.test(text)
          ? 'That role is not available on this environment yet. Use Support agent, Platform admin, or Trust admin, or ask operations to update staff accounts.'
          : text,
      )
      return false
    } finally {
      setBusy('')
    }
  }

  const reasonCode = form.reasonCode === 'OTHER' ? form.customReasonCode.trim() : form.reasonCode
  const validUntilInPast = form.validUntil && new Date(form.validUntil).getTime() <= Date.now()
  const canSubmit =
    form.email.trim() && form.targetRole && reasonCode && reasonCode.length <= 80 && !validUntilInPast && !busy

  const submit = async (event) => {
    event.preventDefault()
    if (!canSubmit) return
    const email = form.email.trim().toLowerCase()
    const ok = await run(
      'provision',
      () =>
        provisionStaffAccount({
          email,
          targetRole: form.targetRole,
          reasonCode,
          reasonDetail: form.reasonDetail,
          ticketReference: form.ticketReference,
          validUntil: form.validUntil || null,
        }),
      `Invite sent to ${email} as ${STAFF_ROLE_LABELS[form.targetRole] || form.targetRole}. If they already have an active account, the role is added and they must sign in again.`,
    )
    if (ok) setForm(EMPTY_FORM)
  }

  const startAddRole = (email) => {
    setForm({ ...EMPTY_FORM, email, reasonCode: 'ROLE_CHANGE' })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const confirmRevoke = async () => {
    if (!revoking || !revokeReason.trim()) return
    const ok = await run(
      'revoke',
      () => revokeStaffRole(revoking.userId, revoking.role, revokeReason),
      `${STAFF_ROLE_LABELS[revoking.role] || revoking.role} removed from ${revoking.email}. They have been signed out.`,
    )
    if (ok) {
      setRevoking(null)
      setRevokeReason('')
    }
  }

  const deleteReady =
    Boolean(deleting && deleteReason.trim()) &&
    deleteEmail.trim().toLowerCase() === String(deleting?.email || '').toLowerCase()

  const confirmDelete = async () => {
    if (!deleteReady) return
    const ok = await run(
      'delete',
      () => deleteStaffAccount(deleting.userId, deleteReason),
      `${deleting.email} was deleted. All roles were removed and they have been signed out.`,
    )
    if (ok) setDeleting(null)
  }

  return (
    <div>
      <PageHeader
        eyebrow="Administration"
        title="Staff accounts"
        description="Invite staff by email and role. Kredix emails them an invite link; they set their own password with Forgot password. You never see or set passwords."
      />
      {error ? (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      ) : null}
      {message ? (
        <div className="mb-4">
          <Alert tone="success">{message}</Alert>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <Card>
          <h2 className="text-[16px] font-semibold">Add staff or role</h2>
          <p className="mt-1 text-[13.5px] text-[#68736C]">
            To give someone a second role, enter the same email with the new role. Their existing roles stay.
          </p>
          <form className="mt-4 space-y-4" onSubmit={submit} noValidate>
            <Field label="Work email" required>
              <input
                className={inputClass}
                type="email"
                autoComplete="off"
                value={form.email}
                onChange={setField('email')}
                placeholder="name@kredixfinance.rw"
                required
              />
            </Field>
            <Field label="Role" hint={roleInfo?.who} required>
              <select className={inputClass} value={form.targetRole} onChange={setField('targetRole')} required>
                {STAFF_ROLE_OPTIONS.map((role) => (
                  <option key={role.value} value={role.value}>
                    {role.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Reason" required>
              <select className={inputClass} value={form.reasonCode} onChange={setField('reasonCode')} required>
                {REASON_CODE_OPTIONS.map((reason) => (
                  <option key={reason.value} value={reason.value}>
                    {reason.label}
                  </option>
                ))}
                <option value="OTHER">Other…</option>
              </select>
            </Field>
            {form.reasonCode === 'OTHER' ? (
              <Field label="Reason code" hint="Short code, up to 80 characters." required>
                <input
                  className={inputClass}
                  maxLength={80}
                  value={form.customReasonCode}
                  onChange={setField('customReasonCode')}
                  placeholder="e.g. AUDIT_ACCESS"
                  required
                />
              </Field>
            ) : null}
            <Field label="Details (optional)">
              <textarea
                className={textareaClass}
                rows={2}
                maxLength={500}
                value={form.reasonDetail}
                onChange={setField('reasonDetail')}
                placeholder="e.g. Joined credit team"
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Ticket reference (optional)">
                <input
                  className={inputClass}
                  maxLength={120}
                  value={form.ticketReference}
                  onChange={setField('ticketReference')}
                  placeholder="HR-1042"
                />
              </Field>
              <Field label="Access ends (optional)" hint="Leave empty for permanent access.">
                <input
                  className={inputClass}
                  type="datetime-local"
                  value={form.validUntil}
                  onChange={setField('validUntil')}
                />
              </Field>
            </div>
            {validUntilInPast ? <Alert tone="warning">The end date must be in the future.</Alert> : null}
            <PrimaryButton type="submit" disabled={!canSubmit}>
              {busy === 'provision' ? 'Sending invite…' : 'Send invite'}
            </PrimaryButton>
          </form>
        </Card>

        <div className="space-y-6">
          <Card>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[16px] font-semibold">Staff</h2>
              <SecondaryButton onClick={load} disabled={loading || Boolean(busy)}>
                Refresh
              </SecondaryButton>
            </div>
            {loading && !dashboard ? (
              <LoadingScreen label="Loading staff" />
            ) : !people.length ? (
              <div className="mt-4">
                <EmptyState title="No staff yet" body="Invited staff will appear here." />
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-[#E4E9E6]">
                {people.map((person) => {
                  const pending = person.roles.some((row) => row.activationStatus === 'PENDING_ACTIVATION')
                  const isSelf = user?.email && person.email?.toLowerCase() === user.email.toLowerCase()
                  return (
                    <li key={person.userId || person.email} className="py-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="text-[14.5px] font-semibold text-[#073D2D]">
                            {person.email}
                            {isSelf ? <span className="ml-2 text-[12px] font-medium text-[#68736C]">(you)</span> : null}
                          </p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {person.roles.map((row) => (
                              <span
                                key={row.role}
                                className="inline-flex items-center gap-1.5 rounded-full border border-[#DDE4DF] bg-[#FAFBFA] py-1 pl-3 pr-1.5 text-[12.5px] font-medium"
                              >
                                {STAFF_ROLE_LABELS[row.role] || row.role}
                                {row.validUntil ? (
                                  <span className="text-[#7A5B00]">until {formatDateTime(row.validUntil)}</span>
                                ) : null}
                                {!isSelf ? (
                                  <button
                                    type="button"
                                    className="rounded-full px-1.5 text-[#B42318] hover:bg-[#FDECEC]"
                                    aria-label={`Remove ${STAFF_ROLE_LABELS[row.role] || row.role}`}
                                    onClick={() => {
                                      setDeleting(null)
                                      setRevoking({ userId: person.userId, email: person.email, role: row.role })
                                      setRevokeReason('')
                                    }}
                                  >
                                    ×
                                  </button>
                                ) : null}
                              </span>
                            ))}
                          </div>
                          <p className="mt-2 text-[12.5px] text-[#68736C]">
                            Granted by {person.roles[0]?.grantedBy || '—'} · {formatDateTime(person.roles[0]?.grantedAt)}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          <StatusPill status={pending ? 'PENDING_ACTIVATION' : 'ACTIVE'} />
                          <div className="flex flex-wrap justify-end gap-2">
                            {pending && person.userId ? (
                              <button
                                type="button"
                                className="text-[13px] font-semibold text-[#0F6B4F] disabled:opacity-50"
                                disabled={Boolean(busy)}
                                onClick={() =>
                                  run(
                                    `resend-${person.userId}`,
                                    () => resendStaffInvite(person.userId),
                                    `A new invite was sent to ${person.email}. The previous link no longer works.`,
                                  )
                                }
                              >
                                {busy === `resend-${person.userId}` ? 'Resending…' : 'Resend invite'}
                              </button>
                            ) : null}
                            {!isSelf ? (
                              <button
                                type="button"
                                className="text-[13px] font-semibold text-[#073D2D]"
                                onClick={() => startAddRole(person.email)}
                              >
                                Add role
                              </button>
                            ) : null}
                            {!isSelf && person.userId && person.email ? (
                              <button
                                type="button"
                                className="text-[13px] font-semibold text-[#B42318] disabled:opacity-50"
                                disabled={Boolean(busy)}
                                onClick={() => {
                                  setRevoking(null)
                                  setDeleting({ userId: person.userId, email: person.email })
                                  setDeleteReason('')
                                  setDeleteEmail('')
                                }}
                              >
                                Delete account
                              </button>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      {deleting && deleting.userId === person.userId ? (
                        <div className="mt-3 space-y-3 rounded-[14px] border border-[#F0C7C3] bg-[#FDECEC] p-4">
                          <p className="text-[14px] font-semibold text-[#B42318]">Delete {person.email} for good?</p>
                          <p className="text-[13px] text-[#7A1F17]">
                            This cannot be undone. Every role is removed, they are signed out, and their login and
                            contact details are erased. Their name stays on past loan records.
                          </p>
                          <Field label="Reason" required>
                            <textarea
                              className={textareaClass}
                              rows={2}
                              value={deleteReason}
                              onChange={(event) => setDeleteReason(event.target.value)}
                              placeholder="e.g. Left the company"
                            />
                          </Field>
                          <Field label="Type their email to confirm" required>
                            <input
                              className={inputClass}
                              autoComplete="off"
                              value={deleteEmail}
                              onChange={(event) => setDeleteEmail(event.target.value)}
                            />
                          </Field>
                          <div className="flex flex-wrap gap-2">
                            <PrimaryButton
                              className="bg-[#B42318]"
                              disabled={!deleteReady || Boolean(busy)}
                              onClick={confirmDelete}
                            >
                              {busy === 'delete' ? 'Deleting…' : 'Delete for good'}
                            </PrimaryButton>
                            <SecondaryButton onClick={() => setDeleting(null)} disabled={Boolean(busy)}>
                              Cancel
                            </SecondaryButton>
                          </div>
                        </div>
                      ) : null}

                      {revoking && revoking.email === person.email ? (
                        <div className="mt-3 rounded-[14px] border border-[#F0C7C3] bg-[#FDECEC] p-4">
                          <p className="text-[14px] font-semibold text-[#B42318]">
                            Remove {STAFF_ROLE_LABELS[revoking.role] || revoking.role} from {revoking.email}?
                          </p>
                          <p className="mt-1 text-[13px] text-[#7A1F17]">
                            Their other roles stay, but they will be signed out everywhere.
                          </p>
                          <div className="mt-3">
                            <Field label="Reason" required>
                              <textarea
                                className={textareaClass}
                                rows={2}
                                value={revokeReason}
                                onChange={(event) => setRevokeReason(event.target.value)}
                                placeholder="e.g. Left the credit team"
                                required
                              />
                            </Field>
                          </div>
                          <div className="mt-3 flex flex-wrap gap-2">
                            <PrimaryButton
                              className="bg-[#B42318]"
                              disabled={!revokeReason.trim() || Boolean(busy)}
                              onClick={confirmRevoke}
                            >
                              {busy === 'revoke' ? 'Removing…' : 'Remove role'}
                            </PrimaryButton>
                            <SecondaryButton onClick={() => setRevoking(null)} disabled={Boolean(busy)}>
                              Cancel
                            </SecondaryButton>
                          </div>
                        </div>
                      ) : null}
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>

          {activity.length ? (
            <Card>
              <h2 className="text-[16px] font-semibold">Recent activity</h2>
              <ul className="mt-3 space-y-2 text-[13px] text-[#3D4A44]">
                {activity.map((item, index) => (
                  <li key={`${item.createdAt}-${index}`} className="flex flex-wrap justify-between gap-2">
                    <span className="font-medium">{String(item.eventType || '').replace(/_/g, ' ').toLowerCase()}</span>
                    <span className="text-[#68736C]">{formatDateTime(item.createdAt)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  )
}
