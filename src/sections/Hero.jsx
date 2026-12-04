import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { Car, CalendarDays, FileText, FolderOpen, Home } from 'lucide-react'
import Container from '../components/Container'
import Button from '../components/Button'
import SectionLabel from '../components/SectionLabel'
import KredixPhoneMockup from '../components/KredixPhoneMockup'
import FloatingCard from '../components/FloatingCard'
import MaskedHeading from '../components/motion/MaskedHeading'
import { ParallaxLayer, useMouseParallax } from '../components/motion/Parallax'
import { heroTimeline, premiumEase } from '../lib/motion'

const rings = [
  { size: 920, opacity: 0.16 },
  { size: 1380, opacity: 0.11 },
  { size: 1880, opacity: 0.08 },
  { size: 2480, opacity: 0.05 },
]

function CardTitle({ children }) {
  return <p className="text-[11.5px] font-medium text-muted">{children}</p>
}

function CardValue({ children, className = '' }) {
  return (
    <p className={`mt-1 text-[16px] font-semibold tracking-[-0.03em] text-forest md:text-[18px] ${className}`}>
      {children}
    </p>
  )
}

/** Scroll movement needs room around the phone, so it runs on wide screens only. */
function useIsWide() {
  const [wide, setWide] = useState(() => window.matchMedia('(min-width: 1024px)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)')
    const update = () => setWide(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])
  return wide
}

