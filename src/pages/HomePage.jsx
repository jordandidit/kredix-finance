import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import Hero from '../sections/Hero'
import Solutions from '../sections/Solutions'
import HowItWorks from '../sections/HowItWorks'
import FAQ from '../sections/FAQ'
import FinalCTA from '../sections/FinalCTA'

export default function HomePage() {
  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <Solutions />
        <HowItWorks />
        <FAQ />
        <FinalCTA />
      </main>
      <Footer />
    </>
  )
}
