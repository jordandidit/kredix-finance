export default function FormSection({ title, description, requiredHint, children }) {
  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-[24px] font-semibold tracking-[-0.03em] text-[#111814] md:text-[26px]">{title}</h2>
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
