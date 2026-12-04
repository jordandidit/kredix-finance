import { motion } from 'framer-motion'
import SectionLabel from './SectionLabel'
import { fadeUp, viewport } from '../lib/motion'

export default function SectionHeading({
  label,
  title,
  description,
  align = 'center',
  className = '',
  as: Tag = 'h2',
  light = false,
  pill = true,
}) {
  const centered = align === 'center'

  return (
    <motion.div
      className={`${centered ? 'mx-auto text-center' : ''} max-w-[760px] ${className}`}
      variants={fadeUp}
      initial="hidden"
      whileInView="show"
      viewport={viewport}
    >
      {label && (
        <SectionLabel light={light} pill={pill}>
          {label}
        </SectionLabel>
      )}
      <Tag
        className={`mt-4 text-balance text-[clamp(29px,9vw,34px)] md:mt-6 font-semibold leading-[1.08] lg:leading-[1.02] tracking-[-0.045em] md:text-[48px] lg:text-[60px] ${
          light ? 'text-[#F1FBF4]' : 'text-forest'
        }`}
      >
        {title}
      </Tag>
      {description && (
        <p
          className={`mt-4 text-pretty text-[16px] leading-[1.6] md:mt-6 md:text-[18px] ${
            light ? 'text-white/70' : 'text-muted'
          } ${centered ? 'mx-auto max-w-[620px]' : 'max-w-[560px]'}`}
        >
          {description}
        </p>
      )}
    </motion.div>
  )
}
