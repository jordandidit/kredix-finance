import { formatMoney } from '../../utils/money'
import {
  AGREEMENT_STATUS_LABELS,
  ASSESSMENT_OUTCOME_LABELS,
  DOCUMENT_STATUS_LABELS,
  LOAN_STATUS_LABELS,
  assessmentOutcomeForDisplay,
} from '../../constants/lending'
import { productLabel as sharedProductLabel } from '../../utils/displayLabels'
import BrandLoader from './BrandLoader'

const STATUS_TONES = {
  PENDING: 'bg-[#EEF3F0] text-[#3D4A44]',
  AWAITING_BORROWER_INFORMATION: 'bg-[#FFF4D6] text-[#7A5B00]',
  OFFERED: 'bg-[#E8F1FF] text-[#1849A9]',
  READY_TO_DISBURSE: 'bg-[#FFF4D6] text-[#7A5B00]',
  DISBURSED: 'bg-[#EEF3F0] text-[#3D4A44]',
  ACTIVE: 'bg-[#E9F8EF] text-[#0F6B4F]',
  OVERDUE: 'bg-[#FDECEC] text-[#B42318]',
  DEFAULTED: 'bg-[#FDECEC] text-[#B42318]',
  PAID: 'bg-[#E9F8EF] text-[#0F6B4F]',
  EXPIRED: 'bg-[#EEF3F0] text-[#3D4A44]',
  MORE_INFORMATION_REQUIRED: 'bg-[#FFF4D6] text-[#7A5B00]',
  REVIEW_REQUIRED: 'bg-[#E8F1FF] text-[#1849A9]',
  READY_FOR_REVIEW: 'bg-[#EEF3F0] text-[#3D4A44]',
  REVIEWED: 'bg-[#E9F8EF] text-[#0F6B4F]',
  UPLOADED: 'bg-[#EEF3F0] text-[#3D4A44]',
  VERIFIED: 'bg-[#E9F8EF] text-[#0F6B4F]',
  REJECTED: 'bg-[#FDECEC] text-[#B42318]',
  GENERATED: 'bg-[#E8F1FF] text-[#1849A9]',
  ACCEPTED: 'bg-[#E9F8EF] text-[#0F6B4F]',
  AUTHORIZED: 'bg-[#E9F8EF] text-[#0F6B4F]',
  VOIDED: 'bg-[#EEF3F0] text-[#3D4A44]',
}

export function StatusBadge({ value, labels = LOAN_STATUS_LABELS }) {
  if (!value) return null
  const tone = STATUS_TONES[value] || 'bg-[#EEF3F0] text-[#3D4A44]'
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-[12px] font-semibold ${tone}`}>
      {labels[value] || value}
    </span>
  )
}

export function AssessmentBadge({ value, loan }) {
  const display = assessmentOutcomeForDisplay(loan, value)
  return <StatusBadge value={display} labels={ASSESSMENT_OUTCOME_LABELS} />
}

export function DocumentStatusBadge({ value }) {
  return <StatusBadge value={value} labels={DOCUMENT_STATUS_LABELS} />
}

export function AgreementStatusBadge({ value }) {
  return <StatusBadge value={value} labels={AGREEMENT_STATUS_LABELS} />
}

export function Money({ value, currency = 'RWF', className = '' }) {
  return <span className={`tabular-nums ${className}`}>{formatMoney(value, currency)}</span>
}

export function productLabel(value) {
  return sharedProductLabel(value)
}

export function Alert({ tone = 'error', children }) {
  const styles = {
    error: 'border-[#F0C7C3] bg-[#FDECEC] text-[#B42318]',
    warning: 'border-[#F3D9A4] bg-[#FFF8E8] text-[#7A5B00]',
    info: 'border-[#D6E4F5] bg-[#F3F8FF] text-[#1849A9]',
    success: 'border-[#CDEAD9] bg-[#E9F8EF] text-[#0F6B4F]',
  }
  return (
    <div className={`whitespace-pre-line rounded-[14px] border px-4 py-3 text-[14px] leading-relaxed ${styles[tone]}`}>
      {children}
    </div>
  )
}

export function Field({ label, children, hint }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[14px] font-medium text-[#111814]">{label}</span>
      {children}
      {hint ? <span className="mt-1.5 block text-[12.5px] text-[#68736C]">{hint}</span> : null}
    </label>
  )
}

export const inputClass =
  'h-12 w-full rounded-[12px] border border-[#DDE4DF] bg-white px-3.5 text-[15px] text-[#111814] placeholder:text-[#9AA59E] focus:border-[#0F6B4F] focus:outline-none focus:shadow-[0_0_0_3px_rgba(15,107,79,0.08)]'

export const textareaClass =
  'w-full rounded-[12px] border border-[#DDE4DF] bg-white px-3.5 py-3 text-[15px] text-[#111814] focus:border-[#0F6B4F] focus:outline-none focus:shadow-[0_0_0_3px_rgba(15,107,79,0.08)]'

export function PrimaryButton({ children, className = '', ...props }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-12 items-center justify-center rounded-[14px] bg-[#073D2D] px-6 text-[14.5px] font-semibold text-white transition-[opacity,transform] duration-150 hover:opacity-95 active:scale-[0.99] disabled:opacity-60 ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}

export function SecondaryButton({ children, className = '', ...props }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-12 items-center justify-center rounded-[14px] border border-[#DDE4DF] bg-white px-5 text-[14.5px] font-semibold text-[#111814] transition-colors duration-150 hover:border-[#0F6B4F]/35 hover:bg-[#F7F9F8] disabled:opacity-60 ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}

export function DestructiveButton({ children, className = '', ...props }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-12 items-center justify-center rounded-[14px] border border-[#F0C7C3] bg-[#FDECEC] px-5 text-[14.5px] font-semibold text-[#B42318] disabled:opacity-60 ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}

export function Card({ children, className = '' }) {
  return (
    <div className={`rounded-[18px] border border-[#E4E9E6] bg-white p-5 shadow-[0_1px_2px_rgba(7,61,45,0.04),0_10px_28px_-20px_rgba(7,61,45,0.18)] md:p-6 ${className}`}>
      {children}
    </div>
  )
}

