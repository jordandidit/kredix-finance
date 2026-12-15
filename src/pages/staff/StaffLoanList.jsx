import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { LayoutGrid, Table2 } from 'lucide-react'
import { messageFromError } from '../../api/errors'
import { pageContent, pageMeta } from '../../api/query'
import { LOAN_STATUSES } from '../../constants/lending'
import { useAuth } from '../../auth/AuthContext'
import { getAdminLoan, getCommitteeReferral, listAdminLoans } from '../../services/adminLendingService'
import { APPLICATION_SORTS, applicationSort, applicationStatusSummary, receivedAtOf, sortLoans } from '../../utils/applicationList'
import { borrowerDisplayName } from '../../utils/borrower'
import {
  customerTitle,
  loanReference,
  loanStatusLabel,
  productLabel,
  productTypeOf,
  requestedAmountOf,
} from '../../utils/displayLabels'
import { hydrateBorrowerNames } from '../../utils/hydrateBorrowerNames'
import { formatDate, formatMoney } from '../../utils/money'
import { QUEUES, ageInDays, formatAge, isQueueId, loadStaffQueues, queuesForUser } from '../../utils/staffQueues'
import { searchQueryFrom } from '../../utils/staffSearch'
import {
  buildLoanListReport,
  downloadReportExcel,
  downloadReportPdf,
} from '../../utils/reportExport'
import {
  Alert,
  EmptyState,
  LoadingScreen,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  StatusBadge,
} from '../../components/portal/ui'
import ApplicationQueueCard from '../../components/staff/ApplicationQueueCard'
import ReportExportButton from '../../components/staff/ReportExportButton'

/** What the borrower still owes; same fields the loan detail pages read. */
function remainingBalanceOf(loan) {
  return loan?.outstandingBalance ?? loan?.outstandingTotal ?? null
}

const filterInputClass =
  'h-9 w-full rounded-[10px] border border-[#DDE4DF] bg-white px-2.5 text-[13px] text-[#111814] placeholder:text-[#9AA59E] focus:border-[#0F6B4F] focus:outline-none focus:shadow-[0_0_0_2px_rgba(15,107,79,0.08)]'