export default function Hero() {
  const sectionRef = useRef(null)
  const reduce = useReducedMotion()
  const wide = useIsWide()
  const parallax = useMouseParallax(sectionRef)

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  })

  const phoneY = useTransform(scrollYProgress, [0, 1], [0, 320])
  const leftDrift = useTransform(scrollYProgress, [0, 1], [0, -140])
  const rightDrift = useTransform(scrollYProgress, [0, 1], [0, 140])
  const cardsOpacity = useTransform(scrollYProgress, [0, 0.5], [1, 0])
  const textY = useTransform(scrollYProgress, [0, 0.55], [0, -80])
  const textOpacity = useTransform(scrollYProgress, [0, 0.42], [1, 0])

  const scrollStyle = (styles) => (wide && !reduce ? styles : { x: 0, y: 0, opacity: 1 })

  return (
    <section
      id="top"
      ref={sectionRef}
      className="relative flex flex-col overflow-hidden bg-cream pt-[88px] md:pt-[100px] max-lg:[@media(max-height:500px)]:pt-[84px] lg:min-h-[1320px] lg:pt-[108px]"
    >
      {/* LAYER 2 — spatial rings */}
      <ParallaxLayer parallax={parallax} depth={3} className="pointer-events-none absolute inset-0 hidden lg:block">
        <motion.div
          className="absolute left-1/2 top-[64%]"
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.8, ease: premiumEase, delay: 0.28 }}
          aria-hidden="true"
        >
          {rings.map((ring) => (
            <span
              key={ring.size}
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-kredix"
              style={{ width: ring.size, height: ring.size, opacity: ring.opacity }}
            />
          ))}
        </motion.div>
      </ParallaxLayer>

      {/* Copy — sits in the glow, phone rises into it */}
      <motion.div className="relative z-20" style={scrollStyle({ y: textY, opacity: textOpacity })}>
        <Container>
          <div className="mx-auto flex max-w-[1080px] flex-col items-center text-center">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: premiumEase, delay: heroTimeline.label }}
            >
              <SectionLabel pill>Kredix finance</SectionLabel>
            </motion.div>

            <MaskedHeading
              lines={['Financing your', 'way forward.']}
              delay={heroTimeline.heading}
              className="mt-5 text-balance text-[clamp(40px,11vw,56px)] max-lg:[@media(max-height:500px)]:mt-3 max-lg:[@media(max-height:500px)]:text-[40px] lg:text-[clamp(64px,6.4vw,100px)] font-semibold leading-[1.08] tracking-[-0.055em] text-forest md:mt-6"
            />

            <motion.p
              className="mt-5 max-w-[540px] text-balance max-lg:[@media(max-height:500px)]:mt-3 text-[15px] leading-[1.55] text-muted md:mt-6 md:text-[18px]"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: premiumEase, delay: heroTimeline.copy }}
            >
              Money Lending, Mortgage finance, Asset Finance, Finance Lease, Factoring and
              Pawnshop — financing designed around real ambitions.
            </motion.p>

            <motion.div
              className="mt-7 flex w-full max-lg:[@media(max-height:500px)]:mt-4 items-center justify-center gap-3 max-[359px]:flex-col sm:w-auto"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: premiumEase, delay: heroTimeline.buttons }}
            >
              <Button href="/apply" variant="green" size="lg" className="w-full max-sm:h-12 max-sm:shrink max-sm:px-3 sm:w-auto">
                Apply for loan
              </Button>
              <Button href="#solutions" variant="dark" size="lg" className="w-full max-sm:h-12 max-sm:shrink max-sm:px-3 sm:w-auto">
                Explore Solutions
              </Button>
            </motion.div>
          </div>
        </Container>
      </motion.div>

      {/* Stage — phone + orbiting cards. Tall enough that the device continues below the first viewport. */}
      <div className="relative z-10 mt-8 flex min-h-[400px] flex-1 md:mt-10 md:min-h-[520px] lg:mt-8 lg:min-h-[680px]">
        <div className="relative mx-auto w-full max-w-[1440px] flex-1 px-2 md:px-6">
          {/* LAYER 3 — left cards */}
          <motion.div className="absolute inset-0 hidden lg:block" style={scrollStyle({ x: leftDrift, opacity: cardsOpacity })}>
            <FloatingCard
              className="left-[-6px] top-[210px] w-[132px] md:left-[6%] md:top-[10%] md:w-[176px] lg:left-[max(12px,calc(50%-430px))] lg:top-[12%] lg:w-[196px]"
              rotate={-5}
              from={{ x: -140, y: -50, rotate: -12, scale: 0.88 }}
              delay={heroTimeline.cards[0]}
              floatDuration={6.5}
              parallax={parallax}
              depth={12}
            >
              <div className="flex items-center justify-between">
                <CardTitle>Apply</CardTitle>
                <FileText className="size-3.5 text-kredix" aria-hidden="true" />
              </div>
              <CardValue>Online</CardValue>
            </FloatingCard>

            <FloatingCard
              className="hidden md:block md:left-[8%] md:top-[50%] md:w-[170px] lg:left-[max(12px,calc(50%-450px))] lg:top-[48%] lg:w-[188px]"
              rotate={-7}
              from={{ x: -160, y: 100, rotate: -14, scale: 0.9 }}
              delay={heroTimeline.cards[2]}
              floatDuration={7.5}
              floatDelay={0.6}
              parallax={parallax}
              depth={8}
              tone="mint"
            >
              <div className="flex items-center justify-between">
                <CardTitle>Repayments</CardTitle>
                <CalendarDays className="size-3.5 text-kredix" aria-hidden="true" />
              </div>
              <CardValue>See your schedule</CardValue>
            </FloatingCard>

          </motion.div>

          {/* LAYER 4 — phone (central visual anchor) */}
          <motion.div
            className="absolute left-1/2 top-[8px] -translate-x-1/2 md:top-[12px]"
            style={scrollStyle({ y: phoneY })}
          >
            <ParallaxLayer parallax={parallax} depth={4} style={{ perspective: 1600 }}>
              <motion.div
                className="will-change-transform"
                initial={{ opacity: 0, y: 280, scale: 0.82, rotateX: 5 }}
                animate={
                  reduce
                    ? { opacity: 1, y: 0, scale: 1, rotateX: 0 }
                    : { opacity: 1, y: [280, -12, 0], scale: 1, rotateX: 0 }
                }
                transition={{
                  duration: 1.35,
                  ease: premiumEase,
                  delay: heroTimeline.phone,
                  y: { duration: 1.35, ease: premiumEase, delay: heroTimeline.phone, times: [0, 0.82, 1] },
                }}
              >
                {/* Hand-holding-phone asset can wrap this mockup later. */}
                <KredixPhoneMockup className="w-[min(68vw,268px)] md:w-[300px] lg:w-[322px]" />
              </motion.div>
            </ParallaxLayer>
          </motion.div>

          {/* LAYER 3 — right cards */}
          <motion.div className="absolute inset-0 hidden lg:block" style={scrollStyle({ x: rightDrift, opacity: cardsOpacity })}>
            <FloatingCard
              className="right-[-6px] top-[-8px] w-[142px] md:right-[6%] md:top-[6%] md:w-[176px] lg:right-[max(12px,calc(50%-430px))] lg:w-[196px]"
              rotate={5}
              from={{ x: 150, y: -80, rotate: 14, scale: 0.9 }}
              delay={heroTimeline.cards[1]}
              floatDuration={7}
              floatDelay={0.3}
              parallax={parallax}
              depth={13}
            >
              <div className="flex items-center justify-between">
                <CardTitle>Property</CardTitle>
                <Home className="size-3.5 text-kredix" aria-hidden="true" />
              </div>
              <CardValue>Mortgage finance</CardValue>
            </FloatingCard>

            <FloatingCard
              className="right-[-8px] top-[380px] w-[148px] md:right-[8%] md:top-[52%] md:w-[176px] lg:right-[max(12px,calc(50%-450px))] lg:top-[50%] lg:w-[188px]"
              rotate={6}
              from={{ x: 170, y: 120, rotate: 12, scale: 0.9 }}
              delay={heroTimeline.cards[3]}
              floatDuration={5.5}
              floatDelay={0.9}
              parallax={parallax}
              depth={9}
            >
              <div className="flex items-center justify-between">
                <CardTitle>Documents</CardTitle>
                <FolderOpen className="size-3.5 text-kredix" aria-hidden="true" />
              </div>
              <CardValue>Upload online</CardValue>
            </FloatingCard>

            <FloatingCard
              className="hidden xl:block xl:right-[max(24px,calc(50%-540px))] xl:top-[30%] xl:w-[176px]"
              rotate={-3}
              from={{ x: 120, y: 30, rotate: -9, scale: 0.9 }}
              delay={heroTimeline.cards[4]}
              floatDuration={8}
              floatDelay={1.2}
              parallax={parallax}
              depth={6}
              tone="mint"
            >
              <div className="flex items-center justify-between">
                <CardTitle>Vehicles and equipment</CardTitle>
                <Car className="size-3.5 text-kredix" aria-hidden="true" />
              </div>
              <CardValue className="text-[15px]">Asset Finance</CardValue>
            </FloatingCard>
          </motion.div>
        </div>
      </div>
      {/* Small screens: fade the cropped phone into the page */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-28 bg-gradient-to-t from-white to-transparent lg:hidden" aria-hidden="true" />
    </section>
  )
}
