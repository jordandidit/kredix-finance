import { Link } from 'react-router-dom'
import { BRAND_NAME } from '../data/brand'

export function Mark({ className = 'size-8' }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <rect width="48" height="48" rx="14" fill="#43D17A" />
      <path
        fill="#073D2D"
        d="M14 11h6.3v8.8L30.4 11h8.1L24.9 23.4 39.6 37H31.2L20.3 26.1V37H14z"
      />
    </svg>
  )
}

export default function Logo({ inverted = false, className = '', href = '#top' }) {
  const classes = `inline-flex items-center gap-2.5 ${className}`
  const inner = (
    <>
      <Mark className="size-[34px]" />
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