export default function StaffLoanList({
  title,
  description,
  eyebrow = 'Operations',
  defaultFilters = {},
  layout = 'table',
  hideStatuses = [],
  statusFilter = null,
  showRemainingBalance = false,
  loanHref = (loan) => `/staff/applications/${loan.id}`,
  /** Applications list: received date, age, sorting and the "My queue" filter. */
  applicationColumns = false,
  /** `[{ value, label }]`: replaces the status filter's options (no "All statuses"). */
  statusOptions = null,
  emptyBody = null,
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const userQueues = applicationColumns ? queuesForUser(user) : []
  const queueParam = searchParams.get('queue')
  const activeQueue = applicationColumns && isQueueId(queueParam) && userQueues.includes(queueParam) ? queueParam : null
  const [queueState, setQueueState] = useState({ loans: [], referrals: {}, incomplete: false })
  const [sortValue, setSortValue] = useState(() =>
    defaultFilters.order === 'asc' && defaultFilters.sortBy === 'createdAt' ? 'oldest' : 'newest',
  )
  // The loan book keeps its choice in the URL; other lists use one plain status.
  const controlledStatus = statusFilter ? statusFilter.selected.statuses.join(',') : null
  const defaultStatus = defaultFilters.status || ''
  const initialFilters = useMemo(
    () => ({
      status: controlledStatus || searchParams.get('status') || '',
      assessmentOutcome: '',
      overdueOnly: false,
      defaultedOnly: false,
      outstandingOnly: false,
      informationResponseReceived: searchParams.get('informationResponseReceived') === 'true',
      page: 0,
      limit: 20,
      ...defaultFilters,
      ...(controlledStatus
        ? { status: controlledStatus }
        : searchParams.get('status')
          ? { status: searchParams.get('status') }
          : {}),
    }),
    [defaultFilters, searchParams, controlledStatus],
  )
  const [filters, setFilters] = useState(initialFilters)
  const [rows, setRows] = useState([])
  const [meta, setMeta] = useState({ totalPages: 1, number: 0, totalElements: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState(() => searchQueryFrom(searchParams, location.state))
  const [view, setView] = useState(layout === 'queue' ? 'cards' : 'table')

  useEffect(() => {
    setQuery(searchQueryFrom(searchParams, location.state))
    const statusFromUrl = controlledStatus || searchParams.get('status') || defaultStatus
    setFilters((current) => ({
      ...current,
      status: statusFromUrl,
      informationResponseReceived: searchParams.get('informationResponseReceived') === 'true',
      page: 0,
    }))
    // Search text kept out of the URL arrives in router state (see utils/staffSearch).
  }, [searchParams, controlledStatus, defaultStatus, location.state])

  useEffect(() => {
    if (activeQueue) return undefined
    let cancelled = false
    async function load() {
      setLoading(true)
      setError('')
      try {
        const page = await listAdminLoans(filters)
        if (cancelled) return
        const content = pageContent(page)
        setMeta(pageMeta(page))
        setRows(content)
        const hydrated = await hydrateBorrowerNames(content)
        if (!cancelled) setRows(hydrated)
      } catch (err) {
        if (!cancelled) {
          setRows([])
          setError(messageFromError(err, 'Could not load loans.'))
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [filters, activeQueue])

  useEffect(() => {
    if (!activeQueue) return undefined
    let cancelled = false
    async function loadQueue() {
      setLoading(true)
      setError('')
      try {
        const result = await loadStaffQueues(user, { listLoans: listAdminLoans, getReferral: getCommitteeReferral, getLoan: getAdminLoan })
        if (cancelled) return
        const queue = result.queues.find((item) => item.id === activeQueue)
        const loans = queue?.loans || []
        setQueueState({ loans, referrals: result.referrals, incomplete: Boolean(queue?.incomplete) })
        setRows(loans)
        setMeta({ totalPages: 1, number: 0, totalElements: loans.length })
        const hydrated = await hydrateBorrowerNames(loans)
        if (!cancelled) setRows(hydrated)
      } catch (err) {
        if (!cancelled) {
          setRows([])
          setError(messageFromError(err, 'Could not load your queue.'))
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    loadQueue()
    return () => {
      cancelled = true
    }
  }, [activeQueue, user])

  const selectQueue = (value) =>
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      if (value) next.set('queue', value)
      else next.delete('queue')
      return next
    })

  const selectSort = (value) => {
    const sort = applicationSort(value)
    setSortValue(sort.value)
    setFilters((current) => ({ ...current, page: 0, sortBy: sort.sortBy, order: sort.order }))
  }

  const set = (key, value) => setFilters((current) => ({ ...current, page: 0, [key]: value }))

  const visibleRows = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const ordered = applicationColumns ? sortLoans(rows, sortValue) : rows
    if (!needle) return ordered
    return ordered.filter((loan) => {
      const blob = [
        loan.reference,
        loan.id,
        customerTitle(loan),
        productTypeOf(loan),
        loan.phoneNumber,
        loan.application?.personal?.primaryPhone,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return blob.includes(needle)
    })
  }, [rows, query, applicationColumns, sortValue])

  const clearFilters = () => {
    if (activeQueue) selectQueue('')
    if (statusFilter) {
      setQuery('')
      statusFilter.onChange('')
      return
    }
    setFilters({
      ...initialFilters,
      status: defaultStatus,
      assessmentOutcome: '',
      overdueOnly: false,
      defaultedOnly: false,
      outstandingOnly: false,
      informationResponseReceived: false,
      page: 0,
    })
  }

  return (
    <div>
      <PageHeader
        eyebrow={eyebrow}
        title={title}
        description={description}
        dense
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ReportExportButton
              disabled={loading || rows.length === 0}
              label={`Export current page (${visibleRows.length} records)`}
              onExportExcel={() => {
                try {
                  downloadReportExcel(buildLoanListReport(visibleRows, { title }), 'kredix-loan-list')
                } catch (err) {
                  setError(messageFromError(err, 'Could not export Excel list.'))
                }
              }}
              onExportPdf={() => {
                try {
                  downloadReportPdf(buildLoanListReport(visibleRows, { title }), {
                    title: `Kredix · ${title}`,
                    subtitle: `${visibleRows.length} row(s) on this view · ${new Date().toLocaleString()}`,
                    filenameBase: 'kredix-loan-list',
                  })
                } catch (err) {
                  setError(messageFromError(err, 'Could not export PDF list.'))
                }
              }}
            />
            <SecondaryButton type="button" onClick={clearFilters}>
              Reset filters
            </SecondaryButton>
          </div>
        }
      />

      {layout === 'queue' ? (
        <div className="mb-4 flex justify-end gap-2">
          <button
            type="button"
            className={`inline-flex size-9 items-center justify-center rounded-[10px] border ${
              view === 'cards' ? 'border-[#0F6B4F] bg-[#E8F3EE] text-[#0F6B4F]' : 'border-[#E4E9E6] text-[#68736C]'
            }`}
            aria-label="Card view"
            onClick={() => setView('cards')}
          >
            <LayoutGrid className="size-4" />
          </button>
          <button
            type="button"
            className={`inline-flex size-9 items-center justify-center rounded-[10px] border ${
              view === 'table' ? 'border-[#0F6B4F] bg-[#E8F3EE] text-[#0F6B4F]' : 'border-[#E4E9E6] text-[#68736C]'
            }`}
            aria-label="Table view"
            onClick={() => setView('table')}
          >
            <Table2 className="size-4" />
          </button>
        </div>
      ) : null}

      <div className="mb-3 rounded-[12px] border border-[#E4E9E6] bg-white px-3 py-2.5">
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4 xl:items-end">
          <label className="block min-w-0">
            <span className="mb-1 block text-[12px] font-medium text-[#5C6B64]">Search</span>
            <input
              className={filterInputClass}
              value={query}
              placeholder="Borrower name, reference, product…"
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          {statusFilter ? (
            <label className="block min-w-0">
              <span className="mb-1 block text-[12px] font-medium text-[#5C6B64]">Status</span>
              <select
                className={filterInputClass}
                value={statusFilter.selected.value}
                onChange={(event) => statusFilter.onChange(event.target.value)}
              >
                {statusFilter.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label className="block min-w-0">
              <span className="mb-1 block text-[12px] font-medium text-[#5C6B64]">Status</span>
              <select
                className={filterInputClass}
                value={filters.status || ''}
                onChange={(event) => set('status', event.target.value)}
              >
                {statusOptions ? (
                  statusOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))
                ) : (
                  <>
                    <option value="">All statuses</option>
                    {LOAN_STATUSES.filter((status) => !hideStatuses.includes(status)).map((status) => (
                      <option key={status} value={status}>
                        {loanStatusLabel(status, 'staff')}
                      </option>
                    ))}
                  </>
                )}
              </select>
            </label>
          )}
          {statusFilter || statusOptions ? null : (
            <label className="block min-w-0">
              <span className="mb-1 block text-[12px] font-medium text-[#5C6B64]">File check</span>
              <select
                className={filterInputClass}
                value={filters.assessmentOutcome || ''}
                onChange={(event) => set('assessmentOutcome', event.target.value)}
              >
                <option value="">Any</option>
                <option value="MORE_INFORMATION_REQUIRED">Still missing information</option>
                <option value="REVIEW_REQUIRED">Needs a closer look</option>
                <option value="READY_FOR_REVIEW">Ready for you to review</option>
              </select>
            </label>
          )}
          {statusFilter || statusOptions ? null : (
            <label className="block min-w-0">
              <span className="mb-1 block text-[12px] font-medium text-[#5C6B64]">Waiting on applicant</span>
              <select
                className={filterInputClass}
                value={filters.informationResponseReceived ? 'replies' : ''}
                onChange={(event) => set('informationResponseReceived', event.target.value === 'replies')}
              >
                <option value="">Any</option>
                <option value="replies">They replied — review their answer</option>
              </select>
            </label>
          )}
          {applicationColumns && userQueues.length ? (
            <label className="block min-w-0">
              <span className="mb-1 block text-[12px] font-medium text-[#5C6B64]">Show</span>
              <select
                className={filterInputClass}
                value={activeQueue || ''}
                onChange={(event) => selectQueue(event.target.value)}
              >
                <option value="">All applications</option>
                {userQueues.map((id) => (
                  <option key={id} value={id}>
                    My queue: {QUEUES[id].label}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {applicationColumns ? (
            <label className="block min-w-0">
              <span className="mb-1 block text-[12px] font-medium text-[#5C6B64]">Sort</span>
              <select
                className={filterInputClass}
                value={sortValue}
                onChange={(event) => selectSort(event.target.value)}
              >
                {APPLICATION_SORTS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
        {activeQueue ? (
          <p className="mt-2 text-[12.5px] text-[#68736C]">
            {QUEUES[activeQueue].description} Status and file-check filters don't apply to a queue.{' '}
            <button type="button" className="font-semibold text-[#0F6B4F]" onClick={() => selectQueue('')}>
              Show all applications
            </button>
          </p>
        ) : null}
      </div>

      {activeQueue && queueState.incomplete ? (
        <div className="mb-4">
          <Alert tone="warning">
            Queue may be incomplete: only the oldest files were checked. Use the full list to see everything.
          </Alert>
        </div>
      ) : null}

      {error ? (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      ) : null}

      {loading ? (
        <LoadingScreen label={activeQueue ? 'Loading your queue' : 'Loading list'} />
      ) : visibleRows.length === 0 ? (
        <EmptyState
          title="Nothing here yet"
          body={
            query.trim()
              ? 'No one on this page matches that borrower name or reference. Try a different search.'
              : activeQueue
                ? 'Nothing is waiting for you in this queue.'
              : emptyBody && (!filters.status || filters.status === defaultStatus)
                ? emptyBody
              : statusFilter
                ? 'No loans match this status. Choose another status or reset filters.'
              : defaultStatus && filters.status === defaultStatus
                ? 'No loans have this status right now.'
              : filters.status
                ? 'Nothing in this status. Choose All statuses or reset filters.'
                : 'There are no loans in this list right now.'
          }
          action={
            <PrimaryButton type="button" onClick={clearFilters}>
              {defaultStatus ? 'Reset filters' : 'Show all'}
            </PrimaryButton>
          }
        />
      ) : view === 'cards' ? (
        <div>
          <div className="mb-3 flex items-center justify-between text-[12.5px] text-[#68736C]">
            <span>
              <span className="font-semibold text-[#111814]">{visibleRows.length}</span>
              {query.trim() ? ' matching' : ''} on this page · {meta.totalElements ?? rows.length} total
            </span>
            <span>
              Page {meta.number + 1} of {Math.max(1, meta.totalPages)}
            </span>
          </div>
          <div className="space-y-3">
            {visibleRows.map((loan) => (
              <ApplicationQueueCard key={loan.id} loan={loan} to={loanHref(loan)} />
            ))}
          </div>
          <div className="mt-4 flex items-center justify-end gap-3 text-[13px]">
            <button
              type="button"
              className="rounded-[8px] px-3 py-1.5 font-medium text-[#3D4A44] hover:bg-[#F3F6F4] disabled:opacity-40"
              disabled={filters.page <= 0}
              onClick={() => setFilters((current) => ({ ...current, page: current.page - 1 }))}
            >
              Previous
            </button>
            <button
              type="button"
              className="rounded-[8px] px-3 py-1.5 font-medium text-[#3D4A44] hover:bg-[#F3F6F4] disabled:opacity-40"
              disabled={filters.page + 1 >= meta.totalPages}
              onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))}
            >
              Next
            </button>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-[14px] border border-[#DCE5E0] bg-white shadow-[0_1px_0_rgba(17,24,20,0.03)]">
          <div className="flex items-center justify-between border-b border-[#E4E9E6] px-4 py-2.5 text-[12.5px] text-[#68736C]">
            <span>
              <span className="font-semibold text-[#111814]">{meta.totalElements ?? rows.length}</span> records
            </span>
            <span>
              Page {meta.number + 1} of {Math.max(1, meta.totalPages)}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-[13px]">
              <thead className="bg-[#F7F9F8] text-[11.5px] uppercase tracking-[0.06em] text-[#68736C]">
                <tr>
                  {applicationColumns ? <th className="px-4 py-3 font-semibold">Received</th> : null}
                  {applicationColumns ? <th className="px-4 py-3 font-semibold">Age</th> : null}
                  <th className="px-4 py-3 font-semibold">Reference</th>
                  <th className="px-4 py-3 font-semibold">Borrower</th>
                  <th className="px-4 py-3 font-semibold">Product</th>
                  <th className="px-4 py-3 font-semibold">Requested</th>
                  {showRemainingBalance ? (
                    <th className="px-4 py-3 font-semibold">Remaining balance</th>
                  ) : null}
                  <th className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((loan) => {
                  const href = loanHref(loan)
                  const statusSummary = applicationStatusSummary(loan, {
                    referral: activeQueue ? queueState.referrals[loan.id] : undefined,
                  })
                  const received = receivedAtOf(loan)
                  return (
                    <tr
                      key={loan.id}
                      role="link"
                      tabIndex={0}
                      className="cursor-pointer border-t border-[#EEF2F0] transition-colors hover:bg-[#F7FBF8] focus-visible:bg-[#F7FBF8] focus-visible:outline-none"
                      onClick={() => navigate(href)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault()
                          navigate(href)
                        }
                      }}
                    >
                      {applicationColumns ? (
                        <td className="whitespace-nowrap px-4 py-3 text-[#3D4A44]">{formatDate(received)}</td>
                      ) : null}
                      {applicationColumns ? (
                        <td className="whitespace-nowrap px-4 py-3 tabular-nums text-[#3D4A44]">
                          {formatAge(ageInDays(received))}
                        </td>
                      ) : null}
                      <td className="px-4 py-3 font-semibold text-[#073D2D]">
                        <Link to={href} className="hover:underline" onClick={(event) => event.stopPropagation()}>
                          {loanReference(loan)}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={
                            borrowerDisplayName(loan) ? 'font-medium text-[#111814]' : 'text-[#9AA59E]'
                          }
                        >
                          {customerTitle(loan)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[#3D4A44]">{productLabel(productTypeOf(loan))}</td>
                      <td className="px-4 py-3 font-medium tabular-nums">
                        {formatMoney(requestedAmountOf(loan), loan.currency || 'RWF')}
                      </td>
                      {showRemainingBalance ? (
                        <td className="px-4 py-3 font-medium tabular-nums">
                          {formatMoney(remainingBalanceOf(loan), loan.currency || 'RWF')}
                        </td>
                      ) : null}
                      <td className="px-4 py-3">
                        <StatusBadge value={loan.status} />
                        {statusSummary.detail ? (
                          <p className="mt-1 text-[12px] text-[#68736C]">{statusSummary.detail}</p>
                        ) : null}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-end gap-3 border-t border-[#E4E9E6] px-4 py-2.5 text-[13px]">
            <button
              type="button"
              className="rounded-[8px] px-3 py-1.5 font-medium text-[#3D4A44] hover:bg-[#F3F6F4] disabled:opacity-40"
              disabled={filters.page <= 0}
              onClick={() => setFilters((current) => ({ ...current, page: current.page - 1 }))}
            >
              Previous
            </button>
            <button
              type="button"
              className="rounded-[8px] px-3 py-1.5 font-medium text-[#3D4A44] hover:bg-[#F3F6F4] disabled:opacity-40"
              disabled={filters.page + 1 >= meta.totalPages}
              onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
