import { motion } from 'framer-motion'
import Container from '../components/Container'
import SectionHeading from '../components/SectionHeading'
import { documentsToPrepare, steps } from '../data/services'
import { premiumEase, viewport } from '../lib/motion'

const LINE_DURATION = 1.4
const STEP_DELAY = 0.25

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="relative scroll-mt-24 overflow-hidden bg-cream py-9 md:py-14 lg:py-32">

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
          className="relative mt-10 lg:mt-20"
          variants={{
            hidden: {},
            show: { transition: { staggerChildren: 0.18, delayChildren: 0.15 } },
          }}
          initial="hidden"
          whileInView="show"
          viewport={viewport}
        >
          {/* Animated connecting line */}
          <div className="pointer-events-none absolute left-0 right-0 top-[104px] hidden h-px bg-line lg:block" aria-hidden="true">
            <motion.div
              className="h-full origin-left bg-gradient-to-r from-kredix via-fresh to-bright"
              variants={{ hidden: { scaleX: 0 }, show: { scaleX: 1 } }}
              transition={{ duration: LINE_DURATION, ease: premiumEase, delay: 0.15 }}
            />
          </div>

          <ol className="grid gap-7 md:grid-cols-2 md:gap-x-10 md:gap-y-9 lg:gap-8 lg:grid-cols-4">
            {steps.map((step, i) => (
              <motion.li
                key={step.number}
                className="relative grid grid-cols-[52px_1fr] grid-rows-[auto_1fr] lg:block lg:pr-6"
                variants={{
                  hidden: { opacity: 0, y: 30 },
                  show: { opacity: 1, y: 0 },
                }}
                transition={{ duration: 0.8, ease: premiumEase }}
              >
                <div className="row-span-2 lg:block">
                  <span className="block text-[30px] font-semibold leading-none tracking-[-0.05em] text-kredix/45 lg:h-[92px] lg:text-[80px] lg:text-kredix/25">
                    {step.number}
                  </span>
                  <span className="relative hidden h-6 items-center lg:flex" aria-hidden="true">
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
                <h3 className="text-[19px] font-semibold tracking-[-0.03em] text-forest lg:mt-6 lg:text-[22px]">
                  {step.title}
                </h3>
                <p className="col-start-2 mt-1.5 max-w-[420px] lg:mt-2 lg:max-w-[280px] text-[15px] leading-[1.6] text-muted">{step.description}</p>
              </motion.li>
            ))}
          </ol>
        </motion.div>

        <div className="mt-10 rounded-[20px] border border-line bg-white p-5 md:p-8 lg:mt-16">
          <h3 className="text-[20px] font-semibold tracking-[-0.03em] text-forest">Documents to prepare</h3>
          <ul className="mt-2 divide-y divide-line sm:mt-4 sm:flex sm:flex-wrap sm:gap-2 sm:divide-y-0">
            {documentsToPrepare.map((label) => (
              <li key={label} className="py-2.5 text-[15px] text-ink sm:rounded-full sm:border sm:border-line sm:px-4 sm:py-2 sm:text-[14px]">
                {label}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[14px] text-muted">
            Some products need more, such as a supplier quotation or business papers.
          </p>
        </div>
      </Container>
    </section>
  )
}
