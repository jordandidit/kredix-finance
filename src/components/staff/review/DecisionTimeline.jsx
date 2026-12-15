import { buildDecisionSteps, isTerminalTimeline } from '../../../utils/decisionTimeline'
import { formatDateTime } from '../../../utils/money'

function stepState(index, currentIndex, terminal) {
  if (index < currentIndex) return 'done'
  if (index === currentIndex) return terminal ? 'done' : 'current'
  return 'upcoming'
}

export default function DecisionTimeline({
  loan,
  reviews = [],
  assessment = null,
  creditReview = null,
  committeeReferral = null,
  governanceDecisions = [],
}) {
  const steps = buildDecisionSteps(loan, {
    reviews,
    assessment,
    creditReview,
    committeeReferral,
    governanceDecisions,
  })
  const firstOpen = steps.findIndex((step) => !step.complete)
  const terminal = isTerminalTimeline(loan, steps)
  const currentIndex = firstOpen === -1 ? steps.length - 1 : firstOpen

  return (
    <ol className="relative ml-1 space-y-0">
      {steps.map((step, index) => {
        const state = stepState(index, currentIndex, terminal && firstOpen === -1)
        const last = index === steps.length - 1
        const lineFilled = state === 'done'
        return (
          <li key={step.id} className="relative flex gap-3.5 pb-5 last:pb-0" aria-current={state === 'current' ? 'step' : undefined}>
            {!last ? (
              <span className="absolute left-[9px] top-5 h-[calc(100%-6px)] w-[2px] overflow-hidden rounded-full bg-[#E4E9E6]" aria-hidden>
                {lineFilled ? <span className="absolute inset-0 bg-[#43D17A]" /> : null}
                {state === 'current' ? (
                  <span className="absolute inset-x-0 top-0 h-1/2 animate-pulse bg-[#43D17A]" />
                ) : null}
              </span>
            ) : null}
            <span
              className={`relative z-[1] mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full ${
                state === 'done'
                  ? 'bg-[#43D17A] shadow-[0_0_0_4px_rgba(67,209,122,0.16)]'
                  : state === 'current'
                    ? 'bg-white ring-2 ring-[#43D17A] shadow-[0_0_0_4px_rgba(67,209,122,0.12)]'
                    : 'bg-white ring-2 ring-[#DCE5E0]'
              }`}
            >
              {state === 'done' ? (
                <span className="size-1.5 rounded-full bg-white" />
              ) : state === 'current' ? (
                <span className="size-2 animate-pulse rounded-full bg-[#43D17A]" />
              ) : null}
            </span>
            <div className="min-w-0 pt-px">
              <p
                className={`text-[13.5px] font-semibold ${
                  state === 'done'
                    ? 'text-[#0F6B4F]'
                    : state === 'current'
                      ? 'text-[#073D2D]'
                      : 'text-[#9AA59E]'
                }`}
              >
                {step.label}
              </p>
              {step.at ? (
                <p className="text-[12px] text-[#68736C]">
                  {formatDateTime(step.at)}
                  {step.by ? ` · ${step.by}` : ''}
                </p>
              ) : state === 'current' ? (
                <p className="text-[12px] font-medium text-[#0F6B4F]">In progress</p>
              ) : state === 'upcoming' ? (
                <p className="text-[12px] text-[#9AA59E]">Upcoming</p>
              ) : null}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
