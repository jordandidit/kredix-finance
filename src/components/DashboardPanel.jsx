import { Mark } from './Logo'
import RingProgress from './RingProgress'
import { dashboardDemo, heroDemo } from '../data/demo'

function Bars({ points }) {
  const max = Math.max(...points)
  return (
    <div className="flex h-24 items-end gap-1.5" aria-hidden="true">
      {points.map((p, i) => (
        <span
          key={i}
          className={`flex-1 rounded-t-[4px] ${i >= points.length - 4 ? 'bg-fresh' : 'bg-mint'}`}
          style={{ height: `${(p / max) * 100}%` }}
        />
      ))}
    </div>
  )
}

/**
 * Wide KREDIX dashboard UI. Used cropped/emerging from a glow.
 * Demo values only.
 */
export default function DashboardPanel({ className = '' }) {
  return (
    <div
      className={`overflow-hidden rounded-[28px] border border-white/60 bg-white/90 shadow-[var(--shadow-phone)] backdrop-blur-xl ${className}`}
      role="img"
      aria-label="Illustrative Kredix finance dashboard (demo)"
    >
      <div className="flex items-center justify-between border-b border-line px-6 py-4">
        <div className="flex items-center gap-2.5">
          <Mark className="size-6" />
          <span className="text-[12px] font-semibold tracking-[-0.04em] text-forest">Kredix finance</span>
          <span className="ml-2 hidden text-[12px] text-muted sm:inline">Financing overview</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-fresh/40 bg-mint px-2 py-0.5 text-[9.5px] font-semibold tracking-[0.08em] text-kredix">
            DEMO
          </span>
          <span className="hidden rounded-full bg-forest px-3 py-1 text-[11px] font-semibold text-bright sm:inline">
            Apply
          </span>
        </div>
      </div>

      <div className="grid gap-4 p-5 md:grid-cols-12 md:p-6">
        <div className="rounded-[20px] bg-forest p-5 text-white md:col-span-4">
          <p className="text-[11.5px] text-white/60">Total Financing</p>
          <p className="mt-1 whitespace-nowrap text-[22px] font-semibold tracking-[-0.035em] lg:text-[26px]">
            {dashboardDemo.totalFinancing}
          </p>
          <div className="mt-4 flex items-center gap-4">
            <RingProgress value={heroDemo.repaymentProgress} size={64} stroke={7} label={`${heroDemo.repaymentProgress}%`} track="rgba(255,255,255,0.12)" color="#8CF5A8" dark />
            <div className="text-[11.5px] text-white/70">
              <p>Repayment progress</p>
              <p className="mt-1 font-semibold text-bright">{dashboardDemo.onSchedule} on schedule</p>
            </div>
          </div>
        </div>

        <div className="rounded-[20px] border border-line bg-pale p-5 md:col-span-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11.5px] text-muted">Loan Balance</p>
              <p className="mt-1 whitespace-nowrap text-[18px] font-semibold tracking-[-0.03em] text-forest lg:text-[20px]">{heroDemo.mortgageBalance}</p>
            </div>
            <span className="rounded-full bg-mint px-2.5 py-1 text-[10.5px] font-semibold text-kredix">Mortgage finance</span>
          </div>
          <div className="mt-4">
            <Bars points={dashboardDemo.balancePoints} />
          </div>
        </div>

        <div className="flex flex-col gap-3 md:col-span-3">
          <div className="flex-1 rounded-[20px] border border-line bg-white p-4">
            <p className="text-[11.5px] text-muted">Next Payment</p>
            <p className="mt-1 text-[17px] font-semibold tracking-[-0.03em] text-forest">{dashboardDemo.nextPayment}</p>
            <p className="mt-1 text-[11px] text-kredix">Due {heroDemo.nextPaymentDue}</p>
          </div>
          <div className="flex-1 rounded-[20px] bg-mint p-4">
            <p className="text-[11.5px] text-muted">Applications</p>
            <p className="mt-1 text-[13px] font-semibold text-forest">Asset Finance</p>
            <span className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-medium text-kredix">
              <span className="size-1.5 rounded-full bg-fresh" />
              {heroDemo.leasingStatus}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
