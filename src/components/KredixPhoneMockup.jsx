import { motion } from 'framer-motion'
import { Calculator, CreditCard, FilePlus2, Home, Clock, ChevronRight } from 'lucide-react'
import { Mark } from './Logo'
import { heroDemo } from '../data/demo'
import { premiumEase } from '../lib/motion'

function Sparkline({ points, color = '#8CF5A8', className = 'h-12 w-full' }) {
  const w = 200
  const h = 48
  const step = w / (points.length - 1)
  const max = Math.max(...points)
  const min = Math.min(...points)
  const norm = (p) => h - ((p - min) / (max - min || 1)) * (h - 6) - 3
  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${(i * step).toFixed(1)},${norm(p).toFixed(1)}`).join(' ')
  const area = `${path} L${w},${h} L0,${h} Z`
  const id = `spark-${color.replace('#', '')}`

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={className} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.35" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${id})`} />
      <path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

const screenItem = {
  hidden: { opacity: 0, y: 14 },
  show: (i) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.7, ease: premiumEase, delay: 0.9 + i * 0.08 },
  }),
}

function QuickAction({ icon: Icon, label }) {
  return (
    <div className="flex flex-col items-center gap-1.5">
      <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-mint text-kredix">
        <Icon className="size-[18px]" aria-hidden="true" />
      </span>
      <span className="text-[10.5px] font-medium text-forest/80">{label}</span>
    </div>
  )
}

function Screen({ animate = true }) {
  const item = (i) => (animate ? { variants: screenItem, custom: i, initial: 'hidden', animate: 'show' } : {})

  return (
    <div className="min-h-full bg-pale px-4 pb-5 pt-12 text-forest">
      <motion.div className="flex items-center justify-between" {...item(0)}>
        <div className="flex items-center gap-2">
          <Mark className="size-[22px]" />
          <span className="text-[11px] font-semibold tracking-[-0.04em]">Kredix finance</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-fresh/40 bg-mint px-2 py-0.5 text-[9px] font-semibold tracking-[0.08em] text-kredix">
            DEMO
          </span>
          <span className="size-7 rounded-full bg-gradient-to-br from-fresh to-kredix" />
        </div>
      </motion.div>

      <motion.div className="mt-5" {...item(1)}>
        <p className="text-[12px] text-muted">Good morning,</p>
        <p className="text-[18px] font-semibold tracking-[-0.03em]">{heroDemo.userName}</p>
      </motion.div>

      <motion.div
        className="relative mt-4 overflow-hidden rounded-[22px] bg-forest p-4 text-white"
        {...item(2)}
      >
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 85% 15%, rgba(140,245,168,0.28), transparent 50%)',
          }}
        />
        <p className="relative text-[11px] text-white/60">Available Financing</p>
        <p className="relative mt-1 text-[24px] font-semibold tracking-[-0.035em]">
          {heroDemo.availableFinancing}
        </p>
        <div className="relative mt-3 flex items-end justify-between gap-3">
          <span className="rounded-full bg-bright px-2.5 py-0.5 text-[10px] font-semibold text-forest">
            Eligible for more
          </span>
          <Sparkline points={[12, 16, 15, 20, 19, 25, 24, 30]} className="h-8 w-20" />
        </div>
      </motion.div>

      <motion.div className="mt-4 grid grid-cols-3 gap-2" {...item(3)}>
        <QuickAction icon={FilePlus2} label="Apply" />
        <QuickAction icon={Calculator} label="Calculator" />
        <QuickAction icon={CreditCard} label="Payments" />
      </motion.div>

      <motion.div className="mt-5" {...item(4)}>
        <div className="flex items-center justify-between">
          <p className="text-[12px] font-semibold">My Financing</p>
          <span className="text-[10.5px] text-kredix">View all</span>
        </div>

        <div className="mt-3 space-y-2">
          <div className="rounded-2xl border border-line bg-white p-3">
            <div className="flex items-center gap-3">
              <span className="inline-flex size-9 items-center justify-center rounded-xl bg-mint text-kredix">
                <Home className="size-4" aria-hidden="true" />
              </span>
              <div className="flex-1">
                <p className="text-[11px] text-muted">Mortgage finance</p>
                <p className="text-[13px] font-semibold tracking-[-0.02em]">{heroDemo.mortgageBalance}</p>
              </div>
              <ChevronRight className="size-4 text-muted" aria-hidden="true" />
            </div>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-mint">
              <div className="h-full rounded-full bg-fresh" style={{ width: `${heroDemo.repaymentProgress}%` }} />
            </div>
            <div className="mt-1.5 flex justify-between text-[10px] text-muted">
              <span>Repaid {heroDemo.repaymentProgress}%</span>
              <span>On schedule</span>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3">
            <span className="inline-flex size-9 items-center justify-center rounded-xl bg-mint text-kredix">
              <Clock className="size-4" aria-hidden="true" />
            </span>
            <div className="flex-1">
              <p className="text-[11px] text-muted">Next Payment</p>
              <p className="text-[13px] font-semibold tracking-[-0.02em]">{heroDemo.nextPayment}</p>
            </div>
            <span className="rounded-full bg-forest px-2.5 py-1 text-[10px] font-semibold text-bright">
              Due {heroDemo.nextPaymentDue}
            </span>
          </div>
        </div>
      </motion.div>

      <motion.div className="mt-4" {...item(5)}>
        <p className="text-[12px] font-semibold">Application Status</p>
        <div className="mt-3 flex items-center justify-between rounded-2xl bg-mint p-3">
          <div>
            <p className="text-[11px] text-muted">Asset Finance</p>
            <p className="text-[12.5px] font-semibold">Vehicle financing</p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-kredix">
            <span className="size-1.5 rounded-full bg-fresh" />
            {heroDemo.leasingStatus}
          </span>
        </div>
      </motion.div>
    </div>
  )
}

