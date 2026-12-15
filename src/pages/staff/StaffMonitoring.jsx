import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { messageFromError } from '../../api/errors'
import { useAuth } from '../../auth/AuthContext'
import { canViewAllLoans, canViewLoanFinancials } from '../../auth/roles'
import {
  getAdminLoan,
  getCommitteeReferral,
  getPortfolioSummary,
  getUpcomingRepayments,
  listAdminLoans,
} from '../../services/adminLendingService'
import { pageContent, pageMeta } from '../../api/query'
import { listAdminPreApplications } from '../../services/preApplicationService'
import { hydrateBorrowerNames } from '../../utils/hydrateBorrowerNames'
import { borrowerLabel } from '../../utils/borrower'
import { formatDate, formatMoney } from '../../utils/money'
import {
  buildPortfolioReport,
  downloadReportExcel,
  downloadReportPdf,
} from '../../utils/reportExport'
import { productLabel } from '../../utils/displayLabels'
import { outstandingCard } from '../../utils/portfolioSummary'
import { formatAge, loadStaffQueues, queuesForUser } from '../../utils/staffQueues'
import { Alert, Card, LoadingScreen, PageHeader, StatusBadge } from '../../components/portal/ui'
import ReportExportButton from '../../components/staff/ReportExportButton'

function Stat({ label, value, hint, to = null }) {
  const body = (
    <>
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#68736C]">{label}</p>
      <p className="mt-1.5 text-[18px] break-words font-semibold sm:text-[22px] tracking-[-0.03em] text-[#111814]">{value ?? '—'}</p>
      {hint ? <p className="mt-1 text-[12px] text-[#9AA59E]">{hint}</p> : null}
      {to ? <p className="mt-2 text-[12px] font-semibold text-[#0F6B4F]">View list →</p> : null}
    </>
  )
  if (to) {
    return (
      <Link
        to={to}
        className="block rounded-[14px] border border-[#E4E9E6] bg-white p-4 shadow-[0_1px_0_rgba(17,24,20,0.03)] transition-colors hover:border-[#0F6B4F]/35 hover:bg-[#F7FBF9]"
      >
        {body}
      </Link>
    )
  }
  return (
    <div className="rounded-[14px] border border-[#E4E9E6] bg-white p-4 shadow-[0_1px_0_rgba(17,24,20,0.03)]">
      {body}
    </div>
  )
}

function QueueCard({ queue }) {
  return (
    <Link
      to={queue.href}
      className="block rounded-[14px] border border-[#CFE3D8] bg-white p-4 shadow-[0_1px_0_rgba(17,24,20,0.03)] transition-colors hover:border-[#0F6B4F]/45 hover:bg-[#F7FBF9]"
    >
      <p className="text-[12.5px] font-semibold text-[#073D2D]">{queue.label}</p>
      <p className="mt-1.5 text-[22px] font-semibold tracking-[-0.03em] text-[#111814]">
        {queue.count}
        {queue.incomplete ? '+' : ''}
      </p>
      <p className="mt-1 text-[12px] text-[#68736C]">
        {queue.count
          ? `Oldest waiting: ${formatAge(queue.oldestAgeDays)}`
          : queue.incomplete
            ? 'Nothing found in the files checked'
            : 'Nothing waiting'}
      </p>
      {queue.incomplete ? (
        <p className="mt-1 text-[12px] font-medium text-[#7A5B00]">Queue may be incomplete</p>
      ) : null}
      <p className="mt-2 text-[12px] font-semibold text-[#0F6B4F]">Open queue →</p>
    </Link>
  )
}

function ChartTooltip({ active, payload, label, money = false }) {
  if (!active || !payload?.length) return null
  const item = payload[0]
  const value = money ? formatMoney(item.value) : item.value
  return (
    <div className="rounded-[12px] border border-[#E4E9E6] bg-white px-3 py-2 shadow-[0_12px_40px_-24px_rgba(17,24,20,0.35)]">
      <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#68736C]">{label || item.name}</p>
      <p className="mt-1 text-[14px] font-semibold tabular-nums text-[#073D2D]">{value}</p>
    </div>
  )
}

