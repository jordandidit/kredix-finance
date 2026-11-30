import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, animate, motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Check } from 'lucide-react'
import Container from '../components/Container'
import SectionHeading from '../components/SectionHeading'
import SolutionPanel from '../components/SolutionPanel'
import Reveal from '../components/Reveal'
import { services } from '../data/services'
import { premiumEase } from '../lib/motion'

function useDesktop() {
  const [desktop, setDesktop] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)')
    const update = () => setDesktop(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])
  return desktop
}

function itemCenter(el) {
  const r = el.getBoundingClientRect()
  return r.top + window.scrollY + r.height / 2
}

function scrollToCenter(el) {
  const nav = 76
  const viewMid = nav + (window.innerHeight - nav) / 2
  return Math.max(0, itemCenter(el) - viewMid)
}

function useSolutionSnap({ enabled, listRef, onIndex }) {
  const onIndexRef = useRef(onIndex)
  onIndexRef.current = onIndex

  useEffect(() => {
    if (!enabled) return

    let playback
    let animating = false
    let snapIndex = 0
    let cooldown = 0
    let released = false
    let pendingRelease = false

    const items = () => [...(listRef.current?.querySelectorAll('[data-solution-snap]') ?? [])]

    const snapTo = (index) => {
      const els = items()
      const el = els[index]
      if (!el) return
      snapIndex = index
      pendingRelease = false
      onIndexRef.current?.(index)
      playback?.stop()
      animating = true
      const from = window.scrollY
      const to = scrollToCenter(el)
      playback = animate(from, to, {
        duration: 0.72,
        ease: premiumEase,
        onUpdate: (v) => window.scrollTo({ top: v, left: 0, behavior: 'instant' }),
        onComplete: () => {
          animating = false
          if (pendingRelease) {
            released = true
            pendingRelease = false
            cooldown = 0
            return
          }
          cooldown = performance.now() + 90
        },
      })
    }

    const onWheel = (event) => {
      if (event.ctrlKey || event.shiftKey) return
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return

      const els = items()
      if (els.length < 2) return

      const viewMid = window.innerHeight * 0.5
      const first = els[0].getBoundingClientRect()
      const last = els[els.length - 1].getBoundingClientRect()
      const outside = first.top > viewMid + 72 || last.bottom < viewMid - 72

      if (outside) {
        released = false
        pendingRelease = false
        return
      }

      const down = event.deltaY > 0
      const lastIndex = els.length - 1

      if (released) {
        const reenterFromTop = down && first.top > viewMid - 48
        const reenterFromBottom = !down && last.bottom < viewMid + 48
        if (!reenterFromTop && !reenterFromBottom) return
        if (Math.abs(event.deltaY) < 10) return
        released = false
        event.preventDefault()
        snapTo(reenterFromTop ? 0 : lastIndex)
        return
      }

      if (animating) {
        if ((!down && snapIndex === 0) || (down && snapIndex === lastIndex)) {
          pendingRelease = true
        }
        event.preventDefault()
        return
      }

      if (performance.now() < cooldown) {
        if ((!down && snapIndex === 0) || (down && snapIndex === lastIndex)) {
          released = true
          return
        }
        event.preventDefault()
        return
      }

      if (Math.abs(event.deltaY) < 10) return

      let current = els.findIndex((el) => {
        const r = el.getBoundingClientRect()
        return r.top <= viewMid && r.bottom >= viewMid
      })

      if (current < 0) {
        let closest = 0
        let closestDist = Infinity
        els.forEach((el, i) => {
          const r = el.getBoundingClientRect()
          const dist = Math.abs(r.top + r.height / 2 - viewMid)
          if (dist < closestDist) {
            closestDist = dist
            closest = i
          }
        })
        const closestCenter = els[closest].getBoundingClientRect()
        const center = closestCenter.top + closestCenter.height / 2
        const toward = down === center > viewMid
        if (!toward) {
          released = true
          return
        }
        event.preventDefault()
        snapTo(closest)
        return
      }

      const next = down ? current + 1 : current - 1
      if (next < 0 || next > lastIndex) {
        released = true
        return
      }

      event.preventDefault()
      snapTo(next)
    }

    window.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      window.removeEventListener('wheel', onWheel)
      playback?.stop()
    }
  }, [enabled, listRef])
}

