import { useRef } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { Check, Car, CalendarDays } from 'lucide-react'
import Container from '../components/Container'
import Button from '../components/Button'
import SectionLabel from '../components/SectionLabel'
import KredixPhoneMockup from '../components/KredixPhoneMockup'
import FloatingCard from '../components/FloatingCard'
import RingProgress from '../components/RingProgress'
import MaskedHeading from '../components/motion/MaskedHeading'
import { ParallaxLayer, useMouseParallax } from '../components/motion/Parallax'
import { heroDemo } from '../data/demo'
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

export default function Hero() {
  const sectionRef = useRef(null)
  const reduce = useReducedMotion()
  const parallax = useMouseParallax(sectionRef)

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  })

  const phoneY = useTransform(scrollYProgress, [0, 1], [0, 320])
  const glowOpacity = useTransform(scrollYProgress, [0, 0.7], [1, 0])
  const glowScale = useTransform(scrollYProgress, [0, 1], [1, 1.22])
  const leftDrift = useTransform(scrollYProgress, [0, 1], [0, -140])
  const rightDrift = useTransform(scrollYProgress, [0, 1], [0, 140])
  const cardsOpacity = useTransform(scrollYProgress, [0, 0.5], [1, 0])
  const textY = useTransform(scrollYProgress, [0, 0.55], [0, -80])
  const textOpacity = useTransform(scrollYProgress, [0, 0.42], [1, 0])

  const scrollStyle = (styles) => (reduce ? {} : styles)

  return (
    <section
      id="top"
      ref={sectionRef}
      className="relative flex min-h-[115svh] flex-col overflow-hidden bg-cream pt-[92px] md:min-h-[1100px] md:pt-[100px] lg:min-h-[1320px] lg:pt-[108px]"
    >
      {/* LAYER 1 — atmospheric glow */}
      <motion.div
        className="pointer-events-none absolute inset-0"
        style={scrollStyle({ opacity: glowOpacity, scale: glowScale })}
      >
        <ParallaxLayer parallax={parallax} depth={4} className="absolute inset-0">
          <motion.div
            className="absolute inset-0"
            style={{
              background: [
                'radial-gradient(ellipse 70% 58% at 50% 62%, rgba(140,245,168,0.92), rgba(140,245,168,0) 68%)',
                'radial-gradient(ellipse 48% 46% at 28% 58%, rgba(221,251,114,0.72), rgba(221,251,114,0) 70%)',
                'radial-gradient(ellipse 50% 50% at 74% 60%, rgba(67,209,122,0.7), rgba(67,209,122,0) 70%)',
                'radial-gradient(ellipse 90% 70% at 50% 78%, rgba(221,251,231,1), rgba(250,250,246,0) 78%)',
              ].join(', '),
              transformOrigin: '50% 65%',
            }}
            initial={{ opacity: 0, scale: 0.86 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.6, ease: premiumEase, delay: heroTimeline.glow }}
          />
        </ParallaxLayer>
      </motion.div>

      {/* LAYER 2 — spatial rings */}
      <ParallaxLayer parallax={parallax} depth={3} className="pointer-events-none absolute inset-0">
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
              className="mt-5 text-[clamp(40px,6.4vw,100px)] font-semibold leading-[1.08] tracking-[-0.055em] text-forest md:mt-6"
            />

            <motion.p
              className="mt-5 max-w-[540px] text-[15px] leading-[1.55] text-muted md:mt-6 md:text-[18px]"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: premiumEase, delay: heroTimeline.copy }}
            >
              Money Lending, Mortgage finance, Asset Finance, Finance Lease, Factoring and
              Pawnshop — financing designed around real ambitions.
            </motion.p>

            <motion.div
              className="mt-7 flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: premiumEase, delay: heroTimeline.buttons }}
            >
              <Button href="/apply" variant="green" size="lg" className="w-full sm:w-auto">
                Get started
              </Button>
              <Button href="#solutions" variant="dark" size="lg" className="w-full sm:w-auto">
                Explore Solutions
              </Button>
            </motion.div>
          </div>
        </Container>
      </motion.div>

      {/* Stage — phone + orbiting cards. Tall enough that the device continues below the first viewport. */}
      <div className="relative z-10 mt-10 flex min-h-[560px] flex-1 md:mt-10 md:min-h-[600px] lg:mt-8 lg:min-h-[680px]">
        <div className="relative mx-auto w-full max-w-[1440px] flex-1 px-2 md:px-6">
          {/* LAYER 3 — left cards */}
          <motion.div className="absolute inset-0 max-md:z-20" style={scrollStyle({ x: leftDrift, opacity: cardsOpacity })}>
            <FloatingCard
              className="left-[-6px] top-[210px] w-[132px] md:left-[6%] md:top-[10%] md:w-[176px] lg:left-[max(12px,calc(50%-430px))] lg:top-[12%] lg:w-[196px]"
              rotate={-5}
              from={{ x: -140, y: -50, rotate: -12, scale: 0.88 }}
              delay={heroTimeline.cards[0]}
              floatDuration={6.5}
              parallax={parallax}
              depth={12}
            >
              <CardTitle>Available Credit</CardTitle>
              <CardValue>{heroDemo.availableCredit}</CardValue>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-mint">
                <div className="h-full rounded-full bg-fresh" style={{ width: `${heroDemo.availableCreditUsed}%` }} />
              </div>
              <p className="mt-1.5 text-[10.5px] text-muted">{heroDemo.availableCreditUsed}% utilised · DEMO</p>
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
                <CardTitle>Next Payment</CardTitle>
                <CalendarDays className="size-3.5 text-kredix" aria-hidden="true" />
              </div>
              <CardValue>{heroDemo.nextPayment}</CardValue>
              <p className="mt-1 text-[11px] font-medium text-kredix">{heroDemo.nextPaymentDueLong}</p>
            </FloatingCard>

            <motion.div
              className="pointer-events-none absolute bottom-[16%] left-[max(16px,calc(50%-400px))] hidden items-center gap-2 rounded-full border border-fresh/30 bg-white/80 px-3 py-1.5 text-[11px] font-medium text-kredix backdrop-blur lg:flex"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: premiumEase, delay: 1.3 }}
            >
              <span className="size-1.5 rounded-full bg-fresh" />
              Eligibility check complete
            </motion.div>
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
          <motion.div className="absolute inset-0 max-md:z-20" style={scrollStyle({ x: rightDrift, opacity: cardsOpacity })}>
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
              <CardTitle>Application</CardTitle>
              <CardValue className="text-[14.5px] md:text-[16px]">{heroDemo.applicationProduct}</CardValue>
              <span className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-mint px-2.5 py-1 text-[10.5px] font-semibold text-kredix">
                <Check className="size-3" aria-hidden="true" />
                {heroDemo.applicationStatus}
              </span>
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
              <div className="flex items-center gap-3">
                <RingProgress value={heroDemo.repaymentProgress} size={52} stroke={6} label={`${heroDemo.repaymentProgress}%`} />
                <div>
                  <CardTitle>Repayment Progress</CardTitle>
                  <p className="mt-0.5 text-[11px] font-medium text-kredix">On schedule</p>
                </div>
              </div>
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
                <CardTitle>Asset Finance</CardTitle>
                <Car className="size-3.5 text-kredix" aria-hidden="true" />
              </div>
              <CardValue className="text-[15px]">{heroDemo.assetProduct}</CardValue>
              <p className="mt-1 text-[11px] text-muted">{heroDemo.assetTerm}</p>
            </FloatingCard>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
