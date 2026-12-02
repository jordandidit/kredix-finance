import { useEffect, useId, useRef } from 'react'
import { PrimaryButton, SecondaryButton } from './ui'

/** "Are you sure?" box. Focus starts on the safe choice; Escape cancels; confirms at most once. */
export default function ConfirmDialog({ title, children, confirmLabel, cancelLabel = 'Go back', onConfirm, onCancel }) {
  const titleId = useId()
  const confirmed = useRef(false)

  const confirmOnce = () => {
    if (confirmed.current) return
    confirmed.current = true
    onConfirm()
  }

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onCancel()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onCancel])

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#111814]/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div className="max-h-full w-full max-w-[460px] overflow-y-auto rounded-[20px] border border-[#E4E9E6] bg-white p-5 md:p-6">
        <h2 id={titleId} className="text-[18px] font-semibold text-[#111814]">
          {title}
        </h2>
        <div className="mt-3 text-[14.5px] leading-relaxed text-[#3D4A44]">{children}</div>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <SecondaryButton autoFocus onClick={onCancel}>
            {cancelLabel}
          </SecondaryButton>
          <PrimaryButton onClick={confirmOnce}>{confirmLabel}</PrimaryButton>
        </div>
      </div>
    </div>
  )
}
