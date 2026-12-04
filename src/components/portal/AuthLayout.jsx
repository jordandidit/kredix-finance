import { Link } from 'react-router-dom'
import Logo from '../Logo'

export default function AuthLayout({ title, description, children, footer }) {
  return (
    <div className="min-h-svh bg-[#FAFBFA] text-[#111814]">
      <header className="border-b border-[#E4E9E6] bg-white">
        <div className="mx-auto flex max-w-[560px] items-center justify-between px-5 py-3 md:px-0">
          <Logo href="/" />
          <Link to="/" className="inline-flex min-h-11 items-center text-right text-[13px] font-medium text-[#68736C] hover:text-[#073D2D]">
            Back<span className="hidden sm:inline">&nbsp;to Kredix finance</span>
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-[560px] px-5 py-7 md:px-0 md:py-16">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0F6B4F]">Kredix finance account</p>
        <h1 className="mt-2 text-[28px] font-semibold tracking-[-0.04em]">{title}</h1>
        {description ? <div className="mt-2 text-[15px] leading-relaxed text-[#68736C]">{description}</div> : null}
        <div className="mt-8 rounded-[24px] border border-[#E4E9E6] bg-white p-5 shadow-[0_8px_30px_-24px_rgba(17,24,20,0.18)] md:p-8">
          {children}
        </div>
        {footer ? <p className="mt-6 text-center text-[14px] text-[#68736C]">{footer}</p> : null}
      </main>
    </div>
  )
}
