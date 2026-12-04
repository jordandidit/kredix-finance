import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-[520px] flex-col items-center justify-center px-5 text-center">
      <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#68736C]">404</p>
      <h1 className="mt-3 text-[26px] font-semibold tracking-[-0.04em] text-[#073D2D]">Page not found</h1>
      <p className="mt-3 text-[14.5px] leading-relaxed text-[#68736C]">
        That address is not a Kredix page. Use My loans or Apply for loan to continue.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link
          to="/"
          className="inline-flex min-h-12 items-center rounded-full bg-[#073D2D] px-6 text-[14.5px] font-semibold text-white"
        >
          Home
        </Link>
        <Link
          to="/loans"
          className="inline-flex min-h-12 items-center rounded-full border border-[#DDE4DF] px-6 text-[14.5px] font-semibold"
        >
          My loans
        </Link>
      </div>
    </div>
  )
}
