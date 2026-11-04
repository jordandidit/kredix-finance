import { motion } from 'framer-motion'
import { Check } from 'lucide-react'
import Button from './Button'
import { fadeUp } from '../lib/motion'

export default function FinancingCard({ option }) {
  const dark = option.popular

  return (
    <motion.article
      className={`relative flex flex-col rounded-[24px] border p-7 transition-[transform,box-shadow] duration-300 ease-out hover:-translate-y-[3px] md:p-8 ${
        dark
          ? 'border-forest bg-forest text-white shadow-[0_30px_60px_-30px_rgba(7,61,45,0.55)]'
          : 'border-line bg-white hover:shadow-[var(--shadow-card)]'
      }`}
      variants={fadeUp}
    >
      {option.popular && (
        <span className="absolute right-6 top-6 rounded-full bg-bright px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-forest">
          Popular
        </span>
      )}

      <h3 className="text-[24px] leading-[1.15] tracking-[-0.03em]">{option.title}</h3>
      <p className={`mt-2 text-[12.5px] uppercase tracking-[0.08em] ${dark ? 'text-white/45' : 'text-muted'}`}>
        For
      </p>
      <p className={`mt-1 text-[15px] leading-snug ${dark ? 'text-white/80' : 'text-ink/80'}`}>
        {option.forLabel}
      </p>

      <ul className={`mt-7 space-y-3 border-t pt-7 ${dark ? 'border-white/10' : 'border-line'}`}>
        {option.features.map((feature) => (
          <li key={feature} className="flex items-start gap-3 text-[15px]">
            <span
              className={`mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full ${
                dark ? 'bg-bright text-forest' : 'bg-mint text-kredix'
              }`}
            >
              <Check className="size-3" aria-hidden="true" />
            </span>
            <span className={dark ? 'text-white/85' : 'text-ink/85'}>{feature}</span>
          </li>
        ))}
      </ul>

      <div className="mt-8 pt-2">
        <Button href={option.href} variant={dark ? 'green' : 'black'} full>
          {option.cta}
        </Button>
      </div>
    </motion.article>
  )
}
