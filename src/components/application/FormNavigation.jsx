const SAVE_STATUS_KEY = {
  saving: 'saveSaving',
  saved: 'saveSaved',
  error: 'saveError',
  idle: 'saveUnsaved',
}

export default function FormNavigation({ step, isLast, submitting, saveStatus = 'idle', t, onBack }) {
  const saveLabel = t(SAVE_STATUS_KEY[saveStatus] || 'saveUnsaved')
  return (
    <div className="sticky bottom-0 z-10 -mx-5 mt-10 border-t border-[#E4E9E6] bg-white/95 px-5 py-4 backdrop-blur-sm md:-mx-8 md:px-8 lg:static lg:mx-0 lg:bg-transparent lg:px-0 lg:backdrop-blur-none">
      <p className="mb-3 text-[12.5px] text-[#68736C]" aria-live="polite">
        {saveLabel}
      </p>
      <div className="flex items-center justify-between gap-3">
        {step > 0 ? (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-12 items-center rounded-[14px] border border-[#DDE4DF] px-5 text-[14.5px] font-semibold text-[#111814] transition-colors duration-150 hover:bg-[#F7F9F8]"
          >
            {t('back')}
          </button>
        ) : (
          <span />
        )}
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-12 items-center rounded-[14px] bg-[#073D2D] px-6 text-[14.5px] font-semibold text-white transition-opacity duration-150 disabled:opacity-70"
        >
          {submitting ? t('submitting') : isLast ? t('submit') : t('continue')}
        </button>
      </div>
    </div>
  )
}
