export default function LanguageToggle({ lang, onChange, t }) {
  const options = [
    { id: 'en', label: t('english') },
    { id: 'rw', label: t('kinyarwanda') },
  ]

  return (
    <div>
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#68736C]">{t('language')}</p>
      <div
        className="inline-flex rounded-[10px] border border-[#E4E9E6] bg-white p-0.5"
        role="radiogroup"
        aria-label={t('language')}
      >
        {options.map((option) => {
          const active = lang === option.id
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(option.id)}
              className={`min-h-10 rounded-[8px] px-3.5 text-[13px] font-medium transition-colors ${
                active
                  ? 'border border-[#0F6B4F] bg-[#E9F8EF] text-[#073D2D]'
                  : 'border border-transparent bg-white text-[#68736C]'
              }`}
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
