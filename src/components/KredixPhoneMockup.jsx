import { motion } from 'framer-motion'
import { Car, CalendarDays, ChevronRight, CreditCard, FilePlus2, FolderOpen, Home, Wallet } from 'lucide-react'
import { Mark } from './Logo'
import { premiumEase } from '../lib/motion'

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
          <Mark className="size-[26px]" />
          <span className="text-[11px] font-semibold tracking-[-0.04em]">Kredix finance</span>
        </div>
      </motion.div>

      <motion.div className="mt-5" {...item(1)}>
        <p className="text-[12px] text-muted">Welcome to</p>
        <p className="text-[18px] font-semibold tracking-[-0.03em]">Kredix finance</p>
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
        <p className="relative text-[18px] font-semibold tracking-[-0.03em]">Start an application</p>
        <p className="relative mt-1 text-[11px] text-white/70">Tell us what you need.</p>
        <span className="relative mt-3 inline-block rounded-full bg-bright px-3 py-1 text-[10px] font-semibold text-forest">
          Apply for loan
        </span>
      </motion.div>

      <motion.div className="mt-4 grid grid-cols-3 gap-2" {...item(3)}>
        <QuickAction icon={FilePlus2} label="Apply" />
        <QuickAction icon={FolderOpen} label="Documents" />
        <QuickAction icon={CreditCard} label="Payments" />
      </motion.div>

      <motion.div className="mt-5" {...item(4)}>
        <p className="text-[12px] font-semibold">Financing options</p>
        <div className="mt-3 space-y-2">
          {[
            { icon: Wallet, label: 'Money Lending' },
            { icon: Home, label: 'Mortgage finance' },
            { icon: Car, label: 'Asset Finance' },
          ].map(({ icon: Icon, label }) => (
            <div key={label} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3">
              <span className="inline-flex size-9 items-center justify-center rounded-xl bg-mint text-kredix">
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <p className="flex-1 text-[13px] font-semibold tracking-[-0.02em]">{label}</p>
              <ChevronRight className="size-4 text-muted" aria-hidden="true" />
            </div>
          ))}
        </div>
      </motion.div>

      <motion.div className="mt-4 flex items-center gap-3 rounded-2xl bg-mint p-3" {...item(5)}>
        <CalendarDays className="size-4 text-kredix" aria-hidden="true" />
        <p className="text-[12px] font-semibold">Follow your repayments</p>
      </motion.div>
    </div>
  )
}

/**
 * Premium KREDIX device mockup. HTML/CSS only so screen pieces can animate.
 * Shows product features only: no customer names, amounts or statuses.
 */
export default function KredixPhoneMockup({ className = '', animateScreen = true }) {
  return (
    <div className={`relative ${className}`} role="img" aria-label="Illustration of Kredix finance on a phone">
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
