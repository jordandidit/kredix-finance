import { motion } from 'framer-motion'
import { Check, MessageCircle, Home, Briefcase, User, ArrowUpRight } from 'lucide-react'
import Container from '../components/Container'
import SectionHeading from '../components/SectionHeading'
import RingProgress from '../components/RingProgress'
import { whyBento } from '../data/services'
import { fadeUp, stagger, viewportGrid } from '../lib/motion'

function ApplicationVisual() {
  const stages = [
    { label: 'Application received', state: 'done' },
    { label: 'Documents verified', state: 'done' },
    { label: 'Under review', state: 'active' },
    { label: 'Approval & agreement', state: 'pending' },
  ]
  return (
    <div className="relative overflow-hidden rounded-[24px] border border-white/10 bg-white/[0.06] p-5 backdrop-blur-sm">
      <div className="k-grid-light pointer-events-none absolute inset-0 opacity-70" aria-hidden="true" />
      <div className="relative flex items-start justify-between gap-4">
        <div>
          <p className="text-[11.5px] text-white/55">Application · Mortgage finance</p>
          <p className="mt-1 whitespace-nowrap text-[18px] font-semibold tracking-[-0.03em] text-white md:text-[20px]">RWF 30,000,000</p>
          <p className="mt-1 text-[11px] text-white/45">15 years · Illustrative · DEMO</p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-bright px-2.5 py-1 text-[11px] font-semibold text-forest">
          <span className="size-1.5 rounded-full bg-forest" />
          In progress
        </span>
      </div>

      <ul className="relative mt-6 space-y-3">
        {stages.map((stage, i) => (
          <li key={stage.label} className="flex items-center gap-3">
            <span
              className={`relative inline-flex size-6 items-center justify-center rounded-full ${
                stage.state === 'done'
                  ? 'bg-bright text-forest'
                  : stage.state === 'active'
                    ? 'bg-fresh text-forest shadow-[0_0_0_6px_rgba(67,209,122,0.22)]'
                    : 'border border-white/20 text-white/40'
              }`}
            >
              {stage.state === 'done' ? (
                <Check className="size-3" aria-hidden="true" />
              ) : (
                <span className="size-1.5 rounded-full bg-current" />
              )}
              {i < stages.length - 1 && (
                <span
                  className={`absolute left-1/2 top-full h-3 w-px -translate-x-1/2 ${
                    stage.state === 'done' ? 'bg-bright/60' : 'bg-white/15'
                  }`}
                  aria-hidden="true"
                />
              )}
            </span>
            <span className={`text-[13.5px] ${stage.state === 'pending' ? 'text-white/45' : 'text-white'}`}>
              {stage.label}
            </span>
          </li>
        ))}
      </ul>

      <div className="relative mt-6 grid grid-cols-3 gap-3 border-t border-white/10 pt-4 text-[12px]">
        <div>
          <p className="text-white/50">Est. monthly</p>
          <p className="mt-0.5 font-semibold text-white">RWF 440,600</p>
        </div>
        <div>
          <p className="text-white/50">Fees</p>
          <p className="mt-0.5 font-semibold text-white">Disclosed upfront</p>
        </div>
        <div>
          <p className="text-white/50">Advisor</p>
          <p className="mt-0.5 font-semibold text-bright">Assigned</p>
        </div>
      </div>
    </div>
  )
}

function FlexibleVisual() {
  return (
    <div className="relative flex items-center justify-center py-2">
      <svg viewBox="0 0 220 220" className="absolute h-[220px] w-[220px]" aria-hidden="true">
        <circle cx="110" cy="110" r="104" fill="none" stroke="#0F6B4F" strokeOpacity="0.15" />
        <circle cx="110" cy="110" r="86" fill="none" stroke="#0F6B4F" strokeOpacity="0.2" strokeDasharray="3 7" />
        <path d="M30 150 C70 140, 90 100, 130 92 S180 70, 200 40" fill="none" stroke="#0F6B4F" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.5" />
        <circle cx="200" cy="40" r="5" fill="#43D17A" />
      </svg>
      <RingProgress value={72} size={128} stroke={12} label="Flexible" sublabel="terms" track="#FFFFFF" color="#0F6B4F" />
      <span className="absolute left-2 top-4 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-kredix shadow-sm">
        12–180 months
      </span>
      <span className="absolute bottom-3 right-1 rounded-full bg-forest px-2.5 py-1 text-[11px] font-semibold text-bright">
        Structured repayment
      </span>
    </div>
  )
}

function HumanVisual() {
  return (
    <div className="space-y-2.5">
      <div className="flex items-end gap-2.5">
        <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-bright text-[10px] font-bold text-forest">K</span>
        <div className="max-w-[80%] rounded-[16px] rounded-bl-[5px] bg-white/10 px-3.5 py-2.5 text-[12.5px] leading-snug text-white">
          Hi Jordy — your documents are verified. Want to review the repayment schedule together?
        </div>
      </div>
      <div className="flex justify-end">
        <div className="max-w-[70%] rounded-[16px] rounded-br-[5px] bg-bright px-3.5 py-2.5 text-[12.5px] leading-snug text-forest">
          Yes please, a call tomorrow works.
        </div>
      </div>
      <div className="flex items-center gap-2 pt-1 text-[11px] text-white/55">
        <MessageCircle className="size-3.5" aria-hidden="true" />
        Advisor typically replies within a working day
      </div>
    </div>
  )
}

