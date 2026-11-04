import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import Hero from '../sections/Hero'
import Statement from '../sections/Statement'
import Solutions from '../sections/Solutions'
import WhyKredix from '../sections/WhyKredix'
import HowItWorks from '../sections/HowItWorks'
import Benefits from '../sections/Benefits'
import FinanceCalculator from '../sections/FinanceCalculator'
import Support from '../sections/Support'
import FinancingOptions from '../sections/FinancingOptions'
import Testimonials from '../sections/Testimonials'
import FAQ from '../sections/FAQ'
import FinalCTA from '../sections/FinalCTA'

export default function HomePage() {
  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <Statement />
        <Solutions />
        <WhyKredix />
        <HowItWorks />
        <Benefits />
        <FinanceCalculator />
        <Support />
        <FinancingOptions />
        <Testimonials />
        <FAQ />
        <FinalCTA />
      </main>
      <Footer />
    </>
  )
}
