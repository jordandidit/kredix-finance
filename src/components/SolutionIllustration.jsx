/** One drawing per product, each showing the real thing behind the finance. */
const INK = '#0F6B4F'
const FRESH = '#43D17A'
const BRIGHT = '#8CF5A8'
const MINT = '#DDFBE7'

function Ground() {
  return <path d="M16 172H304" />
}

/** Payslip and banknotes */
function Income() {
  return (
    <>
      <rect x="66" y="26" width="98" height="130" rx="6" fill="#fff" />
      <path d="M82 50h40M82 70h66M82 86h66M82 102h44" />
      <rect x="82" y="120" width="66" height="20" rx="4" fill={BRIGHT} />
      <g transform="rotate(-7 214 126)">
        <rect x="158" y="102" width="112" height="56" rx="5" fill={FRESH} />
        <rect x="152" y="94" width="112" height="56" rx="5" fill={MINT} />
        <circle cx="208" cy="122" r="15" fill="#fff" />
        <path d="M166 108h10M240 136h10" />
      </g>
    </>
  )
}

/** Half-finished house with scaffolding */
function House() {
  return (
    <>
      <path d="M64 92 130 42l66 50z" fill={FRESH} />
      <rect x="76" y="92" width="108" height="80" fill="#fff" />
      <rect x="92" y="108" width="28" height="26" fill={MINT} />
      <path d="M106 108v26M92 121h28" />
      <rect x="140" y="116" width="28" height="56" fill={BRIGHT} />
      <circle cx="161" cy="146" r="2" fill={INK} />
      <rect x="184" y="120" width="64" height="52" fill={MINT} />
      <path d="M184 137h64M184 154h64M205 120v17M228 120v17M194 137v17M217 137v17M240 137v17M205 154v18M228 154v18" />
      <path d="M204 120V64M260 172V64M196 92h72M196 64h72M204 92l56-28M260 120 204 92" />
    </>
  )
}

/** Delivery truck */
function Truck() {
  return (
    <>
      <rect x="42" y="60" width="140" height="88" rx="4" fill={MINT} />
      <path d="M42 84h140M70 60v88M98 60v88M126 60v88M154 60v88" strokeOpacity=".35" />
      <path d="M182 86h44l34 32v30h-78z" fill={FRESH} />
      <path d="M194 98h26l22 22h-48z" fill="#fff" />
      <path d="M36 148h230" />
      <rect x="254" y="130" width="8" height="8" fill="#fff" />
      {[70, 110, 226].map((x) => (
        <g key={x}>
          <circle cx={x} cy="154" r="18" fill="#fff" />
          <circle cx={x} cy="154" r="6" fill={INK} />
        </g>
      ))}
    </>
  )
}

/** Tractor and a lease key tag */
function Tractor() {
  return (
    <>
      <path d="M112 48h62v56h-62z" fill="#fff" />
      <path d="M104 48h78" strokeWidth="6" />
      <path d="M100 104h128v36H100z" fill={FRESH} />
      <path d="M206 104V70M206 70h8" />
      <path d="M214 116h10M214 126h10" />
      <circle cx="104" cy="134" r="38" fill={MINT} />
      <circle cx="104" cy="134" r="14" fill="#fff" />
      <circle cx="216" cy="150" r="22" fill={MINT} />
      <circle cx="216" cy="150" r="7" fill="#fff" />
      <circle cx="262" cy="42" r="13" fill={BRIGHT} />
      <circle cx="262" cy="38" r="3" fill="#fff" />
      <path d="M262 55v36M262 78h10M262 88h8" />
    </>
  )
}

/** Unpaid invoice with a calendar page */
function Invoice() {
  return (
    <>
      <path d="M66 24h92l26 26v120H66z" fill="#fff" />
      <path d="M158 24v26h26" fill={MINT} />
      <path d="M84 60h40M84 82h80M84 98h80M84 114h80M84 136h24" />
      <rect x="126" y="128" width="40" height="18" rx="3" fill={BRIGHT} />
      <rect x="198" y="84" width="72" height="72" rx="6" fill={MINT} />
      <path d="M198 106h72M216 76v16M252 76v16" />
      <circle cx="234" cy="130" r="15" fill="#fff" />
      <path d="M234 121v9l7 5" />
    </>
  )
}

/** Watch and numbered claim ticket */
function Valuable() {
  return (
    <>
      <path d="M96 62 102 18h36l6 44zM96 122l6 48h36l6-48z" fill={MINT} />
      <circle cx="120" cy="92" r="40" fill={FRESH} />
      <circle cx="120" cy="92" r="29" fill="#fff" />
      <path d="M120 72v20l13 9M160 92h6" />
      <g transform="rotate(5 228 118)">
        <path d="M184 86h88v22a9 9 0 0 0 0 18v22h-88v-22a9 9 0 0 0 0-18z" fill={BRIGHT} />
        <path d="M204 106h48M204 120h48M204 134h26" />
      </g>
    </>
  )
}

const drawings = {
  'money-lending': Income,
  'mortgage-finance': House,
  'asset-finance': Truck,
  'finance-lease': Tractor,
  factoring: Invoice,
  pawnshop: Valuable,
}

export default function SolutionIllustration({ id, className = '' }) {
  const Drawing = drawings[id]
  if (!Drawing) return null
  return (
    <svg
      viewBox="0 0 320 184"
      className={className}
      fill="none"
      stroke={INK}
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <Ground />
      <Drawing />
    </svg>
  )
}