const tagIcons = { Mortgage: Home, Lending: User, Assets: Briefcase }

export default function WhyKredix() {
  const [transparent, flexible, human, next] = whyBento

  return (
    <section id="why-kredix" className="relative scroll-mt-24 bg-pale pb-6 pt-6 md:pb-8 md:pt-8 lg:px-6">
      <div className="relative mx-auto max-w-[1440px] overflow-hidden rounded-[32px] bg-forest px-5 py-20 text-white md:rounded-[44px] md:px-8 md:py-28 lg:rounded-[56px] lg:py-32">
        {/* Atmosphere */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: [
              'radial-gradient(ellipse 50% 40% at 85% 0%, rgba(140,245,168,0.22), transparent 70%)',
              'radial-gradient(ellipse 45% 40% at 10% 100%, rgba(15,107,79,0.8), transparent 70%)',
            ].join(', '),
          }}
          aria-hidden="true"
        />
        <div className="pointer-events-none absolute -right-[300px] -top-[300px]" aria-hidden="true">
          {[520, 760, 1000].map((size, i) => (
            <span
              key={size}
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-bright"
              style={{ width: size, height: size, opacity: 0.12 - i * 0.03 }}
            />
          ))}
        </div>

        <Container className="relative">
          <SectionHeading
            light
            label="Why Kredix finance"
            title={
              <>
                Financing built around
                <br className="hidden md:block" /> real progress.
              </>
            }
            description="Clear terms, flexible structures and people who pick up the phone."
          />

          <motion.div
            className="mt-14 grid gap-4 md:grid-cols-2 lg:mt-20 lg:grid-cols-12 lg:grid-rows-[auto_auto]"
            variants={stagger(0.12)}
            initial="hidden"
            whileInView="show"
            viewport={viewportGrid}
          >
            {/* Card 1 — large */}
            <motion.article
              className="flex flex-col rounded-[28px] bg-[#0F513C] p-6 md:col-span-2 md:p-8 lg:col-span-7 lg:row-span-2"
              variants={fadeUp}
            >
              <ApplicationVisual />
              <div className="mt-8 flex-1">
                <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-bright">{transparent.eyebrow}</p>
                <h3 className="mt-3 text-[30px] font-semibold leading-[1.05] tracking-[-0.04em] md:text-[38px]">
                  {transparent.title}
                </h3>
                <p className="mt-4 max-w-[480px] text-[15.5px] leading-[1.6] text-white/70">
                  {transparent.description}
                </p>
              </div>
            </motion.article>

            {/* Card 2 — mint */}
            <motion.article
              className="rounded-[28px] bg-mint p-6 text-forest md:p-7 lg:col-span-5"
              variants={fadeUp}
            >
              <FlexibleVisual />
              <h3 className="mt-6 text-[26px] font-semibold leading-[1.1] tracking-[-0.04em]">{flexible.title}</h3>
              <p className="mt-3 text-[15px] leading-[1.6] text-forest/70">{flexible.description}</p>
            </motion.article>

            {/* Card 3 — mid green */}
            <motion.article
              className="rounded-[28px] bg-[#126447] p-6 md:p-7 lg:col-span-5"
              variants={fadeUp}
            >
              <HumanVisual />
              <h3 className="mt-6 text-[24px] font-semibold leading-[1.1] tracking-[-0.04em] md:text-[26px]">
                {human.title}
              </h3>
              <p className="mt-3 text-[15px] leading-[1.6] text-white/70">{human.description}</p>
            </motion.article>

            {/* Card 4 — bright */}
            <motion.article
              className="rounded-[28px] bg-bright p-6 text-forest md:col-span-2 md:p-8 lg:col-span-12"
              variants={fadeUp}
            >
              <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-5">
                  <h3 className="text-[28px] font-semibold leading-[1.05] tracking-[-0.04em] md:text-[34px]">{next.title}</h3>
                  <p className="mt-3 text-[15px] leading-[1.6] text-forest/75">{next.description}</p>
                </div>
                <ul className="grid gap-3 sm:grid-cols-3 lg:col-span-7">
                  {next.tags.map((tag) => {
                    const Icon = tagIcons[tag] ?? Home
                    return (
                      <li
                        key={tag}
                        className="group flex items-center justify-between rounded-[20px] bg-white/70 px-4 py-4 backdrop-blur transition-colors hover:bg-white"
                      >
                        <span className="flex items-center gap-3">
                          <span className="inline-flex size-9 items-center justify-center rounded-xl bg-forest text-bright">
                            <Icon className="size-4" aria-hidden="true" />
                          </span>
                          <span className="text-[15px] font-semibold">{tag}</span>
                        </span>
                        <ArrowUpRight className="size-4 text-forest/50 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                      </li>
                    )
                  })}
                </ul>
              </div>
            </motion.article>
          </motion.div>
        </Container>
      </div>
    </section>
  )
}
