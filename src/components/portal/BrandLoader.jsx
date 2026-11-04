import { BRAND_NAME } from '../../data/brand'

/**
 * Modern minimal brand loader — soft green ring + mark pulse.
 */
export default function BrandLoader({
  label = BRAND_NAME,
  fullScreen = false,
  className = '',
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-5 ${
        fullScreen ? 'min-h-svh bg-[#FAFBFA]' : 'min-h-[40vh]'
      } ${className}`}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="relative flex size-14 items-center justify-center">
        <span
          className="absolute inset-0 rounded-full border-[2.5px] border-[#E4E9E6]"
          aria-hidden
        />
        <span
          className="absolute inset-0 animate-spin rounded-full border-[2.5px] border-transparent border-t-[#0F6B4F] border-r-[#43D17A]/70"
          style={{ animationDuration: '0.85s' }}
          aria-hidden
        />
        <span
          className="absolute inset-[5px] animate-pulse rounded-full bg-[#E8F3EE]"
          style={{ animationDuration: '1.6s' }}
          aria-hidden
        />
        <svg viewBox="0 0 48 48" className="relative size-6" aria-hidden="true">
          <path
            fill="#073D2D"
            d="M14 11h6.3v8.8L30.4 11h8.1L24.9 23.4 39.6 37H31.2L20.3 26.1V37H14z"
          />
        </svg>
      </div>
      <div className="text-center">
        <p className="text-[14px] font-semibold tracking-[-0.03em] text-[#073D2D]">{label}</p>
        <p className="mt-1 text-[12px] text-[#9AA59E]">Loading</p>
      </div>
      <span className="sr-only">Loading</span>
    </div>
  )
}
