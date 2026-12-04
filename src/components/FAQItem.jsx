import { AnimatePresence, motion } from 'framer-motion'
import { Plus } from 'lucide-react'
import { EASE } from '../lib/motion'

export default function FAQItem({ item, open, onToggle }) {
  const panelId = `faq-panel-${item.id}`
  const buttonId = `faq-button-${item.id}`

  return (
    <div className="border-b border-line">
      <h3>
        <button
          id={buttonId}
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
          className="flex w-full items-center justify-between gap-6 py-5 text-left md:py-6"
        >
          <span className="text-[17px] font-medium tracking-[-0.02em] md:text-[19px]">
            {item.question}
          </span>
          <motion.span
            className={`inline-flex size-9 shrink-0 items-center justify-center rounded-full border transition-colors ${
              open ? 'border-forest bg-forest text-bright' : 'border-line bg-white text-forest'
            }`}
            animate={{ rotate: open ? 45 : 0 }}
            transition={{ duration: 0.3, ease: EASE }}
            aria-hidden="true"
          >
            <Plus className="size-4" />
          </motion.span>
        </button>
      </h3>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={panelId}
            role="region"
            aria-labelledby={buttonId}
            className="overflow-hidden"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: EASE }}
          >
            <p className="max-w-[720px] pb-7 text-[15.5px] leading-[1.65] text-muted">
              {item.answer}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
