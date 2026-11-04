import { motion } from 'framer-motion'
import { fadeUp, viewport } from '../../lib/motion'

/**
 * Section wrapper that reveals as a whole when ~20% is visible.
 */
export default function AnimatedSection({ id, className = '', children, ...rest }) {
  return (
    <motion.section
      id={id}
      className={className}
      variants={fadeUp}
      initial="hidden"
      whileInView="show"
      viewport={viewport}
      {...rest}
    >
      {children}
    </motion.section>
  )
}
