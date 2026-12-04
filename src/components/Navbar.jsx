import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Menu, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import Container from './Container'
import Logo from './Logo'
import Button from './Button'
import { navLinks } from '../data/navigation'
import { premiumEase } from '../lib/motion'
import { useAuth } from '../auth/AuthContext'

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const { isAuthenticated, homePath } = useAuth()
  const accountHref = isAuthenticated ? homePath : '/login'
  const accountLabel = isAuthenticated ? 'Account' : 'Sign in'

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [open])

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth >= 900) setOpen(false)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const handleMobileLink = (event, href) => {
    if (!href.startsWith('#')) return
    event.preventDefault()
    setOpen(false)
    window.setTimeout(() => {
      const target = document.querySelector(href)
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' })
        window.history.replaceState(null, '', href)
      }
    }, 60)
  }

  const solid = scrolled || open

  return (
    <motion.header
      className="fixed inset-x-0 top-0 z-50"
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, ease: premiumEase }}
    >
      <div
        className={`transition-[background-color,border-color,backdrop-filter] duration-500 ${
          solid
            ? 'border-b border-line bg-white/85 backdrop-blur-[18px]'
            : 'border-b border-transparent bg-cream/40 backdrop-blur-[2px]'
        }`}
      >
        <Container>
          <nav className="flex h-16 md:h-[76px] items-center justify-between gap-6" aria-label="Primary">
            <Logo />

            <ul className="hidden items-center gap-8 nav:flex">
              {navLinks.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    className="text-[13.5px] font-medium text-forest/65 transition-colors duration-200 hover:text-forest"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>

            <div className="flex items-center gap-2">
              <Link
                to={accountHref}
                className="hidden px-2 py-3 text-[13.5px] font-medium text-forest/65 transition-colors hover:text-forest sm:inline"
              >
                {accountLabel}
              </Link>
              <Button href="/apply" variant="green" size="sm" className="max-sm:hidden">
                Apply for loan
              </Button>
              <button
                type="button"
                className="inline-flex size-11 items-center justify-center rounded-full border border-line bg-white/80 text-forest nav:hidden"
                aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={open}
                aria-controls="mobile-nav"
                onClick={() => setOpen((v) => !v)}
              >
                {open ? <X className="size-5" /> : <Menu className="size-5" />}
              </button>
            </div>
          </nav>
        </Container>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-nav"
            className="absolute inset-x-0 top-full h-[calc(100dvh-64px)] md:h-[calc(100dvh-76px)] overflow-y-auto border-t border-line bg-cream nav:hidden"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3, ease: premiumEase }}
          >
            <Container className="flex min-h-full flex-col py-6 md:py-8">
              <ul className="space-y-1">
                {navLinks.map((link, i) => (
                  <motion.li
                    key={link.href}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, ease: premiumEase, delay: 0.05 + i * 0.05 }}
                  >
                    <a
                      href={link.href}
                      onClick={(event) => handleMobileLink(event, link.href)}
                      className="block rounded-2xl px-3 py-3.5 text-[22px] font-semibold tracking-[-0.03em] text-forest transition-colors hover:bg-mint"
                    >
                      {link.label}
                    </a>
                  </motion.li>
                ))}
              </ul>
              <div className="mt-auto space-y-3 pt-8">
                <Button href={accountHref} variant="white" size="lg" full onClick={() => setOpen(false)}>
                  {accountLabel}
                </Button>
                <Button href="/apply" variant="green" size="lg" full onClick={() => setOpen(false)}>
                  Apply for loan
                </Button>
              </div>
            </Container>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  )
}
