export default function FormSection({ title, description, requiredHint, children }) {
  return (
    <section className="min-w-0 max-w-full space-y-5">
      <div className="min-w-0">
        <h2 className="text-[22px] font-semibold tracking-[-0.03em] text-[#111814] sm:text-[24px] md:text-[26px]">{title}</h2>
        {description ? <p className="mt-1.5 text-[15px] leading-relaxed text-[#68736C]">{description}</p> : null}
        {requiredHint ? (
          <p className="mt-1.5 text-[13px] leading-relaxed text-[#68736C]">
            <span className="font-semibold text-[#B42318]" aria-hidden="true">
              *
            </span>{' '}
            {requiredHint}
          </p>
        ) : null}
      </div>
      {children}
    </section>
  )
}

export function FieldError({ id, message }) {
  if (!message) return null
  return (
    <p id={id} className="mt-1.5 text-[13px] text-[#B42318]" role="alert">
      {message}
    </p>
  )
}

export function RequiredMark() {
  return (
    <span className="ml-0.5 font-semibold text-[#B42318]" aria-hidden="true">
      *
    </span>
  )
}
