import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { humanizeIdentifier, messageFromError } from '../../api/errors'
import { useAuth } from '../../auth/AuthContext'
import { canViewRoles } from '../../auth/roles'
import { listRoles } from '../../services/accessService'
import { STAFF_ROLE_LABELS } from '../../services/staffAccountsService'
import { Alert, Card, EmptyState, LoadingScreen, PageHeader, SecondaryButton } from '../../components/portal/ui'

/** View only. The server lets an editor combine approve and disburse in one role, so editing needs a decision first. */
export default function StaffRoles() {
  const { user } = useAuth()
  const allowed = canViewRoles(user)
  const [roles, setRoles] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!allowed) return undefined
    let cancelled = false
    setLoading(true)
    setError('')
    listRoles()
      .then((result) => {
        if (!cancelled) setRoles(Array.isArray(result) ? result : [])
      })
      .catch((err) => {
        if (!cancelled) setError(messageFromError(err, 'Could not load roles.'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [allowed, attempt])

  if (!allowed) return <Navigate to="/staff/dashboard" replace />

  return (
    <div>
      <PageHeader eyebrow="Administration" title="Roles" description="What each role is allowed to do. View only." />
      {loading ? (
        <LoadingScreen label="Loading roles" />
      ) : error ? (
        <div className="space-y-3">
          <Alert>{error}</Alert>
          <SecondaryButton onClick={() => setAttempt((value) => value + 1)}>Try again</SecondaryButton>
        </div>
      ) : !roles.length ? (
        <EmptyState title="No roles found" body="Roles will appear here." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {roles.map((role) => {
            const names = (role.permissions || []).map((item) => item.name).sort()
            return (
              <Card key={role.id}>
                <h2 className="text-[16px] font-semibold">
                  {STAFF_ROLE_LABELS[role.name] || humanizeIdentifier(String(role.name || '').toLowerCase())}
                </h2>
                <p className="mt-1 text-[13px] text-[#68736C]">
                  {names.length} permission{names.length === 1 ? '' : 's'}
                </p>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {names.map((name) => (
                    <li key={name} className="rounded-full border border-[#DDE4DF] px-3 py-1 text-[12.5px]">
                      {humanizeIdentifier(name.toLowerCase())}
                    </li>
                  ))}
                </ul>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