function SolutionItem({ service, active, onSelect, onScrollSelect, desktop }) {
  return (
    <motion.div
      data-solution-snap
      className="relative border-t border-line lg:flex lg:min-h-[48svh] lg:flex-col lg:justify-center lg:py-8"
      onViewportEnter={() => desktop && onScrollSelect(service.id)}
      viewport={{ margin: '-38% 0px -38% 0px', amount: 'some' }}
    >
      {active && (
        <motion.span
          layoutId="solution-indicator"
          className="absolute left-0 top-8 h-[calc(100%-64px)] w-[3px] rounded-full bg-fresh lg:top-[18%] lg:h-[64%]"
          transition={{ duration: 0.45, ease: premiumEase }}
          aria-hidden="true"
        />
      )}
      <button
        type="button"
        onClick={() => onSelect(service.id)}
        aria-pressed={active}
        className="w-full py-10 pl-8 pr-4 text-left transition-colors duration-300 lg:py-2"
      >
        <span className={`text-[12.5px] font-semibold tracking-[0.08em] ${active ? 'text-kredix' : 'text-muted/70'}`}>
          {service.number}
        </span>
        <span
          className={`mt-2 block text-[26px] font-semibold tracking-[-0.04em] transition-colors duration-300 md:text-[32px] ${
            active ? 'text-forest' : 'text-muted/60'
          }`}
        >
          {service.title}
        </span>

        <AnimatePresence initial={false}>
          {active && (
            <motion.div
              key="body"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.4, ease: premiumEase }}
              className="overflow-hidden"
            >
              <p className="mt-4 max-w-[420px] text-[15.5px] leading-[1.6] text-muted">{service.description}</p>
              <ul className="mt-5 space-y-2.5">
                {service.points.map((point) => (
                  <li key={point} className="flex items-center gap-2.5 text-[14px] text-forest/85">
                    <span className="inline-flex size-5 items-center justify-center rounded-full bg-mint text-kredix">
                      <Check className="size-3" aria-hidden="true" />
                    </span>
                    {point}
                  </li>
                ))}
              </ul>
              <span className="mt-6 inline-flex items-center gap-1.5 text-[14px] font-semibold text-kredix">
                Learn more
                <ArrowRight className="size-4" aria-hidden="true" />
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </button>
    </motion.div>
  )
}

export default function Solutions() {
  const [activeId, setActiveId] = useState(services[0].id)
  const desktop = useDesktop()
  const reduce = useReducedMotion()
  const listRef = useRef(null)
  const active = services.find((s) => s.id === activeId) ?? services[0]

  const lockUntil = useRef(0)
  const handleClick = (id) => {
    lockUntil.current = Date.now() + 900
    setActiveId(id)
    if (!desktop || reduce) return
    const els = listRef.current?.querySelectorAll('[data-solution-snap]')
    const index = services.findIndex((s) => s.id === id)
    const el = els?.[index]
    if (!el) return
    const to = scrollToCenter(el)
    animate(window.scrollY, to, {
      duration: 0.72,
      ease: premiumEase,
      onUpdate: (v) => window.scrollTo({ top: v, left: 0, behavior: 'instant' }),
    })
  }
  const handleScrollSelect = (id) => {
    if (Date.now() < lockUntil.current) return
    setActiveId(id)
  }

  useSolutionSnap({
    enabled: desktop && !reduce,
    listRef,
    onIndex: (index) => {
      lockUntil.current = Date.now() + 800
      setActiveId(services[index].id)
    },
  })

  return (
    <section id="solutions" className="relative scroll-mt-24 bg-pale pb-24 pt-24 md:pb-32 md:pt-28 lg:pb-28 lg:pt-32">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px]"
        style={{
          background: 'radial-gradient(ellipse 60% 55% at 50% 0%, rgba(140,245,168,0.22), transparent 70%)',
        }}
        aria-hidden="true"
      />

      <Container className="relative">
        <SectionHeading
          label="Our solutions"
          title={
            <>
              One financial partner.
              <br className="hidden md:block" /> Three ways forward.
            </>
          }
          description="Financing designed for the things that matter most."
        />

        <div className="mt-16 grid gap-10 lg:mt-20 lg:grid-cols-12 lg:gap-12">
          <Reveal className="lg:hidden">
            <div className="k-hide-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:px-0" role="tablist" aria-label="Solutions">
              {services.map((service) => {
                const isActive = service.id === activeId
                return (
                  <button
                    key={service.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveId(service.id)}
                    className={`shrink-0 rounded-full px-3.5 py-2.5 text-[13px] font-semibold transition-colors ${
                      isActive ? 'bg-forest text-white' : 'border border-line bg-white text-forest/70'
                    }`}
                  >
                    {service.title}
                  </button>
                )
              })}
            </div>
          </Reveal>

          <div className="hidden lg:col-span-5 lg:block">
            <div ref={listRef} className="border-b border-line lg:pb-[56svh]">
              {services.map((service) => (
                <SolutionItem
                  key={service.id}
                  service={service}
                  active={service.id === activeId}
                  onSelect={handleClick}
                  onScrollSelect={handleScrollSelect}
                  desktop={desktop}
                />
              ))}
            </div>
          </div>

          <div className="min-w-0 lg:col-span-7">
            <div className="min-w-0 lg:sticky lg:top-[max(5.75rem,calc(50svh-16.5rem))] lg:z-10">
              <motion.div
                className="w-full min-w-0 max-w-full"
                initial={{ opacity: 0, y: 40 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.9, ease: premiumEase }}
              >
                <SolutionPanel service={active} />

                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={active.id}
                    className="mt-6 lg:hidden"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.4, ease: premiumEase }}
                  >
                    <p className="text-[15.5px] leading-[1.6] text-muted">{active.description}</p>
                    <ul className="mt-4 flex flex-wrap gap-2">
                      {active.points.map((point) => (
                        <li key={point} className="rounded-full bg-mint px-3 py-1.5 text-[12.5px] font-medium text-kredix">
                          {point}
                        </li>
                      ))}
                    </ul>
                  </motion.div>
                </AnimatePresence>
              </motion.div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}
