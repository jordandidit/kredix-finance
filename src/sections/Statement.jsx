import { motion } from 'framer-motion'
import Container from '../components/Container'
import Button from '../components/Button'
import SectionLabel from '../components/SectionLabel'
import DashboardPanel from '../components/DashboardPanel'
import MaskedHeading from '../components/motion/MaskedHeading'
import { fadeUp, premiumEase, stagger, viewport } from '../lib/motion'

export default function Statement() {
  return (
    <section id="statement" className="relative overflow-hidden bg-cream pt-8 md:pt-12 lg:pt-16">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[280px]"
        style={{
          background: 'radial-gradient(ellipse 70% 80% at 50% 0%, rgba(140,245,168,0.28), transparent 72%)',
        }}
        aria-hidden="true"
      />
      <Container>
        <motion.div
          className="mx-auto flex max-w-[1050px] flex-col items-center text-center"
          variants={stagger(0.1)}
          initial="hidden"
          whileInView="show"
          viewport={viewport}
        >
          <motion.div variants={fadeUp}>
            <SectionLabel pill>Finance, simplified</SectionLabel>
          </motion.div>

          <MaskedHeading
            as="h2"
            inView
            lines={['Kredix finance makes', 'financing simpler, clearer', 'and built around you.']}
            className="mt-8 text-[38px] font-semibold leading-[1] tracking-[-0.05em] text-forest md:text-[58px] lg:text-[74px]"
          />

          <motion.p
            className="mt-8 max-w-[640px] text-[17px] leading-[1.6] text-muted md:text-[19px]"
            variants={fadeUp}
          >
            Whether you're buying a home, investing in equipment or managing an important
            financial need, Kredix finance brings your financing journey into one clear experience.
          </motion.p>

          <motion.div className="mt-10 flex flex-col gap-3 sm:flex-row" variants={fadeUp}>
            <Button href="#solutions" variant="dark" size="lg">
              Explore Solutions
            </Button>
            <Button href="/apply" variant="green" size="lg" arrow>
              Start an Application
            </Button>
          </motion.div>
        </motion.div>
      </Container>

      {/* Device emerging from a soft green glow */}
      <div className="relative mt-14 h-[340px] overflow-hidden md:mt-20 md:h-[440px] lg:h-[520px]">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: [
              'radial-gradient(ellipse 46% 62% at 50% 42%, rgba(67,209,122,0.55), rgba(67,209,122,0) 70%)',
              'radial-gradient(ellipse 30% 55% at 26% 55%, rgba(221,251,114,0.6), rgba(221,251,114,0) 70%)',
              'radial-gradient(ellipse 36% 60% at 76% 48%, rgba(140,245,168,0.85), rgba(140,245,168,0) 70%)',
              'radial-gradient(ellipse 90% 90% at 50% 60%, rgba(221,251,231,1), rgba(241,251,244,0) 85%)',
            ].join(', '),
          }}
          aria-hidden="true"
        />
        <div className="k-grid pointer-events-none absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_60%_80%_at_50%_100%,#000,transparent)]" aria-hidden="true" />

        <Container className="relative h-full">
          <motion.div
            className="absolute inset-x-0 top-[36px] mx-auto w-[min(960px,100%)] md:top-[56px]"
            initial={{ opacity: 0, y: 120 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.05 }}
            transition={{ duration: 1.2, ease: premiumEase }}
          >
            <DashboardPanel />
          </motion.div>
        </Container>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-pale" aria-hidden="true" />
      </div>
    </section>
  )
}
