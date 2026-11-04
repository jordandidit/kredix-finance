import { motion, useReducedMotion } from 'framer-motion'
import { premiumEase } from '../lib/motion'
import { ParallaxLayer } from './motion/Parallax'

/**
 * Floating financial UI card.
 * Layers: parallax (cursor) → entrance (own direction) → idle float loop.
 */
export default function FloatingCard({
  children,
  className = '',
  from = { x: 0, y: 40, rotate: 0, scale: 0.9 },
  rotate = 0,
  delay = 0.6,
  floatDuration = 6,
  floatDelay = 0,
  parallax,
  depth = 10,
  tone = 'white',
}) {
  const reduce = useReducedMotion()

  const surface =
    tone === 'mint'
      ? 'border-fresh/25 bg-pale/95'
      : 'border-white/80 bg-white/92'

  const card = (
    <motion.div
      className="will-change-transform"
      initial={{ opacity: 0, x: from.x, y: from.y, rotate: from.rotate ?? rotate, scale: from.scale ?? 0.9 }}
      animate={{ opacity: 1, x: 0, y: 0, rotate, scale: 1 }}
      transition={{ duration: 0.9, ease: premiumEase, delay }}
    >
      <motion.div
        className={`rounded-[22px] border p-4 shadow-[var(--shadow-float)] backdrop-blur-md ${surface}`}
        animate={reduce ? undefined : { y: [0, -7, 0], rotate: [0, 0.6, 0] }}
        transition={{ duration: floatDuration, repeat: Infinity, ease: 'easeInOut', delay: delay + 0.9 + floatDelay }}
      >
        {children}
      </motion.div>
    </motion.div>
  )

  if (parallax) {
    return (
      <ParallaxLayer parallax={parallax} depth={depth} className={`absolute ${className}`}>
        {card}
      </ParallaxLayer>
    )
  }

  return <div className={`absolute ${className}`}>{card}</div>
}
