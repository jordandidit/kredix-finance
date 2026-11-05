import { Link } from 'react-router-dom'
import { AlertTriangle, ChevronRight } from 'lucide-react'
import { PrimaryButton, SecondaryButton } from '../../portal/ui'

function focusAttentionTarget(item) {
  const anchor = item?.anchor
  if (!anchor) return false
  const el = document.getElementById(anchor)
  if (!el) return false
  el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  el.classList.add('ring-2', 'ring-[#EF4444]', 'ring-offset-2')
  window.setTimeout(() => {
    el.classList.remove('ring-2', 'ring-[#EF4444]', 'ring-offset-2')
  }, 1600)
  if (item.openAppraisal) {
    const toggle = el.querySelector('[data-appraisal-toggle="true"]')
    if (toggle && toggle.getAttribute('aria-expanded') !== 'true') {
      toggle.click()
    }
  }
  const focusable = el.querySelector?.('input, select, textarea, button:not([data-appraisal-toggle])')
  if (focusable && typeof focusable.focus === 'function') {
    try {
      focusable.focus({ preventScroll: true })
    } catch {
      focusable.focus()
    }
  }
  return true
}

/**
 * Sticky-above-tabs checklist of unchecked work (CRB, docs, scoring, security).
 * Opens the right tab and scrolls to the exact box.
 */
export default function OfficerAttentionBanner({ items = [], onOpenTab }) {
  if (!Array.isArray(items) || !items.length) return null

  const go = (item) => {
    if (item.href) return
    if (!item.tab || !onOpenTab) return
    onOpenTab(item.tab, item.anchor || null, item)
    const tryFocus = () => focusAttentionTarget(item)
    window.requestAnimationFrame(() => {
      if (tryFocus()) return
      ;[80, 200, 450, 800].forEach((ms) => window.setTimeout(tryFocus, ms))
    })
  }

  return (
    <div className="mb-5 rounded-[18px] border border-[#F0C7C3] bg-[#FFF7F6] p-4 shadow-[0_1px_2px_rgba(180,35,24,0.06)] md:p-5">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-[#FDECEC] text-[#B42318]">
          <AlertTriangle className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold text-[#8F2F28]">
            Action needed on this file
            <span className="ml-2 text-[12.5px] font-medium text-[#B42318]">{items.length}</span>
          </h2>
          <p className="mt-1 text-[13.5px] leading-relaxed text-[#7A3B35]">
            These checks are still open. Open each item from here — you should not need to hunt
            through tabs to find them.
          </p>
        </div>
      </div>

      <ul className="mt-4 space-y-2.5">
        {items.map((item) => {
          const action = item.href ? (
            <Link to={item.href}>
              <PrimaryButton type="button" className="whitespace-nowrap">
                {item.cta || 'Open'}
              </PrimaryButton>
            </Link>
          ) : item.tab && onOpenTab ? (
            <PrimaryButton type="button" className="whitespace-nowrap" onClick={() => go(item)}>
              {item.cta || 'Open'}
            </PrimaryButton>
          ) : null

          return (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#F0C7C3] bg-white px-3.5 py-3"
            >
              <button
                type="button"
                className="min-w-0 flex-1 text-left"
                onClick={() => go(item)}
                disabled={Boolean(item.href) || !item.tab || !onOpenTab}
              >
                <p className="flex items-center gap-1.5 text-[14px] font-semibold text-[#111814]">
                  {item.title}
                  {item.tab && !item.href ? (
                    <ChevronRight className="size-3.5 shrink-0 text-[#B42318]" aria-hidden />
                  ) : null}
                </p>
                {item.body ? (
                  <p className="mt-0.5 text-[13px] leading-relaxed text-[#68736C]">{item.body}</p>
                ) : null}
              </button>
              {action || (
                <SecondaryButton type="button" disabled>
                  {item.cta || 'Open'}
                </SecondaryButton>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
