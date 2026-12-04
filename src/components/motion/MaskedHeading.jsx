import { motion } from 'framer-motion'
import { premiumEase } from '../../lib/motion'

/**
 * Line-by-line masked heading reveal. Each line rises out of an overflow-hidden
 * wrapper — no opacity-only entrance.
 */
export default function MaskedHeading({
  lines,
  as: Tag = 'h1',
  className = '',
  delay = 0,
  step = 0.09,
  inView = false,
  lineClassName = '',
}) {
  const container = inView
    ? { initial: 'hidden', whileInView: 'show', viewport: { once: true, amount: 0.4 } }
    : { initial: 'hidden', animate: 'show' }

  return (
    <motion.div {...container} variants={{ hidden: {}, show: {} }}>
      <Tag className={className}>
        {lines.map((line, i) => (
          <span key={i} className="-mx-[0.1em] -mb-[0.12em] block overflow-hidden px-[0.1em] pb-[0.22em]">
            <motion.span
              className={`inline-block will-change-transform ${lineClassName}`}
              variants={{
                hidden: { y: '110%', opacity: 0 },
                show: {
                  y: 0,
                  opacity: 1,
                  transition: { duration: 0.95, ease: premiumEase, delay: delay + i * step },
                },
              }}
            >
              {line}
            </motion.span>
          </span>
        ))}
      </Tag>
    </motion.div>
  )
}
