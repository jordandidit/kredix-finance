import { Mark } from './Logo'

export default function TestimonialCard({ testimonial }) {
  return (
    <article className="flex h-full w-[300px] shrink-0 flex-col rounded-[24px] border border-line bg-white p-6 md:w-[380px] md:p-7">
      <div className="flex items-center gap-3">
        <img
          src={testimonial.image}
          alt=""
          loading="lazy"
          className="size-12 rounded-full object-cover"
        />
        <div>
          <p className="text-[15px] font-medium">{testimonial.name}</p>
          <p className="text-[13px] text-muted">{testimonial.type}</p>
        </div>
      </div>

      {testimonial.placeholder && (
        <span className="mt-5 inline-flex w-fit rounded-full bg-green-soft px-3 py-1 text-[11px] font-medium uppercase tracking-[0.08em] text-green-dark">
          Customer story placeholder
        </span>
      )}

      <p className="mt-4 flex-1 text-[16px] leading-[1.6] text-ink/85">“{testimonial.quote}”</p>

      <div className="mt-6 flex items-center gap-2 text-[12px] text-muted">
        <Mark className="size-4" />
        Kredix finance
      </div>
    </article>
  )
}