function PipelineDonut({ data }) {
  const [activeIndex, setActiveIndex] = useState(null)
  const total = data.reduce((sum, item) => sum + item.value, 0)

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:gap-6">
      <div className="relative h-[200px] w-full max-w-[220px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={58}
              outerRadius={82}
              paddingAngle={2}
              stroke="#fff"
              strokeWidth={2}
              onMouseEnter={(_, index) => setActiveIndex(index)}
              onMouseLeave={() => setActiveIndex(null)}
            >
              {data.map((entry, index) => (
                <Cell
                  key={entry.name}
                  fill={entry.color}
                  opacity={activeIndex == null || activeIndex === index ? 1 : 0.45}
                  style={{ cursor: 'pointer', outline: 'none' }}
                />
              ))}
            </Pie>
            <Tooltip content={<ChartTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <p className="text-[11px] text-[#68736C]">Portfolio</p>
          <p className="text-[20px] font-semibold tracking-[-0.03em] text-[#111814]">
            {activeIndex != null ? data[activeIndex].value : total}
          </p>
          {activeIndex != null ? (
            <p className="text-[11px] font-medium text-[#0F6B4F]">{data[activeIndex].name}</p>
          ) : null}
        </div>
      </div>
      <ul className="w-full space-y-1.5">
        {data.map((item, index) => (
          <li key={item.name}>
            <button
              type="button"
              className={`flex w-full items-center justify-between gap-3 rounded-[10px] px-2 py-1.5 text-left text-[13px] transition-colors ${
                activeIndex === index ? 'bg-[#F3F8F5]' : 'hover:bg-[#F7F9F8]'
              }`}
              onMouseEnter={() => setActiveIndex(index)}
              onMouseLeave={() => setActiveIndex(null)}
              onFocus={() => setActiveIndex(index)}
              onBlur={() => setActiveIndex(null)}
            >
              <span className="flex items-center gap-2 text-[#3D4A44]">
                <span className="inline-block size-2.5 rounded-full" style={{ background: item.color }} />
                {item.name}
              </span>
              <span className="font-semibold tabular-nums text-[#111814]">{item.value}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function VolumeBars({ data }) {
  return (
    <div className="h-[240px] w-full pt-2">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 18, right: 8, left: -12, bottom: 4 }} barCategoryGap="28%">
          <CartesianGrid vertical={false} stroke="#EEF2F0" strokeDasharray="3 6" />
          <XAxis
            dataKey="short"
            tickLine={false}
            axisLine={false}
            tick={{ fill: '#68736C', fontSize: 11 }}
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            tick={{ fill: '#9AA59E', fontSize: 11 }}
            width={28}
          />
          <Tooltip cursor={{ fill: 'rgba(15,107,79,0.06)' }} content={<ChartTooltip />} />
          <Bar dataKey="value" name="Loans" radius={[8, 8, 4, 4]} maxBarSize={36}>
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} style={{ cursor: 'pointer' }} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

function BalanceBars({ data }) {
  return (
    <div className="h-[240px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          layout="vertical"
          data={data}
          margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
          barCategoryGap="18%"
        >
          <CartesianGrid horizontal={false} stroke="#EEF2F0" strokeDasharray="3 6" />
          <XAxis
            type="number"
            tickLine={false}
            axisLine={false}
            tick={{ fill: '#9AA59E', fontSize: 11 }}
            tickFormatter={(value) =>
              value >= 1_000_000 ? `${Math.round(value / 1_000_000)}M` : value >= 1000 ? `${Math.round(value / 1000)}k` : String(value)
            }
          />
          <YAxis
            type="category"
            dataKey="name"
            width={118}
            tickLine={false}
            axisLine={false}
            tick={{ fill: '#3D4A44', fontSize: 12 }}
          />
          <Tooltip cursor={{ fill: 'rgba(15,107,79,0.06)' }} content={<ChartTooltip money />} />
          <Bar dataKey="value" name="Amount" radius={[0, 8, 8, 0]} maxBarSize={22} fill="#0F6B4F" style={{ cursor: 'pointer' }} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export default function StaffMonitoring() {
  const { user } = useAuth()
  const seePortfolio = canViewAllLoans(user)
  const seeUpcoming = canViewAllLoans(user) || canViewLoanFinancials(user)
  const [summary, setSummary] = useState(null)
  const [upcoming, setUpcoming] = useState([])
  const [overdue, setOverdue] = useState([])
  const [preApps, setPreApps] = useState(null)
  const [outstandingPage, setOutstandingPage] = useState(null)
  const [queues, setQueues] = useState(null)
  const [queueError, setQueueError] = useState('')
  const hasQueues = seePortfolio && queuesForUser(user).length > 0
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError('')
      try {
        const [summaryResult, upcomingResult, overdueResult, receivedResult, claimedResult, outstandingResult] = await Promise.allSettled([
          seePortfolio ? getPortfolioSummary() : Promise.resolve(null),
          seeUpcoming ? getUpcomingRepayments(7) : Promise.resolve([]),
          seePortfolio ? listAdminLoans({ overdueOnly: true, page: 0, limit: 20 }) : Promise.resolve({ content: [] }),
          // Counts only: limit 1 and read totalElements from the page.
          seePortfolio ? listAdminPreApplications({ status: 'RECEIVED', page: 0, limit: 1 }) : Promise.resolve(null),
          seePortfolio ? listAdminPreApplications({ status: 'CLAIMED', page: 0, limit: 1 }) : Promise.resolve(null),
          // Loans with a balance, to check the Outstanding total against disbursed loans only.
          seePortfolio ? listAdminLoans({ outstandingOnly: true, page: 0, limit: 100 }) : Promise.resolve(null),
        ])
        if (cancelled) return
        if (receivedResult.status === 'fulfilled' && claimedResult.status === 'fulfilled' && receivedResult.value) {
          const waiting = pageMeta(receivedResult.value).totalElements
          const claimed = pageMeta(claimedResult.value).totalElements
          setPreApps({ waiting, claimed, total: waiting + claimed })
        }
        if (summaryResult.status === 'fulfilled') setSummary(summaryResult.value)
        setOutstandingPage(outstandingResult.status === 'fulfilled' ? outstandingResult.value : null)
        if (upcomingResult.status === 'fulfilled') {
          setUpcoming(Array.isArray(upcomingResult.value) ? upcomingResult.value : [])
        }
        if (overdueResult.status === 'fulfilled') {
          const overdueRows = pageContent(overdueResult.value)
          setOverdue(overdueRows)
          const hydrated = await hydrateBorrowerNames(overdueRows)
          if (!cancelled) setOverdue(hydrated)
        }
        const firstError = [summaryResult, upcomingResult, overdueResult].find((item) => item.status === 'rejected')
        if (firstError) setError(messageFromError(firstError.reason, 'Could not load dashboard data.'))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [seePortfolio, seeUpcoming])

  useEffect(() => {
    if (!hasQueues) return undefined
    let cancelled = false
    loadStaffQueues(user, { listLoans: listAdminLoans, getReferral: getCommitteeReferral, getLoan: getAdminLoan })
      .then((result) => {
        if (!cancelled) setQueues(result.queues)
      })
      .catch((err) => {
        if (!cancelled) setQueueError(messageFromError(err, 'Could not load your work queues.'))
      })
    return () => {
      cancelled = true
    }
  }, [hasQueues, user])

  const pipelineData = useMemo(() => {
    if (!summary) return []
    return [
      { name: 'Pending', value: Number(summary.pendingApplications) || 0, color: '#68736C' },
      { name: 'Offered', value: Number(summary.offeredLoans) || 0, color: '#1849A9' },
      { name: 'Ready', value: Number(summary.readyToDisburse) || 0, color: '#C5A35A' },
      { name: 'Active', value: Number(summary.activeLoans) || 0, color: '#0F6B4F' },
      { name: 'Overdue', value: Number(summary.overdueLoans) || 0, color: '#B42318' },
      { name: 'Paid', value: Number(summary.paidLoans) || 0, color: '#43D17A' },
      { name: 'Defaulted', value: Number(summary.defaultedLoans) || 0, color: '#7A2E2E' },
    ].filter((item) => item.value > 0)
  }, [summary])

  const volumeData = useMemo(() => {
    if (!summary) return []
    return [
      { name: 'Pending', short: 'Pend.', value: Number(summary.pendingApplications) || 0, color: '#68736C' },
      { name: 'Ready', short: 'Ready', value: Number(summary.readyToDisburse) || 0, color: '#C5A35A' },
      { name: 'Active', short: 'Active', value: Number(summary.activeLoans) || 0, color: '#0F6B4F' },
      { name: 'Overdue', short: 'Ovd.', value: Number(summary.overdueLoans) || 0, color: '#B42318' },
      { name: 'Paid', short: 'Paid', value: Number(summary.paidLoans) || 0, color: '#43D17A' },
    ]
  }, [summary])

  const balanceData = useMemo(() => {
    if (!summary) return []
    return [
      // Same figure as the Outstanding card (disbursed loans only when it can be checked).
      { name: 'Outstanding', value: Number(outstandingCard(summary, outstandingPage).value) || 0 },
      { name: 'Disbursed', value: Number(summary.totalPrincipalDisbursed) || 0 },
      { name: 'Repaid', value: Number(summary.totalRepaid) || 0 },
      { name: 'Overdue amt', value: Number(summary.totalOverdue) || 0 },
      { name: 'Due 7 days', value: Number(summary.dueNext7DaysAmount) || 0 },
    ].filter((row) => row.value > 0)
  }, [summary, outstandingPage])

  if (loading) return <LoadingScreen label="Loading dashboard" />

  const outstanding = outstandingCard(summary, outstandingPage)

  const exportReport = () =>
    buildPortfolioReport({
      summary,
      upcoming,
      overdue,
    })

  return (
    <div>
      <PageHeader
        dense
        title="Dashboard"
        actions={
          <ReportExportButton
            disabled={!summary && !upcoming.length && !overdue.length}
            onExportExcel={() => {
              try {
                downloadReportExcel(exportReport(), 'kredix-portfolio-report')
              } catch (err) {
                setError(messageFromError(err, 'Could not export Excel report.'))
              }
            }}
            onExportPdf={() => {
              try {
                downloadReportPdf(exportReport(), {
                  title: 'Kredix portfolio report',
                  subtitle: `Dashboard export · ${new Date().toLocaleString()}`,
                  filenameBase: 'kredix-portfolio-report',
                })
              } catch (err) {
                setError(messageFromError(err, 'Could not export PDF report.'))
              }
            }}
          />
        }
      />
      {error ? (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      ) : null}

      {hasQueues ? (
        <section className="mb-5" aria-labelledby="your-work-heading">
          <h2 id="your-work-heading" className="mb-2 text-[15px] font-semibold tracking-[-0.02em]">
            Your work
          </h2>
          {queueError ? (
            <Alert>{queueError}</Alert>
          ) : !queues ? (
            <p className="text-[13px] text-[#68736C]">Loading your queues…</p>
          ) : (
            <div className="grid gap-3 min-[380px]:grid-cols-2 xl:grid-cols-4">
              {queues.map((queue) => (
                <QueueCard key={queue.id} queue={queue} />
              ))}
            </div>
          )}
        </section>
      ) : null}

      {summary ? (
        <div className="mb-5 grid gap-3 min-[380px]:grid-cols-2 xl:grid-cols-4">
          <Stat label="Total loans" value={summary.totalLoans} to="/staff/applications" />
          <Stat
            label="Pending applications"
            value={summary.pendingApplications}
            to="/staff/applications?status=PENDING"
          />
          {preApps ? (
            <Stat
              label="Pre-apps"
              value={preApps.total}
              hint={`${preApps.waiting} waiting to sign up · ${preApps.claimed} have an account`}
              to="/staff/pre-applications"
            />
          ) : null}
          <Stat
            label="Ready to disburse"
            value={summary.readyToDisburse}
            to="/staff/applications?status=READY_TO_DISBURSE"
          />
          <Stat label="Loan Book" value={summary.activeLoans} to="/staff/loans?status=ACTIVE" />
          <Stat
            label="Overdue"
            value={summary.overdueLoans}
            hint="Needs collections follow-up"
            to="/staff/loans?status=OVERDUE"
          />
          <Stat
            label={outstanding.label}
            value={formatMoney(outstanding.value)}
            hint={outstanding.hint}
            to="/staff/loans"
          />
          <Stat
            label="Due next 7 days"
            value={formatMoney(summary.dueNext7DaysAmount)}
            to="/staff/loans?status=ACTIVE"
          />
          <Stat
            label="Due today"
            value={formatMoney(summary.dueTodayAmount)}
            hint={`${summary.dueTodayCount || 0} installments`}
            to="/staff/loans?status=OVERDUE"
          />
        </div>
      ) : null}

      <div className="mb-5 grid gap-4 xl:grid-cols-2 xl:items-stretch">
        <Card className="h-full">
          <div className="mb-4">
            <h2 className="text-[15px] font-semibold tracking-[-0.02em]">Pipeline mix</h2>
            <p className="mt-0.5 text-[12.5px] text-[#68736C]">Hover a slice or legend item for detail</p>
          </div>
          {pipelineData.length ? (
            <PipelineDonut data={pipelineData} />
          ) : (
            <p className="text-[14px] text-[#68736C]">No portfolio mix data yet.</p>
          )}
        </Card>

        <Card className="h-full">
          <div className="mb-2">
            <h2 className="text-[15px] font-semibold tracking-[-0.02em]">Volume by stage</h2>
            <p className="mt-0.5 text-[12.5px] text-[#68736C]">Hover bars to inspect counts</p>
          </div>
          {volumeData.some((bar) => bar.value > 0) ? (
            <VolumeBars data={volumeData} />
          ) : (
            <p className="text-[14px] text-[#68736C]">No volume series available.</p>
          )}
        </Card>
      </div>

      <div className="mb-5 grid gap-4 xl:grid-cols-2 xl:items-stretch">
        <Card className="h-full">
          <div className="mb-2">
            <h2 className="text-[15px] font-semibold tracking-[-0.02em]">Balances</h2>
            <p className="mt-0.5 text-[12.5px] text-[#68736C]">Hover bars for formatted amounts</p>
          </div>
          {balanceData.length ? (
            <BalanceBars data={balanceData} />
          ) : (
            <p className="text-[14px] text-[#68736C]">No balance metrics returned.</p>
          )}
        </Card>

        <div className="grid h-full grid-rows-2 gap-4">
          <Card className="flex h-full min-h-0 flex-col">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[15px] font-semibold">Upcoming repayments</h2>
              <Link to="/staff/loans" className="text-[12.5px] font-semibold text-[#0F6B4F]">
                Open loan book
              </Link>
            </div>
            {upcoming.length === 0 ? (
              <p className="text-[13.5px] text-[#68736C]">No upcoming installments in the next 7 days.</p>
            ) : (
              <ul className="min-h-0 flex-1 divide-y divide-[#EEF2F0] overflow-auto">
                {upcoming.slice(0, 5).map((item) => (
                  <li key={item.repaymentId || `${item.loanId}-${item.sequence}`} className="py-2.5">
                    <Link to={`/staff/loans/${item.loanId}`} className="font-semibold text-[#073D2D]">
                      {productLabel(item.productType) === '—' ? 'Loan' : productLabel(item.productType)} · #
                      {item.sequence}
                    </Link>
                    <p className="text-[12.5px] text-[#68736C]">
                      {formatDate(item.dueDate)} · {formatMoney(item.remainingAmount)} · {item.status}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="flex h-full min-h-0 flex-col">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[15px] font-semibold">Overdue focus</h2>
              <Link to="/staff/loans" className="text-[12.5px] font-semibold text-[#0F6B4F]">
                Open loan book
              </Link>
            </div>
            {overdue.length === 0 ? (
              <p className="text-[13.5px] text-[#68736C]">No overdue loans in this list.</p>
            ) : (
              <ul className="min-h-0 flex-1 divide-y divide-[#EEF2F0] overflow-auto">
                {overdue.slice(0, 5).map((loan) => (
                  <li key={loan.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <Link to={`/staff/loans/${loan.id}`} className="font-semibold text-[#073D2D]">
                        {loan.reference || loan.id}
                      </Link>
                      <p className="truncate text-[12.5px] text-[#68736C]">{borrowerLabel(loan)}</p>
                    </div>
                    <StatusBadge value={loan.status} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
