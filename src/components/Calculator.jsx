import { useMemo, useState } from 'react'
import Button from './Button'
import { calculateRepayment } from '../lib/loan'
import { formatRWF } from '../lib/format'

/**
 * ILLUSTRATIVE CONFIGURATION ONLY.
 * These example rates exist so the calculator UI can demonstrate a repayment
 * estimate. They are NOT official Kredix product rates and must be replaced
 * or wired to real product terms before any public claims are made.
 */
const EXAMPLE_ANNUAL_RATES = {
  moneyLending: 0.22,
  mortgageFinance: 0.16,
  assetFinance: 0.18,
  financeLease: 0.17,
  factoring: 0.2,
  pawnshop: 0.24,
}

const CATEGORIES = [
  { id: 'moneyLending', label: 'Money Lending' },
  { id: 'mortgageFinance', label: 'Mortgage finance' },
  { id: 'assetFinance', label: 'Asset Finance' },
  { id: 'financeLease', label: 'Finance Lease' },
  { id: 'factoring', label: 'Factoring' },
  { id: 'pawnshop', label: 'Pawnshop' },
]

const AMOUNT_MIN = 500_000
const AMOUNT_MAX = 100_000_000
const AMOUNT_STEP = 100_000

const TERM_MIN = 6
const TERM_MAX = 120
const TERM_PRESETS = [12, 24, 36, 48, 60]

const DEFAULTS = { amount: 3_000_000, term: 12, category: 'moneyLending' }

function progress(value, min, max) {
  return `${((value - min) / (max - min)) * 100}%`
}

export default function Calculator() {
  const [amount, setAmount] = useState(DEFAULTS.amount)
  const [term, setTerm] = useState(DEFAULTS.term)
  const [category, setCategory] = useState(DEFAULTS.category)

  const rate = EXAMPLE_ANNUAL_RATES[category]

  const result = useMemo(
    () => calculateRepayment({ principal: amount, annualRate: rate, months: term }),
    [amount, rate, term],
  )

  return (
    <div className="rounded-[28px] border border-line bg-pale p-5 md:p-8 lg:p-10">
      <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12">
        {/* Inputs */}
        <div>
          <div>
            <div className="flex items-end justify-between gap-4">
              <label htmlFor="k-amount" className="text-[13px] font-medium uppercase tracking-[0.08em] text-muted">
                Amount
              </label>
              <span className="text-[26px] font-medium tracking-[-0.03em] md:text-[32px]">
                {formatRWF(amount)}
              </span>
            </div>
            <input
              id="k-amount"
              type="range"
              className="k-slider mt-5"
              min={AMOUNT_MIN}
              max={AMOUNT_MAX}
              step={AMOUNT_STEP}
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
              style={{ '--progress': progress(amount, AMOUNT_MIN, AMOUNT_MAX) }}
              aria-valuetext={formatRWF(amount)}
            />
            <div className="mt-2 flex justify-between text-[12px] text-muted">
              <span>{formatRWF(AMOUNT_MIN)}</span>
              <span>{formatRWF(AMOUNT_MAX)}</span>
            </div>
          </div>

          <div className="mt-9">
            <p className="text-[13px] font-medium uppercase tracking-[0.08em] text-muted">
              Select financing
            </p>
            <div className="mt-4 flex flex-wrap gap-2" role="radiogroup" aria-label="Financing category">
              {CATEGORIES.map((c) => {
                const active = c.id === category
                return (
                  <button
                    key={c.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setCategory(c.id)}
                    className={`h-10 rounded-full border px-4 text-[14px] font-medium transition-colors duration-200 ${
                      active
                        ? 'border-forest bg-forest text-white'
                        : 'border-line bg-white text-forest hover:border-fresh/60'
                    }`}
                  >
                    {c.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="mt-9">
            <div className="flex items-end justify-between gap-4">
              <label htmlFor="k-term" className="text-[13px] font-medium uppercase tracking-[0.08em] text-muted">
                Term
              </label>
              <span className="text-[18px] font-medium tracking-[-0.02em]">{term} months</span>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {TERM_PRESETS.map((t) => {
                const active = t === term
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTerm(t)}
                    aria-pressed={active}
                    className={`h-10 rounded-full border px-4 text-[14px] font-medium transition-colors duration-200 ${
                      active
                        ? 'border-bright bg-bright text-forest'
                        : 'border-line bg-white text-forest hover:border-fresh/60'
                    }`}
                  >
                    {t}
                  </button>
                )
              })}
            </div>
            <input
              id="k-term"
              type="range"
              className="k-slider mt-5"
              min={TERM_MIN}
              max={TERM_MAX}
              step={1}
              value={term}
              onChange={(e) => setTerm(Number(e.target.value))}
              style={{ '--progress': progress(term, TERM_MIN, TERM_MAX) }}
              aria-valuetext={`${term} months`}
            />
            <div className="mt-2 flex justify-between text-[12px] text-muted">
              <span>{TERM_MIN} months</span>
              <span>{TERM_MAX} months</span>
            </div>
          </div>
        </div>

        {/* Result */}
        <div className="flex flex-col rounded-[22px] border border-line bg-white p-6 shadow-[var(--shadow-card)] md:p-8">
          <p className="text-[13px] font-medium uppercase tracking-[0.08em] text-muted">
            Estimated Monthly Payment
          </p>
          <p className="mt-3 text-[36px] leading-none tracking-[-0.04em] md:text-[44px]">
            {formatRWF(result.monthly)}
          </p>
          <span className="mt-4 inline-flex w-fit items-center gap-2 rounded-full bg-green-soft px-3 py-1 text-[12px] font-medium text-green-dark">
            <span className="size-1.5 rounded-full bg-green-dark" />
            Illustrative estimate
          </span>

          <dl className="mt-8 divide-y divide-line border-t border-line">
            <div className="flex items-center justify-between py-4">
              <dt className="text-[14px] text-muted">Example rate used</dt>
              <dd className="text-[14px] font-medium">{(rate * 100).toFixed(0)}% p.a. (illustrative)</dd>
            </div>
            <div className="flex items-center justify-between py-4">
              <dt className="text-[14px] text-muted">Interest</dt>
              <dd className="text-[14px] font-medium">{formatRWF(result.interest)}</dd>
            </div>
            <div className="flex items-center justify-between py-4">
              <dt className="text-[14px] text-muted">Total financing</dt>
              <dd className="text-[14px] font-medium">{formatRWF(result.total)}</dd>
            </div>
          </dl>

          <div className="mt-auto pt-8">
            <Button href="/apply" variant="black" size="lg" full arrow>
              Start Application
            </Button>
            <p className="mt-4 text-[12.5px] leading-relaxed text-muted">
              Illustrative estimate only — not a Kredix offer, quote, or approval. Example rates are
              annual illustrations for this calculator, while actual Kredix offers use server rates
              quoted <strong>per month</strong>. Get started currently accepts 1–12 month tenures;
              longer terms here are demonstration only. Do not use these figures on an application.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
