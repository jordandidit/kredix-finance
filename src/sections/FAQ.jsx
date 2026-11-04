import { useState } from 'react'
import Container from '../components/Container'
import SectionHeading from '../components/SectionHeading'
import FAQItem from '../components/FAQItem'
import Reveal from '../components/Reveal'
import { faqs } from '../data/faqs'

export default function FAQ() {
  const [openId, setOpenId] = useState(faqs[0]?.id ?? null)

  return (
    <section id="faq" className="scroll-mt-24 bg-soft py-24 md:py-32 lg:py-40">
      <Container>
        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <SectionHeading
            label="FAQ"
            title="Your financing questions answered"
            description="Clear information about how Kredix finance works, before you apply."
            align="left"
          />
          <Reveal className="border-t border-line" delay={0.1}>
            {faqs.map((item) => (
              <FAQItem
                key={item.id}
                item={item}
                open={openId === item.id}
                onToggle={() => setOpenId((current) => (current === item.id ? null : item.id))}
              />
            ))}
          </Reveal>
        </div>
      </Container>
    </section>
  )
}
