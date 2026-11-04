import { motion } from 'framer-motion'
import { fadeUp, stagger, viewport } from '../../lib/motion'

export function Stagger({ children, className = '', gap = 0.12, delay = 0, as = 'div' }) {
  const Component = motion[as] ?? motion.div
  return (
    <Component
      className={className}
      variants={stagger(gap, delay)}
      initial="hidden"
      whileInView="show"
      viewport={viewport}
    >
      {children}
    </Component>
  )
}

export function StaggerItem({ children, className = '', as = 'div', variants = fadeUp }) {
  const Component = motion[as] ?? motion.div
  return (
    <Component className={className} variants={variants}>
      {children}
    </Component>
  )
}
