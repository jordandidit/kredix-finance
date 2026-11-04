import { motion } from 'framer-motion'
import { fadeUp, viewport } from '../lib/motion'

export default function Reveal({ children, className = '', delay = 0, as = 'div' }) {
  const Component = motion[as] ?? motion.div
  return (
    <Component
      className={className}
      variants={fadeUp}
      initial="hidden"
      whileInView="show"
      viewport={viewport}
      transition={{ delay }}
    >
      {children}
    </Component>
  )
}
