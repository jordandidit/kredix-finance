import { motion } from 'framer-motion'
import Container from '../components/Container'
import SectionHeading from '../components/SectionHeading'
import BenefitCard from '../components/BenefitCard'
import { benefits } from '../data/services'
import { stagger, viewportGrid } from '../lib/motion'

export default function Benefits() {
  return (
    <section id="benefits" className="scroll-mt-24 bg-cream py-24 md:py-32 lg:py-40">
      <Container>
        <SectionHeading
          label="Benefits"
          title="Finance that creates possibilities"
          description="From purchasing property to growing a business, Kredix finance helps turn financial plans into real opportunities."
        />

        <motion.div
          className="mt-14 grid gap-5 md:grid-cols-3 lg:mt-16 lg:gap-6"
          variants={stagger(0.12)}
          initial="hidden"
          whileInView="show"
          viewport={viewportGrid}
        >
          {benefits.map((benefit) => (
            <BenefitCard key={benefit.id} benefit={benefit} />
          ))}
        </motion.div>
      </Container>
    </section>
  )
}
