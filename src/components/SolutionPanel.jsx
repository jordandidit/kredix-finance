import { AnimatePresence, motion } from 'framer-motion'
import Button from './Button'
import SolutionIllustration from './SolutionIllustration'
import { premiumEase } from '../lib/motion'

export function SolutionDetails({ service }) {
  return (
    <div>
      <p className="text-[16px] leading-[1.55] text-ink">{service.description}</p>
      <p className="mt-3 border-l-2 border-fresh pl-4 text-[15px] leading-[1.55] text-muted">
        <span className="font-semibold text-forest">Example: </span>
        {service.example}
      </p>
      <Button href={service.href} size="sm" className="mt-5 max-lg:h-12 max-sm:w-full" arrow>
        Apply for {service.title}
      </Button>
    </div>
  )
}

export default function SolutionPanel({ service }) {
  return (
    <div className="overflow-hidden rounded-[20px] border border-line bg-white shadow-[var(--shadow-card)]">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={service.id}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2, ease: premiumEase }}
        >
          <div className="px-8 pt-6">
            <SolutionIllustration id={service.id} className="mx-auto h-auto w-full max-w-[350px]" />
          </div>

          <div className="border-t border-line p-6 xl:min-h-[208px]">
            <SolutionDetails service={service} />
          </div>

          <dl className="grid grid-cols-2 border-t border-line">
            {service.facts.map((fact) => (
              <div key={fact.label} className="px-6 py-4 last:border-l last:border-line">
                <dt className="text-[12.5px] text-muted">{fact.label}</dt>
                <dd className="mt-1 text-[15.5px] font-semibold leading-snug tracking-[-0.02em] text-forest">{fact.value}</dd>
              </div>
            ))}
          </dl>

          <p className="border-t border-line bg-forest px-6 py-4 text-[14px] text-white">
            Your rate, fees and repayments are set out in your offer, before you accept.
          </p>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
