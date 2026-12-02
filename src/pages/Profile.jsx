import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { messageFromError } from '../api/errors'
import { useAuth } from '../auth/AuthContext'
import { homePathFor, isBorrowerUser, roleNamesOf } from '../auth/roles'
import {
  RWANDA_PROVINCES,
  districtsOf,
  provinceLabel,
  sectorsOf,
} from '../data/rwandaAdmin'
import { updateCurrentUserProfile } from '../services/authService'
import ChangePasswordCard from '../components/portal/ChangePasswordCard'
import {
  Alert,
  Card,
  DefinitionList,
  Field,
  LoadingScreen,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  inputClass,
  textareaClass,
} from '../components/portal/ui'

/** Hide null/empty/invite-placeholder values from profile display for all roles. */
function profileValue(value) {
  if (value == null) return null
  const text = String(value).trim()
  if (!text || text === '—' || text === '-') return null
  if (text.startsWith('INVITE_')) return null
  return text
}

function formFromUser(user) {
  return {
    firstname: profileValue(user?.firstname) || '',
    lastname: profileValue(user?.lastname) || '',
    email: profileValue(user?.email) || '',
    phoneNumber: profileValue(user?.phoneNumber) || '',
    tinNumber: profileValue(user?.tinNumber) || '',
    gender: profileValue(user?.gender) || '',
    province: profileValue(user?.province) || '',
    district: profileValue(user?.district) || '',
    sector: profileValue(user?.sector) || '',
    locationDescription: profileValue(user?.locationDescription) || '',
  }
}

function profileRows(entries) {
  return entries
    .map(([label, value, wide]) => {
      const display = profileValue(value)
      if (display == null) return null
      return { label, value: display, wide: Boolean(wide) }
    })
    .filter(Boolean)
}

