import { motion } from 'framer-motion'
import Container from '../components/Container'
import Button from '../components/Button'
import KredixPhoneMockup from '../components/KredixPhoneMockup'
import { premiumEase, fadeUp, stagger, viewport } from '../lib/motion'
import { company } from '../data/navigation'

export default function FinalCTA() {
  return (
    <section id="contact" className="relative scroll-mt-24 overflow-hidden bg-cream pt-9 pb-12 md:pt-14 md:pb-20 lg:py-32">
      <Container className="relative">
        <motion.div
          className="relative overflow-hidden rounded-[24px] border border-line bg-white md:rounded-[40px]"
          initial={{ opacity: 0, y: 35 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={viewport}
          transition={{ duration: 0.9, ease: premiumEase }}
        >
          <div className="k-grid pointer-events-none absolute inset-0 opacity-50" aria-hidden="true" />
          <div className="relative grid md:min-h-[420px] md:grid-cols-[1.15fr_0.85fr] lg:min-h-[460px] lg:grid-cols-2">
            <motion.div
              className="flex flex-col justify-center p-6 md:p-10 lg:p-14"
              variants={stagger(0.1, 0.2)}
              initial="hidden"
              whileInView="show"
              viewport={viewport}
            >
              <motion.h2
                className="max-w-[460px] text-balance text-[clamp(29px,9vw,34px)] font-semibold leading-[1.02] tracking-[-0.045em] text-forest md:text-[44px] lg:text-[52px]"
                variants={fadeUp}
              >
                Ready to finance your next move?
              </motion.h2>
              <motion.p
                className="mt-5 max-w-[420px] text-[16px] leading-[1.6] text-muted md:text-[17px]"
                variants={fadeUp}
              >
                Talk to Kredix finance about Money Lending, Mortgage finance, Asset Finance, Finance Lease, Factoring or Pawnshop.
              </motion.p>
              <motion.div className="mt-7 flex flex-col gap-3 sm:flex-row md:flex-wrap" variants={fadeUp}>
                <Button href="/apply" variant="dark" size="lg">
                  Apply for loan
                </Button>
                <Button href={`mailto:${company.email}`} variant="white" size="lg">
                  Talk to Us
                </Button>
              </motion.div>
              <motion.p className="mt-6 text-[12.5px] text-muted" variants={fadeUp}>
                Applications are subject to assessment and applicable terms.
              </motion.p>
            </motion.div>

            <div className="relative hidden md:block lg:overflow-hidden">
              <motion.div
                className="absolute left-1/2 top-14 w-[240px] -translate-x-1/2 lg:w-[290px] lg:left-auto lg:right-[12%] lg:top-[56px] lg:translate-x-0"
                initial={{ opacity: 0, y: 90, rotate: 0 }}
                whileInView={{ opacity: 1, y: 0, rotate: -4 }}
                viewport={viewport}
                transition={{ duration: 1.1, ease: premiumEase, delay: 0.25 }}
              >
                <KredixPhoneMockup animateScreen={false} />
              </motion.div>
            </div>
          </div>
        </motion.div>
      </Container>
    </section>
  )
}
