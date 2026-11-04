import { AnimatePresence, motion } from 'framer-motion'
import { Check } from 'lucide-react'
import { calculateRepayment } from '../lib/loan'
import { formatRWF } from '../lib/format'
import { premiumEase } from '../lib/motion'

function HomeGlyph() {
  return (
    <svg viewBox="0 0 160 160" className="h-full w-full" aria-hidden="true">
      <circle cx="80" cy="80" r="70" fill="none" stroke="#43D17A" strokeOpacity="0.25" />
      <circle cx="80" cy="80" r="54" fill="none" stroke="#43D17A" strokeOpacity="0.4" strokeDasharray="4 6" />
      <path d="M46 84 L80 54 L114 84" fill="none" stroke="#0F6B4F" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="54" y="82" width="52" height="34" rx="6" fill="#FFFFFF" stroke="#0F6B4F" strokeWidth="3" />
      <rect x="74" y="96" width="12" height="20" rx="3" fill="#8CF5A8" />
      <circle cx="122" cy="52" r="6" fill="#43D17A" />
    </svg>
  )
}

function AssetGlyph() {
  return (
    <svg viewBox="0 0 160 160" className="h-full w-full" aria-hidden="true">
      <circle cx="80" cy="80" r="70" fill="none" stroke="#43D17A" strokeOpacity="0.25" />
      <circle cx="80" cy="80" r="54" fill="none" stroke="#43D17A" strokeOpacity="0.4" strokeDasharray="4 6" />
      <path d="M44 92 L54 70 Q57 64 64 64 L96 64 Q103 64 106 70 L116 92" fill="none" stroke="#0F6B4F" strokeWidth="3" strokeLinecap="round" />
      <rect x="38" y="90" width="84" height="22" rx="8" fill="#FFFFFF" stroke="#0F6B4F" strokeWidth="3" />
      <circle cx="58" cy="114" r="8" fill="#DDFBE7" stroke="#0F6B4F" strokeWidth="3" />
      <circle cx="102" cy="114" r="8" fill="#DDFBE7" stroke="#0F6B4F" strokeWidth="3" />
      <rect x="66" y="96" width="28" height="8" rx="4" fill="#8CF5A8" />
    </svg>
  )
}

function PersonalGlyph() {
  return (
    <svg viewBox="0 0 160 160" className="h-full w-full" aria-hidden="true">
      <circle cx="80" cy="80" r="70" fill="none" stroke="#43D17A" strokeOpacity="0.25" />
      <circle cx="80" cy="80" r="54" fill="none" stroke="#43D17A" strokeOpacity="0.4" strokeDasharray="4 6" />
      <path d="M44 106 C60 100, 66 82, 80 78 S104 70, 118 50" fill="none" stroke="#0F6B4F" strokeWidth="3" strokeLinecap="round" />
      <circle cx="118" cy="50" r="6" fill="#43D17A" />
      <circle cx="80" cy="78" r="4" fill="#0F6B4F" />
      <circle cx="44" cy="106" r="4" fill="#0F6B4F" />
      <rect x="52" y="112" width="10" height="14" rx="3" fill="#8CF5A8" />
      <rect x="70" y="104" width="10" height="22" rx="3" fill="#8CF5A8" />
      <rect x="88" y="94" width="10" height="32" rx="3" fill="#43D17A" />
      <rect x="106" y="86" width="10" height="40" rx="3" fill="#0F6B4F" />
    </svg>
  )
}

const glyphs = { home: HomeGlyph, asset: AssetGlyph, personal: PersonalGlyph }

const stages = ['Application', 'Review', 'Approval']

export default function SolutionPanel({ service, className = '' }) {
  const { showcase } = service
  const Glyph = glyphs[showcase.visual] ?? HomeGlyph
  const { monthly } = calculateRepayment(showcase.estimate)

  return (
    <div
      className={`relative overflow-hidden rounded-[32px] border border-line bg-white shadow-[var(--shadow-card)] ${className}`}
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: 'radial-gradient(ellipse 60% 50% at 100% 0%, rgba(140,245,168,0.28), transparent 70%)',
        }}
        aria-hidden="true"
      />

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={service.id}
          className="relative p-6 md:p-8"
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.98 }}
          transition={{ duration: 0.5, ease: premiumEase }}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-kredix">
                Kredix finance · {service.title}
              </p>
              <h3 className="mt-2 text-[24px] font-semibold tracking-[-0.035em] text-forest md:text-[28px]">
                {showcase.heading}
              </h3>
            </div>
            <span className="shrink-0 rounded-full bg-mint px-3 py-1.5 text-[11.5px] font-semibold text-kredix">
              {showcase.pill}
            </span>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-5 lg:grid-cols-1 xl:grid-cols-5">
            <div className="relative flex items-center justify-center overflow-hidden rounded-[24px] bg-pale p-5 md:col-span-2 lg:col-span-1 xl:col-span-2">
              <div className="k-grid absolute inset-0 opacity-70" aria-hidden="true" />
              <div className="relative w-full max-w-[200px] lg:max-w-[150px] xl:max-w-[200px]">
                <Glyph />
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-3 md:col-span-3 lg:col-span-1 xl:col-span-3">
              {showcase.rows.map((row) => (
                <div key={row.label} className="rounded-[20px] border border-line bg-white p-4">
                  <dt className="text-[11.5px] text-muted">{row.label}</dt>
                  <dd className="mt-1 whitespace-nowrap text-[14.5px] font-semibold tracking-[-0.02em] text-forest md:text-[16px]">
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="mt-4 flex flex-col gap-4 rounded-[24px] bg-forest p-5 text-white md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-[11.5px] text-white/60">{showcase.estimate.label}</p>
              <p className="mt-1 text-[26px] font-semibold tracking-[-0.035em] md:text-[30px]">
                {formatRWF(monthly)}
              </p>
              <p className="mt-1 text-[11px] text-white/50">
                Illustrative example only. Not an offer or quotation.
              </p>
            </div>
            <div className="flex items-center gap-3">
              {stages.map((stage, i) => (
                <div key={stage} className="flex items-center gap-2">
                  <span
                    className={`inline-flex size-6 items-center justify-center rounded-full ${
                      i < 2 ? 'bg-bright text-forest' : 'border border-white/30 text-white/60'
                    }`}
                  >
                    {i < 2 ? <Check className="size-3" aria-hidden="true" /> : <span className="size-1.5 rounded-full bg-white/60" />}
                  </span>
                  <span className={`text-[11.5px] ${i < 2 ? 'text-white' : 'text-white/60'}`}>{stage}</span>
                  {i < stages.length - 1 && <span className="h-px w-4 bg-white/20" aria-hidden="true" />}
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
