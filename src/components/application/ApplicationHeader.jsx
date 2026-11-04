import LanguageToggle from './LanguageToggle'

export default function ApplicationHeader({ lang, onLangChange, t }) {
  return (
    <div className="mb-6 flex flex-col gap-5 sm:mb-8 lg:flex-row lg:items-start lg:justify-between">
      <div className="max-w-[640px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0F6B4F]">
          {t('financingApplication')}
        </p>
        <h1 className="mt-2 text-[26px] font-semibold tracking-[-0.04em] text-[#111814] md:text-[30px]">
          {t('title')}
        </h1>
        <p className="mt-2 max-w-[520px] text-[14.5px] leading-relaxed text-[#68736C]">{t('description')}</p>
      </div>
      <LanguageToggle lang={lang} onChange={onLangChange} t={t} />
    </div>
  )
}
