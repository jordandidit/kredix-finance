import { useEffect, useRef, useState } from 'react'
import { Download } from 'lucide-react'
import { SecondaryButton } from '../portal/ui'

/**
 * Dropdown to export the current report as Excel (.xls) or PDF (print dialog).
 */
export default function ReportExportButton({
  disabled = false,
  onExportExcel,
  onExportPdf,
  label = 'Export report',
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const onDoc = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false)
    }
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={rootRef} className="relative inline-flex">
      <SecondaryButton
        type="button"
        disabled={disabled}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex items-center gap-2"
      >
        <Download className="size-4" aria-hidden />
        {label}
      </SecondaryButton>
      {open ? (
        <div
          className="absolute right-0 z-20 mt-2 min-w-[180px] overflow-hidden rounded-[12px] border border-[#E4E9E6] bg-white py-1 shadow-[0_16px_40px_-24px_rgba(17,24,20,0.45)]"
          role="menu"
        >
          <button
            type="button"
            role="menuitem"
            className="block w-full px-3 py-2.5 text-left text-[13.5px] font-medium text-[#3D4A44] hover:bg-[#F3F8F5]"
            onClick={() => {
              setOpen(false)
              onExportExcel?.()
            }}
          >
            Excel (.xls)
          </button>
          <button
            type="button"
            role="menuitem"
            className="block w-full px-3 py-2.5 text-left text-[13.5px] font-medium text-[#3D4A44] hover:bg-[#F3F8F5]"
            onClick={() => {
              setOpen(false)
              onExportPdf?.()
            }}
          >
            PDF (.pdf)
          </button>
        </div>
      ) : null}
    </div>
  )
}
