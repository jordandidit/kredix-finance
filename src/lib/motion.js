/**
 * Shared KREDIX motion system.
 * Big elements move slowly; small elements can move slightly faster.
 */
export const premiumEase = [0.16, 1, 0.3, 1]

/** Legacy alias kept for existing sections. */
export const EASE = premiumEase

export const revealTransition = {
  duration: 0.8,
  ease: premiumEase,
}

export const slowTransition = {
  duration: 1.2,
  ease: premiumEase,
}

export const viewport = { once: true, amount: 0.15 }

/** For tall grids/bento layouts that would otherwise never hit the default threshold on mobile. */
export const viewportGrid = { once: true, amount: 0.08 }

export const fadeUp = {
  hidden: { opacity: 0, y: 35 },
  show: {
    opacity: 1,
    y: 0,
    transition: revealTransition,
  },
}

export const fadeIn = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: revealTransition },
}

export const scaleIn = {
  hidden: { opacity: 0, scale: 0.96 },
  show: { opacity: 1, scale: 1, transition: revealTransition },
}

export const stagger = (staggerChildren = 0.12, delayChildren = 0) => ({
  hidden: {},
  show: { transition: { staggerChildren, delayChildren } },
})

/** Hero entrance timeline (seconds). */
export const heroTimeline = {
  navbar: 0,
  label: 0.05,
  heading: 0.1,
  copy: 0.4,
  buttons: 0.5,
  glow: 0.15,
  phone: 0.2,
  cards: [0.55, 0.68, 0.8, 0.92, 1.05],
}

export const phoneEntrance = {
  initial: { opacity: 0, y: 280, scale: 0.82, rotateX: 5 },
  animate: { opacity: 1, y: 0, scale: 1, rotateX: 0 },
  transition: { duration: 1.3, ease: premiumEase, delay: heroTimeline.phone },
}
