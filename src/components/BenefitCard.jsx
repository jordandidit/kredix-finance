import { motion } from 'framer-motion'
import { fadeUp } from '../lib/motion'

export default function BenefitCard({ benefit }) {
  return (
    <motion.article
      className="group relative h-[440px] overflow-hidden rounded-[18px] bg-soft md:h-[480px]"
      variants={fadeUp}
    >
      <img
        src={benefit.image}
        alt={benefit.alt}
        loading="lazy"
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(to top, rgba(8,8,8,0.82) 0%, rgba(8,8,8,0.35) 40%, rgba(8,8,8,0) 65%)',
        }}
      />
      <span className="absolute left-5 top-5 rounded-full border border-white/25 bg-white/15 px-3 py-1 text-[11.5px] font-medium uppercase tracking-[0.1em] text-white backdrop-blur-md">
        {benefit.label}
      </span>
      <h3 className="absolute bottom-6 left-6 right-6 text-[24px] leading-[1.15] tracking-[-0.03em] text-white md:text-[26px]">
        {benefit.title}
      </h3>
    </motion.article>
  )
}