/**
 * Premium KREDIX device mockup. HTML/CSS only so screen pieces can animate.
 * Demo values live in data/demo.js and are not customer information.
 */
export default function KredixPhoneMockup({ className = '', animateScreen = true }) {
  return (
    <div className={`relative ${className}`} role="img" aria-label="Illustrative Kredix finance mobile dashboard (demo)">
      {/* Green reflection under device */}
      <div
        className="pointer-events-none absolute -bottom-8 left-1/2 h-32 w-[90%] -translate-x-1/2 rounded-full bg-fresh/50 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative rounded-[48px] bg-[#0B1511] p-[8px] shadow-[var(--shadow-phone)] ring-1 ring-white/10">
        {/* Edge highlight */}
        <div
          className="pointer-events-none absolute inset-0 rounded-[48px]"
          style={{
            background:
              'linear-gradient(135deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.03) 30%, rgba(255,255,255,0) 60%, rgba(140,245,168,0.12) 100%)',
            WebkitMaskImage: 'linear-gradient(#000, #000)',
            padding: 1,
          }}
          aria-hidden="true"
        />
        {/* Side buttons */}
        <span className="absolute -left-[3px] top-[98px] h-7 w-[3px] rounded-l bg-[#1a2621]" aria-hidden="true" />
        <span className="absolute -left-[3px] top-[132px] h-12 w-[3px] rounded-l bg-[#1a2621]" aria-hidden="true" />
        <span className="absolute -right-[3px] top-[124px] h-[58px] w-[3px] rounded-r bg-[#1a2621]" aria-hidden="true" />

        <div className="relative aspect-[9/19.5] overflow-hidden rounded-[40px] bg-pale">
          <div className="absolute left-1/2 top-[11px] z-10 h-[22px] w-[78px] -translate-x-1/2 rounded-full bg-[#0B1511]" />
          {/* Glass highlight */}
          <div
            className="pointer-events-none absolute inset-0 z-10"
            style={{
              background:
                'linear-gradient(115deg, rgba(255,255,255,0.35) 0%, rgba(255,255,255,0.08) 18%, rgba(255,255,255,0) 32%)',
            }}
            aria-hidden="true"
          />
          <Screen animate={animateScreen} />
        </div>
      </div>
    </div>
  )
}
