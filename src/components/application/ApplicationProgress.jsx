import { Check } from 'lucide-react'
import { STEPS } from '../../utils/applicationConfig'

export default function ApplicationProgress({ step, t, onSelect }) {
  const percent = Math.round(((step + 1) / STEPS.length) * 100)
  const why = t(`stepWhy.${STEPS[step].id}`)

  return (
    <>
      <div className="lg:hidden">
        <p className="text-[13px] font-medium text-[#68736C]">
          {t('stepOf', { current: step + 1, total: STEPS.length })}
        </p>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#E4E9E6]">
          <div
            className="h-full rounded-full bg-[#0F6B4F] transition-[width] duration-200"
            style={{ width: `${Math.max(8, percent)}%` }}
          />
        </div>
        <p className="mt-2 text-[16px] font-semibold tracking-[-0.03em] text-[#073D2D]">
          {t(`steps.${STEPS[step].id}`)}
        </p>
        {why && why !== `stepWhy.${STEPS[step].id}` ? (
          <p className="mt-1 text-[13px] leading-relaxed text-[#5C6B64]">{why}</p>
        ) : null}
      </div>

      <aside className="hidden w-[280px] shrink-0 lg:block">
        <p className="k-eyebrow">{t('application')}</p>
        <p className="mt-2 text-[13px] text-[#68736C]">{t('stepOf', { current: step + 1, total: STEPS.length })}</p>
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-[#E4E9E6]">
          <div className="h-full rounded-full bg-[#0F6B4F] transition-[width] duration-200" style={{ width: `${percent}%` }} />
        </div>
        <p className="mt-2 text-[12px] text-[#68736C]">{t('percentComplete', { percent })}</p>
        {why && why !== `stepWhy.${STEPS[step].id}` ? (
          <p className="mt-4 rounded-[14px] border border-[#E4E9E6] bg-[#F7F9F8] px-3 py-3 text-[12.5px] leading-relaxed text-[#5C6B64]">
            {why}
          </p>
        ) : null}
        <ol className="mt-5 space-y-1">
          {STEPS.map((item, index) => {
            const done = index < step
            const current = index === step
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => index <= step && onSelect?.(index)}
                  disabled={index > step || !onSelect}
                  className={`flex w-full items-center gap-2.5 rounded-[12px] px-2.5 py-2.5 text-left text-[13.5px] transition-colors duration-150 ${
                    current
                      ? 'bg-[#E9F8EF] font-semibold text-[#073D2D]'
                      : done
                        ? 'text-[#0F6B4F] hover:bg-[#F3F8F5]'
                        : 'cursor-default text-[#8A938C]'
                  }`}
                >
                  <span
                    className={`inline-flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                      done || current ? 'bg-[#0F6B4F] text-white' : 'bg-[#E4E9E6] text-[#68736C]'
                    }`}
                  >
                    {done ? <Check className="size-3.5" aria-hidden="true" /> : item.number.replace(/^0/, '')}
                  </span>
                  {t(`steps.${item.id}`)}
                </button>
              </li>
            )
          })}
        </ol>
      </aside>
    </>
  )
}
