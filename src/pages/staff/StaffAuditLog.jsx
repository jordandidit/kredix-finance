import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { humanizeIdentifier, messageFromError } from '../../api/errors'
import { pageContent, pageMeta } from '../../api/query'
import { useAuth } from '../../auth/AuthContext'
import { canViewAuditLog } from '../../auth/roles'
import { listAuditLogs } from '../../services/accessService'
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
} from '../../components/portal/ui'

const EMPTY = { action: '', details: '', from: '', to: '' }

function actorOf(row) {
  return (
    row.actorDisplayName ||
    [row.actorFirstName || row.doneByFirstName, row.actorLastName || row.doneByLastName].filter(Boolean).join(' ') ||
    row.actorPhoneNumber ||
    row.doneByPhoneNumber ||
    row.actorType ||
    'Unknown'
  )
}

export default function StaffAuditLog() {
  const { user } = useAuth()
  const allowed = canViewAuditLog(user)
  const [form, setForm] = useState(EMPTY)
  const [query, setQuery] = useState({ ...EMPTY, page: 0 })
  const [rows, setRows] = useState([])
  const [meta, setMeta] = useState({ totalPages: 1, totalElements: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!allowed) return undefined
    let cancelled = false
    setLoading(true)
    setError('')
    listAuditLogs(query)
      .then((result) => {
        if (cancelled) return
        setRows(pageContent(result))
        setMeta(pageMeta(result))
      })
      .catch((err) => {
        if (cancelled) return
        setRows([])
        setError(messageFromError(err, 'Could not load the audit log.'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [allowed, query])

  if (!allowed) return <Navigate to="/staff/dashboard" replace />

  const setField = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))
  const badDates = Boolean(form.from && form.to && form.from > form.to)

  return (
    <div>
      <PageHeader
        eyebrow="Administration"
        title="Audit log"
        description="Who did what, and when. Entries cannot be changed or deleted."
      />
      <form
        className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
        onSubmit={(event) => {
          event.preventDefault()
          if (!badDates) setQuery({ ...form, page: 0 })
        }}
      >
        <Field label="Action">
          <input className={inputClass} value={form.action} onChange={setField('action')} placeholder="e.g. LOAN_APPROVED" />
        </Field>
        <Field label="Details contain">
          <input className={inputClass} value={form.details} onChange={setField('details')} />
        </Field>
        <Field label="From">
          <input className={inputClass} type="date" value={form.from} onChange={setField('from')} />
        </Field>
        <Field label="To">
          <input className={inputClass} type="date" value={form.to} onChange={setField('to')} />
        </Field>
        <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4">
          <PrimaryButton type="submit" disabled={loading || badDates}>
            Search
          </PrimaryButton>
          <SecondaryButton
            disabled={loading}
            onClick={() => {
              setForm(EMPTY)
              setQuery({ ...EMPTY, page: 0 })
            }}
          >
            Clear
          </SecondaryButton>
        </div>
      </form>
      {badDates ? <Alert tone="warning">The From date must be before the To date.</Alert> : null}
      {error ? (
        <div className="mb-4 space-y-3">
          <Alert>{error}</Alert>
          <SecondaryButton onClick={() => setQuery((current) => ({ ...current }))}>Try again</SecondaryButton>
        </div>
      ) : null}
      {loading ? (
        <LoadingScreen label="Loading audit log" />
      ) : error ? null : !rows.length ? (
        <EmptyState title="No entries found" body="Try a different search." />
      ) : (
        <div className="space-y-3">
          <p className="text-[13px] text-[#68736C]">{meta.totalElements} entries</p>
          {rows.map((row) => {
            const extra = row.detailsJson && Object.keys(row.detailsJson).length ? row.detailsJson : null
            return (
              <Card key={row.id}>
                <div className="flex flex-wrap justify-between gap-2">
                  <p className="text-[14.5px] font-semibold text-[#073D2D]">{humanizeIdentifier(row.action) || row.action}</p>
                  <p className="text-[12.5px] text-[#68736C]">{formatDateTime(row.createdAt)}</p>
                </div>
                <p className="mt-1 text-[13.5px] text-[#3D4A44]">
                  By {actorOf(row)}
                  {row.actorRoles?.length ? ` (${row.actorRoles.join(', ')})` : ''}
                </p>
                {row.entity ? (
                  <p className="mt-1 break-all text-[12.5px] text-[#68736C]">
                    {humanizeIdentifier(row.entity) || row.entity} {row.entityId}
                  </p>
                ) : null}
                {row.details || extra ? (
                  <details className="mt-2 text-[13px]">
                    <summary className="cursor-pointer font-semibold text-[#0F6B4F]">Details</summary>
                    {row.details ? <p className="mt-1 whitespace-pre-wrap break-words">{row.details}</p> : null}
                    {extra ? (
                      <pre className="mt-1 whitespace-pre-wrap break-words text-[12px]">{JSON.stringify(extra, null, 2)}</pre>
                    ) : null}
                  </details>
                ) : null}
              </Card>
            )
          })}
          {meta.totalPages > 1 ? (
            <div className="flex items-center justify-end gap-3 text-[13px]">
              <span className="text-[#68736C]">
                Page {query.page + 1} of {meta.totalPages}
              </span>
              <SecondaryButton disabled={query.page <= 0} onClick={() => setQuery({ ...query, page: query.page - 1 })}>
                Previous
              </SecondaryButton>
              <SecondaryButton
                disabled={query.page + 1 >= meta.totalPages}
                onClick={() => setQuery({ ...query, page: query.page + 1 })}
              >
                Next
              </SecondaryButton>
            </div>
          ) : null}
        </div>
      )}
    </div>
  )
}
