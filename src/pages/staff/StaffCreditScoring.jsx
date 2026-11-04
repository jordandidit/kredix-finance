import { useEffect, useMemo, useState } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import { messageFromError } from '../../api/errors'
import { pageContent, pageMeta } from '../../api/query'
import { useAuth } from '../../auth/AuthContext'
import { canAppraiseSecurity } from '../../auth/roles'
import { listAdminLoans } from '../../services/adminLendingService'
import { borrowerFullName } from '../../utils/borrower'
import { hydrateBorrowerNames } from '../../utils/hydrateBorrowerNames'
import { Alert, EmptyState, LoadingScreen, PageHeader, inputClass } from '../../components/portal/ui'
import ApplicationQueueCard from '../../components/staff/ApplicationQueueCard'
import { isRatiosPilotProduct } from '../../components/staff/review/ratiosForm'

export default function StaffCreditScoring() {
  const { user } = useAuth()
  const [searchParams] = useSearchParams()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState(searchParams.get('q') || '')
  const [page, setPage] = useState(0)
  const [meta, setMeta] = useState({ totalPages: 1, number: 0, totalElements: 0 })

  useEffect(() => {
    setQuery(searchParams.get('q') || '')
  }, [searchParams])

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError('')
      try {
        const result = await listAdminLoans({
          status: 'PENDING',
          sortBy: 'updatedAt',
          order: 'desc',
          page,
          limit: 50,
        })
        if (!cancelled) {
          const content = pageContent(result)
          setMeta(pageMeta(result))
          setRows(content)
          const hydrated = await hydrateBorrowerNames(content)
          if (!cancelled) setRows(hydrated)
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
  }, [page])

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

  if (!canAppraiseSecurity(user)) return <Navigate to="/staff/dashboard" replace />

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
        <div className="space-y-3">
          <p className="text-[13px] text-[#68736C]">
            {filtered.length} application{filtered.length === 1 ? '' : 's'} ready for a score
            {query.trim() ? ' matching your search' : ''}.
          </p>
          {filtered.map((loan) => (
            <ApplicationQueueCard key={loan.id} loan={loan} to={`/staff/credit-scoring/${loan.id}`} />
          ))}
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
