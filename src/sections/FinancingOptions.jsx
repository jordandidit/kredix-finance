import { motion } from 'framer-motion'
import Container from '../components/Container'
import SectionHeading from '../components/SectionHeading'
import FinancingCard from '../components/FinancingCard'
import { financingOptions } from '../data/services'
import { stagger, viewportGrid } from '../lib/motion'

export default function FinancingOptions() {
  return (
    <section id="financing" className="scroll-mt-24 bg-cream py-24 md:py-32 lg:py-40">
      <Container>
        <SectionHeading
          label="Financing"
          title="Choose the financing that fits your goal"
          description="Six products matched to the Kredix catalogue: Money Lending, Mortgage finance, Asset Finance, Finance Lease, Factoring and Pawnshop."
        />

        <motion.div
          className="mt-14 grid gap-5 md:grid-cols-2 lg:mt-16 lg:grid-cols-3 lg:gap-6"
          variants={stagger(0.12)}
          initial="hidden"
          whileInView="show"
          viewport={viewportGrid}
        >
          {financingOptions.map((option) => (
            <FinancingCard key={option.id} option={option} />
          ))}
        </motion.div>

        <p className="mt-8 text-center text-[13px] text-muted">
          Financing is subject to assessment and applicable terms. Rates, fees and conditions are
          confirmed during the application process.
        </p>
      </Container>
    </section>
  )
}
