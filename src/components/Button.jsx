import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'

const variants = {
  // Deep forest green — primary dark action
  black: 'bg-forest text-white hover:bg-[#0a4d39]',
  dark: 'bg-forest text-white hover:bg-[#0a4d39]',
  // Bright fintech green — primary highlight action
  green: 'bg-bright text-forest hover:bg-fresh',
  kredix: 'bg-kredix text-white hover:bg-[#0d5f46]',
  white: 'bg-white text-forest border border-line hover:border-fresh/60',
  light: 'bg-white/80 text-forest hover:bg-white',
  ghost: 'bg-transparent text-forest hover:bg-forest/5',
}

const sizes = {
  sm: 'h-10 px-4 text-[13.5px]',
  md: 'h-12 px-6 text-[14.5px]',
  lg: 'h-[54px] px-7 text-[15px]',
}

export default function Button({
  children,
  href,
  variant = 'black',
  size = 'md',
  arrow = false,
  className = '',
  full = false,
  ...rest
}) {
  const classes = [
    'group inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap',
    'transition-[transform,background-color,border-color,box-shadow] duration-200 ease-out',
    'hover:-translate-y-[2px] active:translate-y-0 active:scale-[0.99]',
    variants[variant],
    sizes[size],
    full ? 'w-full' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  const content = (
    <>
      <span>{children}</span>
      {arrow && (
        <ArrowRight
          className="size-4 transition-transform duration-200 group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      )}
    </>
  )

  if (href) {
    const internal = href.startsWith('/') && !href.startsWith('//')
    if (internal) {
      return (
        <Link to={href} className={classes} {...rest}>
          {content}
        </Link>
      )
    }
    return (
      <a href={href} className={classes} {...rest}>
        {content}
      </a>
    )
  }

  return (
    <button type="button" className={classes} {...rest}>
      {content}
    </button>
  )
}
