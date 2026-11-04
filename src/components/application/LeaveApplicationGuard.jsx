import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PrimaryButton, SecondaryButton } from '../portal/ui'

function isInternalAppPath(href) {
  if (!href || typeof href !== 'string') return false
  if (href.startsWith('http') || href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('#')) {
    return false
  }
  return href.startsWith('/')
}

/**
 * Confirms before leaving an unfinished application.
 * Works with BrowserRouter (no data-router / useBlocker required).
 */
export default function LeaveApplicationGuard({ when, t }) {
  const navigate = useNavigate()
  const [pendingPath, setPendingPath] = useState(null)

  useEffect(() => {
    if (!when) return undefined

    const onClick = (event) => {
      if (event.defaultPrevented) return
      if (event.button !== 0) return
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return

      const anchor = event.target?.closest?.('a[href]')
      if (!anchor) return

      const href = anchor.getAttribute('href')
      if (!isInternalAppPath(href)) return

      const url = new URL(href, window.location.origin)
      if (url.origin !== window.location.origin) return
      if (url.pathname === '/apply') return
      if (url.pathname === window.location.pathname && url.search === window.location.search) return

      event.preventDefault()
      event.stopPropagation()
      setPendingPath(`${url.pathname}${url.search}${url.hash}`)
    }

    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [when])

  useEffect(() => {
    if (!when) return undefined
    const onBeforeUnload = (event) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [when])

  if (!pendingPath) return null

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#111814]/45 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-[420px] rounded-[20px] border border-[#E4E9E6] bg-white p-5 shadow-[0_24px_80px_-40px_rgba(17,24,20,0.45)] md:p-6">
        <h2 className="text-[18px] font-semibold tracking-[-0.03em] text-[#111814]">{t('leaveTitle')}</h2>
        <p className="mt-2 text-[14.5px] leading-relaxed text-[#68736C]">{t('leaveBody')}</p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <SecondaryButton type="button" onClick={() => setPendingPath(null)}>
            {t('leaveStay')}
          </SecondaryButton>
          <PrimaryButton
            type="button"
            onClick={() => {
              const next = pendingPath
              setPendingPath(null)
              navigate(next)
            }}
          >
            {t('leaveConfirm')}
          </PrimaryButton>
        </div>
      </div>
    </div>
  )
}
