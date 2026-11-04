import { useEffect, useMemo } from 'react'
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion'

const springConfig = { stiffness: 60, damping: 20, mass: 0.6 }

/**
 * Tracks the cursor within `ref` and returns normalised spring values in [-1, 1].
 * Disabled on touch devices and under prefers-reduced-motion.
 */
export function useMouseParallax(ref, enabled = true) {
  const reduce = useReducedMotion()
  const rawX = useMotionValue(0)
  const rawY = useMotionValue(0)
  const x = useSpring(rawX, springConfig)
  const y = useSpring(rawY, springConfig)

  useEffect(() => {
    if (!enabled || reduce) return
    if (typeof window === 'undefined') return
    const isTouch = window.matchMedia('(pointer: coarse)').matches
    if (isTouch) return
    const node = ref.current
    if (!node) return

    const onMove = (event) => {
      const rect = node.getBoundingClientRect()
      const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1
      const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1
      rawX.set(Math.max(-1, Math.min(1, nx)))
      rawY.set(Math.max(-1, Math.min(1, ny)))
    }
    const onLeave = () => {
      rawX.set(0)
      rawY.set(0)
    }

    node.addEventListener('mousemove', onMove, { passive: true })
    node.addEventListener('mouseleave', onLeave)
    return () => {
      node.removeEventListener('mousemove', onMove)
      node.removeEventListener('mouseleave', onLeave)
    }
  }, [ref, enabled, reduce, rawX, rawY])

  return { x, y }
}

/**
 * Wraps children in a layer that shifts by `depth` px at the cursor extremes.
 */
export function ParallaxLayer({ parallax, depth = 8, className = '', children, style }) {
  const x = useTransform(parallax.x, (v) => v * depth)
  const y = useTransform(parallax.y, (v) => v * depth)
  const merged = useMemo(() => ({ ...style, x, y }), [style, x, y])
  return (
    <motion.div className={className} style={merged}>
      {children}
    </motion.div>
  )
}
