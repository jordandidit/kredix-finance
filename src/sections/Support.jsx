import { motion } from 'framer-motion'
import { Check, FileCheck2, ShieldCheck } from 'lucide-react'
import Container from '../components/Container'
import SectionHeading from '../components/SectionHeading'
import { supportCards } from '../data/services'
import { fadeUp, stagger, viewportGrid } from '../lib/motion'

function ChatVisual() {
  return (
    <div className="space-y-3">
      <div className="flex items-end gap-3">
        <span className="size-8 shrink-0 rounded-full bg-forest text-[11px] font-semibold text-bright inline-flex items-center justify-center">
          K
        </span>
        <div className="max-w-[78%] rounded-[18px] rounded-bl-[6px] border border-line bg-white px-4 py-3 text-[13.5px] leading-snug shadow-[var(--shadow-card)]">
          Hi — I'm your Kredix finance advisor. Would you like to walk through your mortgage options?
        </div>
      </div>
      <div className="flex justify-end">
        <div className="max-w-[70%] rounded-[18px] rounded-br-[6px] bg-bright px-4 py-3 text-[13.5px] leading-snug text-forest">
          Yes, I'd like to understand repayments first.
        </div>
      </div>
      <div className="flex items-end gap-3">
        <span className="size-8 shrink-0 rounded-full bg-forest text-[11px] font-semibold text-bright inline-flex items-center justify-center">
          K
        </span>
        <div className="rounded-[18px] rounded-bl-[6px] border border-line bg-white px-4 py-3 text-[13.5px] shadow-[var(--shadow-card)]">
          <span className="inline-flex gap-1" aria-label="Advisor typing">
            <span className="size-1.5 rounded-full bg-muted/50" />
            <span className="size-1.5 rounded-full bg-muted/50" />
            <span className="size-1.5 rounded-full bg-muted/50" />
          </span>
        </div>
      </div>
    </div>
  )
}

function ChecklistVisual() {
  const items = [
    { label: 'Identification', done: true },
    { label: 'Proof of income', done: true },
    { label: 'Property details', done: false },
  ]
  return (
    <div>
      <span className="inline-flex size-11 items-center justify-center rounded-full bg-bright text-forest">
        <FileCheck2 className="size-5" aria-hidden="true" />
      </span>
      <ul className="mt-5 divide-y divide-line rounded-[16px] border border-line bg-white">
        {items.map((item) => (
          <li key={item.label} className="flex items-center justify-between px-4 py-3 text-[13.5px]">
            <span className={item.done ? 'text-ink' : 'text-muted'}>{item.label}</span>
            <span
              className={`inline-flex size-5 items-center justify-center rounded-full ${
                item.done ? 'bg-bright text-forest' : 'border border-line'
              }`}
            >
              {item.done && <Check className="size-3" aria-hidden="true" />}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function PhotoVisual() {
  return (
    <div className="relative overflow-hidden rounded-[16px]">
      <img
        src="https://images.unsplash.com/photo-1573497491208-6b1acb260507?auto=format&fit=crop&w=900&q=80"
        alt="Kredix finance advisor in conversation with a customer at a bright office table"
        loading="lazy"
        decoding="async"
        className="aspect-[16/10] w-full object-cover"
      />
      <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-[11.5px] font-medium backdrop-blur">
        <ShieldCheck className="size-3.5 text-green-dark" aria-hidden="true" />
        Profile secured
      </span>
    </div>
  )
}

function InsightsVisual() {
  const bars = [35, 55, 42, 68, 58, 80, 72, 95]
  return (
    <div className="rounded-[16px] border border-line bg-white p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[12px] text-muted">Financing activity</p>
          <p className="mt-1 text-[22px] font-medium tracking-[-0.03em]">RWF 3,880,000</p>
          <p className="text-[12px] text-muted">repaid to date · example</p>
        </div>
        <span className="rounded-full bg-green-soft px-2.5 py-1 text-[11.5px] font-medium text-green-dark">
          On schedule
        </span>
      </div>
      <div className="mt-5 flex h-20 items-end gap-2" aria-hidden="true">
        {bars.map((h, i) => (
          <span
            key={i}
            className={`flex-1 rounded-t-[4px] ${i >= 5 ? 'bg-fresh' : 'bg-mint'}`}
            style={{ height: `${h}%` }}
          />
        ))}
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3 border-t border-line pt-4 text-[12px]">
        <div>
          <p className="text-muted">Next payment</p>
          <p className="mt-0.5 font-medium text-ink">RWF 485,000</p>
        </div>
        <div>
          <p className="text-muted">Due</p>
          <p className="mt-0.5 font-medium text-ink">15 Oct</p>
        </div>
        <div>
          <p className="text-muted">Remaining</p>
          <p className="mt-0.5 font-medium text-ink">27 months</p>
        </div>
      </div>
    </div>
  )
}

const visuals = {
  chat: ChatVisual,
  checklist: ChecklistVisual,
  photo: PhotoVisual,
  insights: InsightsVisual,
}

export default function Support() {
  return (
    <section id="support" className="scroll-mt-24 bg-pale py-24 md:py-32 lg:py-40">
      <Container>
        <SectionHeading
          label="Support"
          title="Financial support when you need it"
          description="Our team helps you understand financing options, applications and repayments."
        />

        <motion.div
          className="mt-14 grid gap-5 md:grid-cols-2 lg:mt-16 lg:grid-cols-12"
          variants={stagger(0.1)}
          initial="hidden"
          whileInView="show"
          viewport={viewportGrid}
        >
          {supportCards.map((card) => {
            const Visual = visuals[card.visual]
            return (
              <motion.article
                key={card.id}
                className={`flex flex-col rounded-[24px] border border-line bg-white p-6 transition-[transform,box-shadow] duration-300 hover:-translate-y-[3px] hover:shadow-[var(--shadow-card)] md:p-7 ${card.span}`}
                variants={fadeUp}
              >
                <div className="flex-1">
                  <Visual />
                </div>
                <h3 className="mt-7 text-[21px] tracking-[-0.03em] md:text-[23px]">{card.title}</h3>
                <p className="mt-2 text-[15px] leading-[1.6] text-muted">{card.description}</p>
              </motion.article>
            )
          })}
        </motion.div>
      </Container>
    </section>
  )
}
