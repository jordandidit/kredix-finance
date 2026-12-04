import { useEffect, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import Container from '../components/Container'
import SectionHeading from '../components/SectionHeading'
import SolutionPanel, { SolutionDetails } from '../components/SolutionPanel'
import SolutionIllustration from '../components/SolutionIllustration'
import { services } from '../data/services'
import { premiumEase } from '../lib/motion'

const NAV_HEIGHT = 76

/** Pin only where the whole list and panel fit on screen. */
function useCanPin() {
  const [canPin, setCanPin] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1280px) and (min-height: 740px), (min-width: 1024px) and (min-height: 800px)')
    const update = () => setCanPin(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])
  return canPin
}

/** How far the page scrolls while the section stays pinned. */
function pinnedDistance(track) {
  return track.offsetHeight - (window.innerHeight - NAV_HEIGHT)
}

/** Picks a product from the scroll position. Scrolling stays native: nothing is blocked or snapped. */
function useScrollIndex({ enabled, trackRef, count, onIndex }) {
  const onIndexRef = useRef(onIndex)
  onIndexRef.current = onIndex

  useEffect(() => {
    if (!enabled) return
    let last = -1
    const update = () => {
      const track = trackRef.current
      if (!track) return
      const progress = (NAV_HEIGHT - track.getBoundingClientRect().top) / pinnedDistance(track)
      const index = Math.min(count - 1, Math.max(0, Math.floor(progress * count)))
      if (index === last) return
      last = index
      onIndexRef.current(index)
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [enabled, trackRef, count])
}

function SolutionItem({ service, active, onSelect }) {
  const bodyId = `solution-${service.id}`
  return (
    <div className="relative border-b border-line">
      {active && (
        <motion.span
          layoutId="solution-indicator"
          className="absolute inset-y-3 left-0 hidden w-[3px] bg-fresh lg:block"
          transition={{ duration: 0.3, ease: premiumEase }}
          aria-hidden="true"
        />
      )}
      <button
        type="button"
        onClick={(event) => onSelect(service.id, event.currentTarget)}
        aria-expanded={active}
        aria-controls={`${bodyId} solution-panel`}
        className="flex w-full scroll-mt-24 items-center justify-between gap-4 py-4 text-left lg:pl-5 xl:py-5"
      >
        <span
          className={`block text-[22px] font-semibold leading-tight md:text-[26px] tracking-[-0.04em] transition-colors duration-200 xl:text-[34px] ${
            active ? 'text-forest' : 'text-forest hover:text-forest lg:text-muted/70'
          }`}
        >
          {service.title}
        </span>
        <ChevronDown
          className={`size-5 shrink-0 text-kredix transition-transform duration-300 lg:hidden ${active ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {/* Phones and tablets: details open under the name. Desktop shows them in the side panel. */}
      <div id={bodyId} className="lg:hidden">
        <AnimatePresence initial={false}>
          {active && (
            <motion.div
              key="body"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3, ease: premiumEase }}
              className="overflow-hidden"
            >
              <div className="grid gap-5 pb-7 pt-1 md:grid-cols-[260px_1fr] md:items-center md:gap-10">
                <SolutionIllustration id={service.id} className="mx-auto h-auto w-full max-w-[230px] md:max-w-none" />
                <div>
              <SolutionDetails service={service} />
              <dl className="mt-5 space-y-1.5 text-[14px]">
                {service.facts.map((fact) => (
                  <div key={fact.label} className="flex gap-2">
                    <dt className="shrink-0 text-muted">{fact.label}:</dt>
                    <dd className="font-semibold text-forest">{fact.value}</dd>
                  </div>
                ))}
              </dl>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

export default function Solutions() {
  const [activeId, setActiveId] = useState(services[0].id)
  const canPin = useCanPin()
  const reduce = useReducedMotion()
  const pinned = canPin && !reduce
  const trackRef = useRef(null)
  const active = services.find((s) => s.id === activeId) ?? services[0]

  useScrollIndex({
    enabled: pinned,
    trackRef,
    count: services.length,
    onIndex: (index) => setActiveId(services[index].id),
  })

  const handleClick = (id, button) => {
    // The accordion can close; the desktop side panel always shows a product.
    const isAccordion = !window.matchMedia('(min-width: 1024px)').matches
    if (isAccordion && id === activeId) {
      setActiveId(null)
      return
    }
    setActiveId(id)
    const track = trackRef.current
    if (!pinned || !track) {
      // Closing the item above can push this one under the menu. Bring it back once that settles.
      window.setTimeout(() => {
        if (button.getBoundingClientRect().top < NAV_HEIGHT) button.scrollIntoView({ block: 'start' })
      }, 350)
      return
    }
    // Move to this product's part of the pinned scroll. The pinned content does not visibly move.
    const index = services.findIndex((s) => s.id === id)
    const start = track.getBoundingClientRect().top + window.scrollY - NAV_HEIGHT
    const top = start + ((index + 0.5) / services.length) * pinnedDistance(track)
    window.scrollTo({ top, behavior: 'instant' })
  }

  return (
    <section id="solutions" className="relative scroll-mt-24 bg-pale pb-9 pt-12 md:pb-14 md:pt-20 lg:pb-16 lg:pt-32">
      <Container className="relative">
        <SectionHeading
          label="Our solutions"
          title="Six ways to finance what you need"
          description="Choose a product to see what it is for, with an example."
        />

        <div ref={trackRef} className={pinned ? 'mt-8 h-[calc(215svh-76px)]' : 'mt-8 md:mt-10 lg:mt-16'}>
        <div
          className={`grid gap-10 lg:grid-cols-12 lg:gap-12 ${
            pinned ? 'sticky top-[76px] h-[calc(100svh-76px)] content-center items-center' : 'lg:items-start'
          }`}
        >
          <div className="lg:col-span-5">
            <div className="border-t border-line">
              {services.map((service) => (
                <SolutionItem
                  key={service.id}
                  service={service}
                  active={service.id === activeId}
                  onSelect={handleClick}
                />
              ))}
            </div>
          </div>

          <div id="solution-panel" className="hidden min-w-0 lg:col-span-7 lg:block">
            <SolutionPanel service={active} />
          </div>
        </div>
        </div>
      </Container>
    </section>
  )
}
