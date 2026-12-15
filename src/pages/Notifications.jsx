import { Link } from 'react-router-dom'
import { notificationLink, requestResolved } from '../utils/borrowerMessages'
import { listMyLoans } from '../services/lendingService'
import { isBorrowerUser } from '../auth/roles'
import { useEffect, useState } from 'react'
import { messageFromError } from '../api/errors'
import { pageContent, pageMeta } from '../api/query'
import { useAuth } from '../auth/AuthContext'
import { NOTIFICATIONS_CHANGED, listMyNotifications, markNotificationRead } from '../services/notificationService'
import { formatDateTime } from '../utils/money'
import { Alert, Card, EmptyState, LoadingScreen, PageHeader, SecondaryButton } from '../components/portal/ui'

export default function Notifications() {
  const { user } = useAuth()
  const userId = user?.id || user?.userId
  const [loans, setLoans] = useState([])
  const [items, setItems] = useState([])
  const [meta, setMeta] = useState({ totalPages: 1 })
  const [page, setPage] = useState(0)
  const [attempt, setAttempt] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [readError, setReadError] = useState('')
  const [busyId, setBusyId] = useState(null)

  useEffect(() => {
    if (!userId) return undefined
    let cancelled = false
    setLoading(true)
    setLoadError('')
    Promise.all([
      listMyNotifications(userId, { page }),
      isBorrowerUser(user) ? listMyLoans({ page: 0, limit: 100 }).catch(() => null) : null,
    ])
      .then(([result, loanPage]) => {
        if (cancelled) return
        setLoans(loanPage ? pageContent(loanPage) : [])
        setItems(pageContent(result))
        setMeta(pageMeta(result))
      })
      .catch((err) => {
        if (cancelled) return
        setItems([])
        // The gateway answers 503 with a bare "Service Unavailable" when the
        // notification service is down; say what that means for the borrower.
        setLoadError(
          err?.status === 503
            ? 'Messages are temporarily unavailable. Your loans are not affected — please try again shortly.'
            : messageFromError(err, 'Could not load your messages.'),
        )
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [userId, page, attempt])

  const markRead = async (id) => {
    setBusyId(id)
    setReadError('')
    try {
      await markNotificationRead(id)
      setItems((current) => current.map((item) => (item.id === id ? { ...item, viewed: true } : item)))
      window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED))
    } catch (err) {
      setReadError(messageFromError(err, 'Could not mark this message as read.'))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div>
      <PageHeader eyebrow="Account" title="Messages" description="Updates about your applications and loans." />
      {loadError ? (
        <div className="mb-4 space-y-3">
          <Alert>{loadError}</Alert>
          <SecondaryButton type="button" onClick={() => setAttempt((value) => value + 1)}>
            Try again
          </SecondaryButton>
        </div>
      ) : null}
      {readError ? (
        <div className="mb-4">
          <Alert>{readError}</Alert>
        </div>
      ) : null}

      {loading || !userId ? (
        <LoadingScreen label="Loading messages" />
      ) : loadError ? null : items.length === 0 ? (
        <EmptyState title="No messages yet" body="Updates about your loans will appear here." />
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const resolved = isBorrowerUser(user) && requestResolved(item, items, loans)
            const link = isBorrowerUser(user) && notificationLink(item, loans)
            return (
            <Card key={item.id} className={resolved ? "bg-gray-50 grayscale" : item.viewed ? '' : 'border-[#0F6B4F]'}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h2 className="text-[15px] font-semibold text-[#073D2D]">
                    {item.title || 'Message'} {resolved && '· Resolved'}
                    {resolved || item.viewed ? null : (
                      <span className="ml-2 rounded-full bg-[#E8F3EE] px-2 py-0.5 text-[11px] text-[#0F6B4F]">New</span>
                    )}
                  </h2>
                  <p className="mt-1 whitespace-pre-line break-words text-[14px] text-[#3D4A44]">{item.content}</p>
                  {link && <Link className="underline" to={link}>
                    {!resolved && link.endsWith('/documents') ? 'See what Kredix needs' : 'View loan details'}
                  </Link>}
                  <p className="mt-2 text-[12.5px] text-[#68736C]">{formatDateTime(item.createdAt)}</p>
                </div>
                {resolved || item.viewed ? null : (
                  <SecondaryButton type="button" disabled={busyId != null} onClick={() => markRead(item.id)}>
                    {busyId === item.id ? 'Saving…' : 'Mark as read'}
                  </SecondaryButton>
                )}
              </div>
            </Card>
          )})}
          {meta.totalPages > 1 ? (
            <div className="flex items-center justify-end gap-3 text-[13px]">
              <span className="text-[#68736C]">
                Page {page + 1} of {meta.totalPages}
              </span>
              <SecondaryButton type="button" disabled={page <= 0} onClick={() => setPage(page - 1)}>
                Previous
              </SecondaryButton>
              <SecondaryButton type="button" disabled={page + 1 >= meta.totalPages} onClick={() => setPage(page + 1)}>
                Next
              </SecondaryButton>
            </div>
          ) : null}
        </div>
      )}
    </div>
  )
}
