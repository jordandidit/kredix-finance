export default function SectionLabel({ children, className = '', light = false, pill = false }) {
  const base = 'inline-flex items-center gap-2.5 text-[12.5px] font-semibold uppercase tracking-[0.1em]'
  const tone = light ? 'text-bright' : 'text-kredix'
  const shell = pill
    ? light
      ? 'rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5'
      : 'rounded-full border border-fresh/30 bg-mint/70 px-3.5 py-1.5'
    : ''

  return (
    <span className={`${base} ${tone} ${shell} ${className}`}>
      <span
        className={`relative inline-flex size-3.5 items-center justify-center rounded-full border ${
          light ? 'border-bright/70' : 'border-kredix/70'
        }`}
        aria-hidden="true"
      >
        <span className={`size-1.5 rounded-full ${light ? 'bg-bright' : 'bg-fresh'}`} />
      </span>
      {children}
    </span>
  )
}
