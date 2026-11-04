import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import Container from '../components/Container'
import SectionHeading from '../components/SectionHeading'
import TestimonialCard from '../components/TestimonialCard'
import Reveal from '../components/Reveal'
import { testimonials } from '../data/testimonials'
import { EASE } from '../lib/motion'

const GAP = 20

export default function Testimonials() {
  const viewportRef = useRef(null)
  const trackRef = useRef(null)
  const [index, setIndex] = useState(0)
  const [maxDrag, setMaxDrag] = useState(0)
  const [cardStep, setCardStep] = useState(400)

  useEffect(() => {
    const measure = () => {
      if (!viewportRef.current || !trackRef.current) return
      const firstCard = trackRef.current.firstElementChild
      const step = firstCard ? firstCard.getBoundingClientRect().width + GAP : 400
      setCardStep(step)
      setMaxDrag(Math.max(0, trackRef.current.scrollWidth - viewportRef.current.clientWidth))
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])

  if (!testimonials.length) return null

  const maxIndex = Math.max(0, Math.ceil(maxDrag / cardStep))
  const x = -Math.min(index * cardStep, maxDrag)

  const onDragEnd = (_, info) => {
    const projected = -x - info.offset.x - info.velocity.x * 0.15
    const next = Math.round(projected / cardStep)
    setIndex(Math.min(maxIndex, Math.max(0, next)))
  }

  return (
    <section id="testimonials" className="scroll-mt-24 overflow-hidden bg-cream py-24 md:py-32 lg:py-40">
      <Container>
        <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
          <SectionHeading
            label="Testimonials"
            title="Built around the people we finance"
            align="left"
          />
          <Reveal className="flex gap-2">
            <button
              type="button"
              onClick={() => setIndex((i) => Math.max(0, i - 1))}
              disabled={index === 0}
              aria-label="Previous stories"
              className="inline-flex size-12 items-center justify-center rounded-full border border-line bg-white transition-colors hover:border-ink/30 disabled:opacity-40"
            >
              <ArrowLeft className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => setIndex((i) => Math.min(maxIndex, i + 1))}
              disabled={index >= maxIndex}
              aria-label="Next stories"
              className="inline-flex size-12 items-center justify-center rounded-full border border-line bg-white transition-colors hover:border-ink/30 disabled:opacity-40"
            >
              <ArrowRight className="size-4" />
            </button>
          </Reveal>
        </div>
      </Container>

      <Reveal className="mt-12" delay={0.1}>
        <Container>
          <div ref={viewportRef} className="overflow-visible">
            <motion.div
              ref={trackRef}
              className="flex cursor-grab items-stretch gap-5 active:cursor-grabbing"
              drag="x"
              dragConstraints={{ left: -maxDrag, right: 0 }}
              dragElastic={0.08}
              onDragEnd={onDragEnd}
              animate={{ x }}
              transition={{ duration: 0.6, ease: EASE }}
            >
              {testimonials.map((t) => (
                <TestimonialCard key={t.id} testimonial={t} />
              ))}
            </motion.div>
          </div>
        </Container>
      </Reveal>

      <Container>
        <p className="mt-8 text-[13px] text-muted">
          Stories shown are layout placeholders and will be replaced with verified customer
          testimonials.
        </p>
      </Container>
    </section>
  )
}
