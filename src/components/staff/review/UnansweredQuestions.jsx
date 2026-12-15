import { enumLabel } from '../../../utils/displayLabels.js'
import { CircleHelp } from 'lucide-react'
import {
  scoringText,
  collectUnansweredQuestions,
  questionForInput,
  resolveAppraisalJumpPath,
} from './ratiosForm'

export default function UnansweredQuestions({ result, onReviewFacts, onJumpToInput }) {
  const groups = collectUnansweredQuestions(result)
  if (!groups.length) return null
  const total = groups.reduce((sum, group) => sum + group.questions.length, 0)
  const canJump = Boolean(onJumpToInput || onReviewFacts)

  const goTo = (input) => {
    const path = resolveAppraisalJumpPath(input) || input
    if (onJumpToInput) onJumpToInput(path)
    else if (onReviewFacts) onReviewFacts(path)
  }

  return (
    <div className="rounded-[20px] border border-[#F3D9A4] bg-[#FFF8E8] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <CircleHelp className="mt-0.5 size-4 shrink-0 text-[#7A5B00]" aria-hidden />
          <div>
            <h3 className="text-[15px] font-semibold text-[#7A5B00]">
              Unanswered questions
              <span className="ml-2 text-[12.5px] font-medium text-[#9A7A32]">{total}</span>
            </h3>
            <p className="mt-1 max-w-[640px] text-[13.5px] leading-relaxed text-[#5C4A18]">
              {canJump
                ? 'Click a question to jump to that appraisal field. Fill it in, then run analysis again to update the score.'
                : 'These gaps are why a C is incomplete or scored without that answer. Filling them and running analysis again is the only way the score changes.'}
            </p>
          </div>
        </div>
        {onReviewFacts ? (
          <button
            type="button"
            className="rounded-full border border-[#E8C56B] bg-white px-3.5 py-1.5 text-[13px] font-semibold text-[#7A5B00] hover:bg-[#FFF1CC]"
            onClick={() => onReviewFacts()}
          >
            Review appraisal facts
          </button>
        ) : null}
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        {groups.map((group) => {
          const incomplete = String(group.status || '').toUpperCase() === 'INCOMPLETE'
          return (
          <div
            key={group.key}
            className={`rounded-[14px] border bg-white px-4 py-3 ${
              incomplete ? 'border-[#EF4444] ring-1 ring-[#F0C7C3]' : 'border-[#F3D9A4]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[13.5px] font-semibold text-[#111814]">{scoringText(group.name)}</p>
              {group.status ? (
                <span
                  className={`text-[11px] font-semibold uppercase tracking-[0.06em] ${
                    incomplete ? 'text-[#B42318]' : 'text-[#9A7A32]'
                  }`}
                >
                  {enumLabel(group.status)}
                </span>
              ) : null}
            </div>
            <ul className="mt-2 space-y-1.5">
              {group.questions.map((item) => {
                const label = item.question || questionForInput(item.input)
                if (!canJump) {
                  return (
                    <li
                      key={`${group.key}-${item.input}`}
                      className="rounded-[10px] border border-[#F0C7C3] bg-[#FDECEC] px-2.5 py-1.5 text-[13.5px] leading-relaxed text-[#B42318]"
                    >
                      {scoringText(label)}
                    </li>
                  )
                }
                return (
                  <li key={`${group.key}-${item.input}`}>
                    <button
                      type="button"
                      onClick={() => goTo(item.input)}
                      className="group flex w-full items-start gap-2 rounded-[10px] border border-[#F0C7C3] bg-[#FDECEC] px-2.5 py-1.5 text-left text-[13.5px] leading-relaxed text-[#B42318] transition-colors hover:border-[#E5A39D] hover:bg-[#FCE4E4]"
                    >
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#EF4444]" aria-hidden />
                      <span className="min-w-0 flex-1 font-medium underline-offset-2 group-hover:underline">{scoringText(label)}</span>
                      <span className="shrink-0 text-[12px] font-semibold text-[#B42318] opacity-70 transition-opacity group-hover:opacity-100">
                        Go
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
          )
        })}
      </div>
    </div>
  )
}
