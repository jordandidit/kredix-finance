import { Link } from 'react-router-dom'
import { BRAND_NAME } from '../data/brand'

export function Mark({ className = 'size-8' }) {
  return (
    <svg viewBox="0 0 501 368" className={className} aria-hidden="true">
      <path
        fill="#43D17A"
        fillRule="evenodd"
        d="M86.0 192.2L98.5 202.8L111.0 215.0L122.2 228.0L133.2 243.2L225.0 342.8L232.5 348.8L240.5 353.8L250.5 358.8L268.5 364.8L280.2 366.8L293.2 367.8L379.2 367.5L366.5 362.0L349.8 353.0L338.5 345.8L322.2 333.0L311.5 322.8L222.2 230.0L212.0 221.0L197.0 211.0L182.8 204.0L172.0 200.0L148.0 194.0L131.2 192.0L116.2 191.2zM216.5 190.5L283.0 251.5L283.8 251.5L284.2 206.0L382.0 206.0L390.0 204.8L395.5 202.8L402.8 198.5L410.8 191.8L474.5 123.5L474.5 122.5L296.2 122.5L290.0 123.2L284.5 125.0L278.8 128.0L270.0 135.0L222.0 184.0zM500.8 0.2L294.8 -0.2L283.5 1.0L272.5 4.0L256.2 12.2L236.5 28.0L82.0 184.5L82.8 185.0L106.2 183.0L134.5 182.8L153.8 183.8L187.2 187.8L277.8 96.2L285.8 89.0L292.0 85.8L299.8 84.2L407.5 84.2L412.8 83.8L418.0 81.8L425.2 77.8L430.2 73.5zM115.5 -0.2L-0.5 0.2L0.0 367.8L50.2 367.8L116.0 312.5L115.8 251.8L50.5 185.5L58.5 176.8L116.0 120.2z"
      />
    </svg>
  )
}

export default function Logo({ inverted = false, className = '', href = '#top' }) {
  const classes = `inline-flex min-h-11 items-center gap-2.5 ${className}`
  const inner = (
    <>
      <Mark className="size-10" />
      <span
        className={`whitespace-nowrap text-[17px] font-semibold leading-none tracking-[-0.045em] md:text-[18px] ${
          inverted ? 'text-white' : 'text-forest'
        }`}
      >
        {BRAND_NAME}
      </span>
    </>
  )

  if (href.startsWith('/') && !href.startsWith('//')) {
    return (
      <Link to={href} className={classes} aria-label={`${BRAND_NAME} home`}>
        {inner}
      </Link>
    )
  }

  return (
    <a href={href} className={classes} aria-label={`${BRAND_NAME} home`}>
      {inner}
    </a>
  )
}