export default function Profile() {
  const { user, loading: authLoading, refreshUser, applyLocalProfile } = useAuth()
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState(() => formFromUser(user))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => {
    if (!editing) setForm(formFromUser(user))
  }, [user, editing])

  const roles = useMemo(() => roleNamesOf(user).join(', ') || '—', [user])
  const homePath = homePathFor(user)
  const showBorrowerLinks = isBorrowerUser(user)

  const set = (key) => (event) => {
    setForm((current) => ({ ...current, [key]: event.target.value }))
  }

  const onRefresh = async () => {
    setRefreshing(true)
    setError('')
    try {
      await refreshUser({ clearOn401: false, retryOn401: true })
    } catch (err) {
      setError(messageFromError(err, 'Could not refresh your profile.'))
    } finally {
      setRefreshing(false)
    }
  }

  const onCancel = () => {
    setForm(formFromUser(user))
    setEditing(false)
    setError('')
    setSuccess('')
  }

  const onSave = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      const userId = user?.id || user?.userId
      const updated = await updateCurrentUserProfile(userId, form)
      const nextProfile =
        updated && typeof updated === 'object' && (updated.firstname || updated.id || updated.email)
          ? updated
          : form
      if (applyLocalProfile) applyLocalProfile(nextProfile)
      try {
        await refreshUser({ clearOn401: false, retryOn401: false })
      } catch {
        /* local merge already applied */
      }
      setEditing(false)
      setSuccess('Profile updated.')
    } catch (err) {
      setError(
        messageFromError(
          err,
          'Could not save your profile changes. Please try again.',
        ),
      )
    } finally {
      setSaving(false)
    }
  }

  if (authLoading && !user) return <LoadingScreen label="Loading profile" />
  if (!user) {
    return (
      <EmptyProfile
        title="Sign in to view your profile"
        body="Your Kredix finance account details appear here after you sign in."
      />
    )
  }

  return (
    <div>
      <PageHeader
        eyebrow="Account"
        title="Profile"
        description="View your Kredix finance account details. You can update personal contact and location fields when editing is available."
        actions={
          <div className="flex flex-wrap gap-2">
            <SecondaryButton type="button" onClick={onRefresh} disabled={refreshing || saving}>
              {refreshing ? 'Refreshing…' : 'Refresh'}
            </SecondaryButton>
            {!editing ? (
              <PrimaryButton type="button" onClick={() => setEditing(true)}>
                Edit profile
              </PrimaryButton>
            ) : null}
          </div>
        }
      />

      {error ? (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      ) : null}
      {success ? (
        <div className="mb-4">
          <Alert tone="success">{success}</Alert>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <h2 className="text-[17px] font-semibold tracking-[-0.03em]">
            {editing ? 'Edit details' : 'Personal details'}
          </h2>
          {editing ? (
            <form className="mt-5 space-y-4" onSubmit={onSave}>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="First name">
                  <input className={inputClass} value={form.firstname} onChange={set('firstname')} required />
                </Field>
                <Field label="Last name">
                  <input className={inputClass} value={form.lastname} onChange={set('lastname')} required />
                </Field>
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
                <Field label="Phone number">
                  <input
                    className={inputClass}
                    value={form.phoneNumber}
                    onChange={set('phoneNumber')}
                    autoComplete="tel"
                    required
                  />
                </Field>
                <Field label="TIN number" hint="Optional">
                  <input className={inputClass} value={form.tinNumber} onChange={set('tinNumber')} />
                </Field>
                <Field label="Gender">
                  <select className={inputClass} value={form.gender || ''} onChange={set('gender')}>
                    <option value="">Prefer not to say</option>
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                  </select>
                </Field>
                <Field label="Province">
                  <select
                    className={inputClass}
                    value={form.province}
                    onChange={(event) => {
                      const province = event.target.value
                      setForm((current) => ({
                        ...current,
                        province,
                        district: '',
                        sector: '',
                      }))
                    }}
                  >
                    <option value="">Select province</option>
                    {RWANDA_PROVINCES.map((name) => (
                      <option key={name} value={name}>
                        {provinceLabel(name)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="District">
                  <select
                    className={inputClass}
                    value={form.district}
                    disabled={!form.province}
                    onChange={(event) => {
                      const district = event.target.value
                      setForm((current) => ({
                        ...current,
                        district,
                        sector: '',
                      }))
                    }}
                  >
                    <option value="">Select district</option>
                    {districtsOf(form.province).map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Sector">
                  <select
                    className={inputClass}
                    value={form.sector}
                    disabled={!form.district}
                    onChange={set('sector')}
                  >
                    <option value="">Select sector</option>
                    {sectorsOf(form.province, form.district).map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </Field>
                <div className="sm:col-span-2">
                  <Field label="Location description">
                    <textarea
                      className={textareaClass}
                      rows={3}
                      value={form.locationDescription}
                      onChange={set('locationDescription')}
                    />
                  </Field>
                </div>
              </div>
              <div className="flex flex-wrap gap-3 pt-2">
                <PrimaryButton type="submit" disabled={saving}>
                  {saving ? 'Saving…' : 'Save changes'}
                </PrimaryButton>
                <SecondaryButton type="button" onClick={onCancel} disabled={saving}>
                  Cancel
                </SecondaryButton>
              </div>
            </form>
          ) : (
            <div className="mt-5">
              <DefinitionList
                items={profileRows([
                  ['First name', user.firstname],
                  ['Last name', user.lastname],
                  ['Email', user.email],
                  ['Phone', user.phoneNumber],
                  ['TIN', user.tinNumber],
                  ['Gender', user.gender],
                  ['Province', provinceLabel(user.province) || user.province],
                  ['District', user.district],
                  ['Sector', user.sector],
                  ['Location', user.locationDescription, true],
                ])}
              />
            </div>
          )}
        </Card>

        <div className="space-y-5">
          <Card>
            <h2 className="text-[17px] font-semibold tracking-[-0.03em]">Account</h2>
            <div className="mt-5">
              <DefinitionList
                items={profileRows([
                  ['Username', user.username],
                  ['Account status', user.accountStatus],
                  ['Roles', roles],
                  [
                    'Identity',
                    user.kycVerified == null ? null : user.kycVerified ? 'Verified' : 'Not verified',
                  ],
                  ['User id', user.id || user.userId, true],
                ])}
              />
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              {showBorrowerLinks ? (
                <>
                  <Link to="/kyc" className="text-[14px] font-semibold text-[#0F6B4F]">
                    Identity verification
                  </Link>
                  <Link to="/loans" className="text-[14px] font-semibold text-[#0F6B4F]">
                    My loans
                  </Link>
                </>
              ) : (
                <Link to={homePath} className="text-[14px] font-semibold text-[#0F6B4F]">
                  Back to dashboard
                </Link>
              )}
            </div>
          </Card>
          <ChangePasswordCard />
        </div>
      </div>
    </div>
  )
}

function EmptyProfile({ title, body }) {
  return (
    <Card className="text-center">
      <h2 className="text-[18px] font-semibold tracking-[-0.03em]">{title}</h2>
      <p className="mt-2 text-[14.5px] text-[#68736C]">{body}</p>
      <div className="mt-5">
        <Link to="/login" className="text-[14px] font-semibold text-[#0F6B4F]">
          Sign in
        </Link>
      </div>
    </Card>
  )
}
