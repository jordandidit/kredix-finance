function ButtonSpinner() {
  return (
    <span
      className="size-4 shrink-0 animate-spin rounded-full border-2 border-white/35 border-t-white"
      style={{ animationDuration: '0.75s' }}
      aria-hidden="true"
    />
  )
}

export default function FormNavigation({ step, isLast, busy, busyLabel, t, onBack }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 mt-8 border-t border-[#E4E9E6] bg-white/95 px-4 py-3 backdrop-blur-sm sm:-mx-5 sm:mt-10 md:-mx-8 md:px-8 md:py-4 lg:static lg:mx-0 lg:bg-transparent lg:px-0 lg:backdrop-blur-none">
      {busy ? (
        <p className="mb-3 flex items-center gap-2 text-[13px] font-medium text-[#0F6B4F]" role="status" aria-live="polite">
          <span
            className="size-3.5 shrink-0 animate-spin rounded-full border-2 border-[#CDEAD9] border-t-[#0F6B4F]"
            style={{ animationDuration: '0.75s' }}
            aria-hidden="true"
          />
          {busyLabel || (isLast ? t('submitting') : t('continuing'))}
        </p>
      ) : null}
      <div className="flex min-w-0 items-center justify-between gap-2 sm:gap-3">
        {step > 0 ? (
          <button
            type="button"
            onClick={onBack}
            disabled={busy}
            className="inline-flex min-h-12 shrink-0 items-center rounded-[14px] border border-[#DDE4DF] px-4 text-[14px] font-semibold text-[#111814] transition-colors duration-150 hover:bg-[#F7F9F8] disabled:cursor-not-allowed disabled:opacity-50 sm:px-5 sm:text-[14.5px]"
          >
            {t('back')}
          </button>
        ) : (
          <span />
        )}
        <button
          type="submit"
          disabled={busy}
          aria-busy={busy}
          className="inline-flex min-h-12 min-w-0 max-w-full items-center justify-center gap-2 rounded-[14px] bg-[#073D2D] px-4 text-[14px] font-semibold text-white transition-opacity duration-150 disabled:cursor-not-allowed disabled:opacity-80 sm:px-6 sm:text-[14.5px]"
        >
          {busy ? <ButtonSpinner /> : null}
          <span className="truncate">
            {busy ? busyLabel || (isLast ? t('submitting') : t('continuing')) : isLast ? t('submit') : t('continue')}
          </span>
        </button>
      </div>
    </div>
  )
}
