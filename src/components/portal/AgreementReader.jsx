import { useRef } from 'react'
import { ArrowLeft, CheckCircle2, ChevronRight, FileText, X } from 'lucide-react'

function displayValue(value, label) {
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (typeof value === 'number' && Math.abs(value) >= 1000 && /amount|principal|balance|payment|fee|cost|interest|total/i.test(label)) {
    return value.toLocaleString('en-US', { maximumSignificantDigits: 21 })
  }
  return value
}

function Fields({ fields, depth = 0 }) {
  let section = 0
  return (
    <dl className="divide-y divide-[#E4E9E6]">
      {fields.map(({ label, content }, index) => {
        const group = Array.isArray(content)
        const long = typeof content === 'string' && (content.length > 60 || content.includes('\n'))
        const layout = long ? 'space-y-1' : 'sm:flex sm:items-baseline sm:justify-between sm:gap-6'
        return (
          <div key={index} className={group ? 'py-5' : 'py-3 ' + layout}>
            <dt className={group ? 'mb-2 flex items-center gap-3 font-semibold text-[#073D2D]' : 'text-sm text-[#52665E]'}>
              {group && depth === 0 && (
                <span className="rounded-lg bg-[#EAF5EF] px-2 py-1 text-xs tabular-nums">
                  {String(++section).padStart(2, '0')}
                </span>
              )}
              {label}
            </dt>
            <dd className={group ? 'rounded-xl bg-[#F7FAF8] px-4' : 'whitespace-pre-wrap text-[15px] leading-6 text-[#152F25] tabular-nums'}>
              {group ? <Fields fields={content} depth={depth + 1} /> : displayValue(content, label)}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

export default function AgreementReader({ terms, number, version, reviewed, onOpen }) {
  const dialog = useRef(null)
  const body = useRef(null)
  const Icon = reviewed ? CheckCircle2 : FileText
  const close = () => dialog.current.close()
  const open = () => {
    dialog.current.showModal()
    body.current.scrollTop = 0
    body.current.focus()
    onOpen()
  }

  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={open}
        className="mt-5 flex w-full items-center gap-3 rounded-2xl border border-[#BADBCC] bg-[#EFF8F3] p-4 text-left text-[#073D2D] transition-colors hover:bg-[#E1F2E8]">
        <Icon aria-hidden="true" className="shrink-0" />
        <span className="flex-1">
          <span className="block font-semibold">View agreement</span>
          <span className="mt-0.5 block text-sm text-[#426657]">
            {reviewed ? 'Already opened. Read the terms again.' : 'Read the full terms before accepting.'}
          </span>
        </span>
        <ChevronRight aria-hidden="true" className="shrink-0" />
      </button>
      <dialog ref={dialog} aria-labelledby="agreement-title"
        className="fixed inset-0 m-auto h-dvh max-h-dvh w-full max-w-none overflow-hidden bg-white p-0 shadow-2xl backdrop:bg-[#021F18]/60 backdrop:backdrop-blur-sm sm:h-[88dvh] sm:max-w-2xl sm:rounded-3xl">
        <div className="flex h-full flex-col">
          <header className="flex items-center justify-between gap-4 bg-[#073D2D] px-5 py-5 text-white sm:px-8">
            <div className="min-w-0 wrap-anywhere">
              <h2 id="agreement-title" className="text-xl font-semibold">Loan agreement</h2>
              <p className="mt-1 text-sm text-[#C4E8D7]">
                {[number, version != null && `Version ${version}`].filter(Boolean).join(' · ')}
              </p>
            </div>
            <button type="button" onClick={close} aria-label="Close agreement"
              className="grid size-11 shrink-0 place-items-center rounded-full bg-white/10 hover:bg-white/20">
              <X size={20} />
            </button>
          </header>
          <article ref={body} tabIndex={0} aria-label="Agreement terms"
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-3 wrap-anywhere focus-visible:outline-offset-[-3px] sm:px-8">
            {Array.isArray(terms) ? <Fields fields={terms} /> :
              <p className="whitespace-pre-wrap py-4 text-[16px] leading-7 text-[#152F25]">{terms}</p>}
          </article>
          <footer className="border-t border-[#E4E9E6] px-5 py-4 sm:px-8">
            <button type="button" onClick={close}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-[14px] bg-[#073D2D] font-semibold text-white hover:bg-[#10533E]">
              <ArrowLeft size={18} aria-hidden="true" /> Back to offer
            </button>
          </footer>
        </div>
      </dialog>
    </>
  )
}
