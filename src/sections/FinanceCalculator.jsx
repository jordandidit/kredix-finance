import Container from '../components/Container'
import SectionHeading from '../components/SectionHeading'
import Calculator from '../components/Calculator'
import Reveal from '../components/Reveal'

export default function FinanceCalculator() {
  return (
    <section id="calculator" className="scroll-mt-24 bg-cream pb-24 md:pb-32 lg:pb-40">
      <Container>
        <SectionHeading
          label="Smart Financing"
          title="Know your numbers before you apply"
          description="Estimate your financing and understand your repayments before speaking with our team."
        />
        <Reveal className="mt-14 lg:mt-16" delay={0.1}>
          <Calculator />
        </Reveal>
      </Container>
    </section>
  )
}
