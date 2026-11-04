import { motion } from 'framer-motion'
import Container from '../components/Container'
import SectionHeading from '../components/SectionHeading'
import { steps } from '../data/services'
import { premiumEase, viewport } from '../lib/motion'

const LINE_DURATION = 1.4
const STEP_DELAY = 0.25

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="relative scroll-mt-24 overflow-hidden bg-cream py-24 md:py-32 lg:py-40">
      {/* Glow transition from the dark section above */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[360px]"
        style={{
          background: 'radial-gradient(ellipse 70% 60% at 50% 0%, rgba(140,245,168,0.28), transparent 70%)',
        }}
        aria-hidden="true"
      />

      <Container className="relative">
        <SectionHeading
          label="How it works"
          title={
            <>
              From idea to financing
              <br className="hidden md:block" /> without the complexity.
            </>
          }
        />

        <motion.div
          className="relative mt-14 lg:mt-20"
          variants={{
            hidden: {},
            show: { transition: { staggerChildren: 0.18, delayChildren: 0.15 } },
          }}
          initial="hidden"
          whileInView="show"
          viewport={viewport}
        >
          {/* Animated connecting line */}
          <div className="pointer-events-none absolute left-0 right-0 top-[104px] hidden h-px bg-line md:block" aria-hidden="true">
            <motion.div
              className="h-full origin-left bg-gradient-to-r from-kredix via-fresh to-bright"
              variants={{ hidden: { scaleX: 0 }, show: { scaleX: 1 } }}
              transition={{ duration: LINE_DURATION, ease: premiumEase, delay: 0.15 }}
            />
          </div>

          <ol className="grid gap-10 md:grid-cols-2 md:gap-8 lg:grid-cols-4">
            {steps.map((step, i) => (
              <motion.li
                key={step.number}
                className="relative md:pr-6"
                variants={{
                  hidden: { opacity: 0, y: 30 },
                  show: { opacity: 1, y: 0 },
                }}
                transition={{ duration: 0.8, ease: premiumEase }}
              >
                <div className="flex items-center gap-5 md:block">
                  <span className="block text-[56px] font-semibold leading-none tracking-[-0.05em] text-kredix/25 md:h-[92px] md:text-[80px]">
                    {step.number}
                  </span>
                  <span className="relative hidden h-6 items-center md:flex" aria-hidden="true">
                    <motion.span
                      className="size-3 rounded-full bg-forest ring-4 ring-cream"
                      variants={{
                        hidden: { scale: 0.4, backgroundColor: '#D6E8DD' },
                        show: { scale: 1, backgroundColor: '#0F6B4F' },
                      }}
                      transition={{ duration: 0.5, ease: premiumEase, delay: 0.3 + i * STEP_DELAY }}
                    />
                    <motion.span
                      className="absolute left-1/2 top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-fresh"
                      variants={{ hidden: { scale: 1, opacity: 0 }, show: { scale: 3.2, opacity: [0, 0.35, 0] } }}
                      transition={{ duration: 1.1, ease: 'easeOut', delay: 0.35 + i * STEP_DELAY }}
                    />
                  </span>
                </div>
                <h3 className="mt-5 text-[20px] font-semibold tracking-[-0.03em] text-forest md:mt-6 md:text-[22px]">
                  {step.title}
                </h3>
                <p className="mt-2 max-w-[280px] text-[15px] leading-[1.6] text-muted">{step.description}</p>
              </motion.li>
            ))}
          </ol>
        </motion.div>
      </Container>
    </section>
  )
}
