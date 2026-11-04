import { Check } from 'lucide-react'

export default function RingProgress({
  value = 68,
  size = 96,
  stroke = 9,
  label,
  sublabel,
  complete = false,
  track = '#DDFBE7',
  color = '#43D17A',
  dark = false,
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const offset = c - (value / 100) * c

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={c}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {complete ? (
          <span className="inline-flex size-8 items-center justify-center rounded-full bg-forest text-bright">
            <Check className="size-4" aria-hidden="true" />
          </span>
        ) : (
          <>
            <span
              className={`font-semibold tracking-[-0.03em] ${dark ? 'text-white' : 'text-forest'}`}
              style={{ fontSize: size * 0.2 }}
            >
              {label}
            </span>
            {sublabel && (
              <span className={`text-[10px] ${dark ? 'text-white/60' : 'text-muted'}`}>{sublabel}</span>
            )}
          </>
        )}
      </div>
    </div>
  )
}
