import { useEffect, useMemo, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { messageFromError } from '../../api/errors'
import { pageContent, pageMeta } from '../../api/query'
import { useAuth } from '../../auth/AuthContext'
import { canAppraiseSecurity } from '../../auth/roles'
import { listAdminLoans } from '../../services/adminLendingService'
import { getRatiosAppraisal } from '../../services/ratiosService'
import { borrowerFullName } from '../../utils/borrower'
import { hydrateBorrowerNames } from '../../utils/hydrateBorrowerNames'
import { splitScoringQueue } from '../../utils/scoringQueue'
import { searchQueryFrom } from '../../utils/staffSearch'
import { Alert, EmptyState, LoadingScreen, PageHeader, inputClass } from '../../components/portal/ui'
import ApplicationQueueCard from '../../components/staff/ApplicationQueueCard'
import ScoringAccessNotice from '../../components/staff/ScoringAccessNotice'
import { isRatiosPilotProduct } from '../../components/staff/review/ratiosForm'

/** Most score lookups per page; the rest show "Score status not checked". */
const SCORE_LOOKUP_CAP = 30
const SCORE_LOOKUP_CONCURRENCY = 4

async function loadScoreViews(loans, isCancelled) {
  const views = {}
  const queue = loans.slice(0, SCORE_LOOKUP_CAP)
  let next = 0
  const worker = async () => {
    while (next < queue.length && !isCancelled()) {
      const loan = queue[next]
      next += 1
      try {
        views[loan.id] = (await getRatiosAppraisal(loan.id)) || null
      } catch (err) {
        // 404: nothing saved yet. Anything else stays "not checked".
        if (Number(err?.status) === 404) views[loan.id] = null
      }
    }
  }
  await Promise.all(Array.from({ length: SCORE_LOOKUP_CONCURRENCY }, worker))
  return views
}

function ScoringGroup({ title, rows, emptyText }) {
  return (
    <section className="space-y-3">
      <h2 className="text-[15px] font-semibold tracking-[-0.02em]">
        {title} <span className="font-normal text-[#68736C]">({rows.length})</span>
      </h2>
      {rows.length === 0 ? (
        <p className="text-[13.5px] text-[#68736C]">{emptyText}</p>
      ) : (
        rows.map(({ loan, reason, group }) => (
          <ApplicationQueueCard
            key={loan.id}
            loan={loan}
            to={`/staff/credit-scoring/${loan.id}`}
            extra={
              <span
                className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${
                  group === 'scored' ? 'bg-[#E9F8EF] text-[#0F6B4F]' : 'bg-[#FFF4D6] text-[#7A5B00]'
                }`}
              >
                {reason}
              </span>
            }
          />
        ))
      )}
    </section>
  )
}

export default function StaffCreditScoring() {
  const { user } = useAuth()
  const allowed = canAppraiseSecurity(user)
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const [rows, setRows] = useState([])
  const [views, setViews] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState(() => searchQueryFrom(searchParams, location.state))
  const [page, setPage] = useState(0)
  const [meta, setMeta] = useState({ totalPages: 1, number: 0, totalElements: 0 })

  useEffect(() => {
    setQuery(searchQueryFrom(searchParams, location.state))
  }, [searchParams, location.state])

  useEffect(() => {
    // Every ratios call needs APPRAISE_LOAN_SECURITY: load nothing without it.
    if (!allowed) return undefined
    let cancelled = false
    async function load() {
      setLoading(true)
      setError('')
      setViews({})
      try {
        const result = await listAdminLoans({
          status: 'PENDING',
          sortBy: 'updatedAt',
          order: 'desc',
          page,
          limit: 50,
        })
        if (cancelled) return
        const content = pageContent(result)
        setMeta(pageMeta(result))
        setRows(content)
        const pilot = content.filter((loan) => isRatiosPilotProduct(loan.productType))
        const [hydrated, scoreViews] = await Promise.all([
          hydrateBorrowerNames(content),
          loadScoreViews(pilot, () => cancelled),
        ])
        if (!cancelled) {
          setRows(hydrated)
          setViews(scoreViews)
        }
      } catch (err) {
        if (!cancelled) {
          setRows([])
          setError(messageFromError(err, 'Could not load applications to score.'))
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [page, allowed])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const list = rows.filter((loan) => isRatiosPilotProduct(loan.productType))
    if (!needle) return list
    return list.filter((loan) => {
      const blob = [
        loan.reference,
        loan.id,
        borrowerFullName(loan),
        loan.productType,
        loan.firstName,
        loan.lastName,
        loan.phoneNumber,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return blob.includes(needle)
    })
  }, [rows, query])

  const { needs, scored } = useMemo(() => splitScoringQueue(filtered, views), [filtered, views])

  if (!allowed) return <ScoringAccessNotice />

  return (
    <div>
      <PageHeader
        eyebrow="Credit"
        title="Credit scoring"
        description="Open an application to enter appraisal facts and run the 5 Cs score. The score is advice for you — it does not approve or decline the loan."
      />

      <div className="mb-4">
        <label className="block max-w-md">
          <span className="mb-1 block text-[12px] font-medium text-[#5C6B64]">Find a person</span>
          <input
            className={inputClass}
            value={query}
            placeholder="Borrower name, phone, or application reference"
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      </div>

      {error ? (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      ) : null}

      {loading ? (
        <LoadingScreen label="Loading applications to score" />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Nothing to score right now"
          body="Scoring is available for applications still under review on Asset Finance, Finance Lease, Factoring, Mortgage finance, Money Lending and Pawnshop."
        />
      ) : (
        <div className="space-y-6">
          {query.trim() ? (
            <p className="text-[13px] text-[#68736C]">
              {filtered.length} application{filtered.length === 1 ? '' : 's'} matching your search.
            </p>
          ) : null}
          <ScoringGroup title="Needs scoring" rows={needs} emptyText="Every file on this page has a current score." />
          <ScoringGroup title="Scored" rows={scored} emptyText="No file on this page has a current score yet." />
          {meta.totalPages > 1 ? (
            <div className="flex items-center justify-end gap-3 pt-2 text-[13px]">
              <button
                type="button"
                className="font-semibold text-[#0F6B4F] disabled:text-[#9AA59E]"
                disabled={page <= 0}
                onClick={() => setPage((current) => Math.max(0, current - 1))}
              >
                Previous
              </button>
              <span>
                Page {meta.number + 1} of {Math.max(1, meta.totalPages)}
              </span>
              <button
                type="button"
                className="font-semibold text-[#0F6B4F] disabled:text-[#9AA59E]"
                disabled={page + 1 >= meta.totalPages}
                onClick={() => setPage((current) => current + 1)}
              >
                Next
              </button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  )
}
