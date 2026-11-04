import { motion } from 'framer-motion'
import Container from '../components/Container'
import Button from '../components/Button'
import KredixPhoneMockup from '../components/KredixPhoneMockup'
import { premiumEase, fadeUp, stagger, viewport } from '../lib/motion'
import { company } from '../data/navigation'

export default function FinalCTA() {
  return (
    <section id="contact" className="relative scroll-mt-24 overflow-hidden bg-cream py-24 md:py-32 lg:py-40">
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[420px]"
        style={{
          background: 'radial-gradient(ellipse 60% 60% at 50% 100%, rgba(140,245,168,0.3), transparent 70%)',
        }}
        aria-hidden="true"
      />
      <Container className="relative">
        <motion.div
          className="relative overflow-hidden rounded-[32px] md:rounded-[40px]"
          style={{
            background: [
              'radial-gradient(ellipse 50% 70% at 85% 20%, rgba(255,255,255,0.45), transparent 70%)',
              'radial-gradient(ellipse 60% 80% at 20% 100%, rgba(67,209,122,0.55), transparent 70%)',
              'linear-gradient(135deg, #DDFBE7 0%, #8CF5A8 60%, #43D17A 100%)',
            ].join(', '),
          }}
          initial={{ opacity: 0, y: 35 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={viewport}
          transition={{ duration: 0.9, ease: premiumEase }}
        >
          <div className="k-grid pointer-events-none absolute inset-0 opacity-50" aria-hidden="true" />
          <div className="relative grid lg:min-h-[460px] lg:grid-cols-2">
            <motion.div
              className="flex flex-col justify-center p-8 md:p-12 lg:p-14"
              variants={stagger(0.1, 0.2)}
              initial="hidden"
              whileInView="show"
              viewport={viewport}
            >
              <motion.h2
                className="max-w-[460px] text-[34px] font-semibold leading-[1.02] tracking-[-0.045em] text-forest md:text-[44px] lg:text-[52px]"
                variants={fadeUp}
              >
                Ready to finance your next move?
              </motion.h2>
              <motion.p
                className="mt-5 max-w-[420px] text-[16px] leading-[1.6] text-forest/75 md:text-[17px]"
                variants={fadeUp}
              >
                Talk to Kredix finance about Money Lending, Mortgage finance, Asset Finance, Finance Lease, Factoring or Pawnshop.
              </motion.p>
              <motion.div className="mt-8 flex flex-col gap-3 sm:flex-row" variants={fadeUp}>
                <Button href="/apply" variant="dark" size="lg">
                  Get started
                </Button>
                <Button href={`mailto:${company.email}`} variant="light" size="lg">
                  Talk to Us
                </Button>
              </motion.div>
              <motion.p className="mt-6 text-[12.5px] text-forest/60" variants={fadeUp}>
                Applications are subject to assessment and applicable terms.
              </motion.p>
            </motion.div>

            <div className="relative h-[320px] overflow-hidden md:h-[380px] lg:h-auto">
              <motion.div
                className="absolute left-1/2 top-10 w-[260px] -translate-x-1/2 md:w-[290px] lg:left-auto lg:right-[12%] lg:top-[56px] lg:translate-x-0"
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