export function EmptyState({ title, body, action }) {
  return (
    <Card className="text-center">
      <h2 className="text-[18px] font-semibold tracking-[-0.03em] text-[#073D2D]">{title}</h2>
      {body ? <p className="mt-2 text-[14.5px] leading-relaxed text-[#5C6B64]">{body}</p> : null}
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </Card>
  )
}

export function Notice({ tone = 'info', title, children, action }) {
  const styles = {
    error: 'border-[#F0C7C3] bg-[#FDECEC]',
    warning: 'border-[#F3D9A4] bg-[#FFF8E8]',
    info: 'border-[#D6E4F5] bg-[#F3F8FF]',
    success: 'border-[#CDEAD9] bg-[#E9F8EF]',
    neutral: 'border-[#E4E9E6] bg-[#F7F9F8]',
  }
  const titleStyles = {
    error: 'text-[#B42318]',
    warning: 'text-[#7A5B00]',
    info: 'text-[#1849A9]',
    success: 'text-[#0F6B4F]',
    neutral: 'text-[#073D2D]',
  }
  const bodyStyles = {
    error: 'text-[#8F2F28]',
    warning: 'text-[#7A5B00]',
    info: 'text-[#143B82]',
    success: 'text-[#0F6B4F]',
    neutral: 'text-[#5C6B64]',
  }
  return (
    <div className={`rounded-[16px] border px-4 py-4 md:px-5 ${styles[tone] || styles.info}`}>
      {title ? <p className={`text-[15px] font-semibold tracking-[-0.02em] ${titleStyles[tone]}`}>{title}</p> : null}
      {children ? (
        <div className={`text-[13.5px] leading-relaxed ${title ? 'mt-1.5' : ''} ${bodyStyles[tone]}`}>{children}</div>
      ) : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  )
}

/** Prominent borrower/staff “what to do next” surface. */
export function NextActionCard({ tone = 'info', title, body, action }) {
  return <Notice tone={tone} title={title} action={action}>{body}</Notice>
}

export function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded-[12px] bg-[#E8EEEA] ${className}`} aria-hidden />
}

export function DefinitionList({ items }) {
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      {items
        .filter((item) => item && (item.value !== undefined || item.children))
        .map((item) => (
          <div key={item.label} className={item.wide ? 'sm:col-span-2' : ''}>
            <dt className="text-[12px] uppercase tracking-[0.08em] text-[#68736C]">{item.label}</dt>
            <dd className="mt-1 text-[15px] font-medium text-[#111814]">{item.children ?? item.value ?? '—'}</dd>
          </div>
        ))}
    </dl>
  )
}

export function PageHeader({ eyebrow, title, description, actions, dense = false }) {
  return (
    <div
      className={`flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between ${
        dense ? 'mb-4' : 'mb-6 sm:mb-8'
      }`}
    >
      <div>
        {eyebrow ? (
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0F6B4F]">{eyebrow}</p>
        ) : null}
        <h1
          className={`mt-1 font-semibold tracking-[-0.04em] text-[#111814] ${
            dense ? 'text-[22px] md:text-[24px]' : 'text-[28px]'
          }`}
        >
          {title}
        </h1>
        {description ? (
          <p className={`mt-1.5 max-w-[720px] leading-relaxed text-[#68736C] ${dense ? 'text-[13.5px]' : 'text-[15px]'}`}>
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  )
}

export function LoadingScreen({ label = 'Loading' }) {
  return <BrandLoader label={label} />
}
