import { useCallback, useEffect, useRef, useState } from 'react'
import { userMessageFromError } from '../../../api/errors'
import { DOCUMENT_TYPE_LABELS } from '../../../constants/lending'
import { getAppraisalChecklist, getAppraisalChecklistHistory } from '../../../services/adminLendingService'
import {
  ANSWER_LABELS,
  applicableSections,
  suggestedDrafts,
  completion,
  checklistChanges,
  disagreesWithSystem,
  effectiveAnswer,
  groupBySection,
  needsRemark,
} from '../../../utils/appraisalChecklist'
import { formatDateTime } from '../../../utils/money'
import { Alert, Card, PrimaryButton, SecondaryButton, inputClass, textareaClass } from '../../portal/ui'
import { ActionFeedback } from './ActionFeedback'

const FACT_LABELS = {
  SATISFIED: 'System record: done',
  NOT_SATISFIED: 'System record: not done',
  INDETERMINATE: 'System record: not certain',
}

/** "PASSPORT_PHOTO: 1 verified" -> "Passport photo: 1 verified" */
function factDetail(detail) {
  const [type, ...rest] = String(detail || '').split(':')
  return DOCUMENT_TYPE_LABELS[type] ? `${DOCUMENT_TYPE_LABELS[type]}:${rest.join(':')}` : detail || ''
}

function staffLabel(id, currentUserId) {
  if (!id) return 'Unknown'
  return id === currentUserId ? 'You' : `Staff ${String(id).slice(0, 8)}`
}

/**
 * Loan appraisal checklist. Officers with RECOMMEND_LOAN answer; other staff read.
 * Stays mounted while hidden so unsaved answers survive switching tabs.
 */
export default function AppraisalChecklistPanel({
  loanId,
  employmentStatus,
  active,
  canEdit,
  hasActiveRequest,
  currentUserId,
  busy,
  onSave,
}) {
  const [checklist, setChecklist] = useState(null)
  const [drafts, setDrafts] = useState({})
  const [error, setError] = useState('')
  const [history, setHistory] = useState(null)
  const [historyError, setHistoryError] = useState('')
  const request = useRef(0)

  const reload = useCallback(async () => {
    const id = ++request.current
    try {
      const next = await getAppraisalChecklist(loanId)
      if (id !== request.current) return
      setChecklist(next)
      setError('')
    } catch (err) {
      if (id === request.current) setError(userMessageFromError(err, 'Could not load the checklist.'))
    }
  }, [loanId])

  useEffect(() => {
    if (active) reload()
  }, [active, reload])

  const loadHistory = async () => {
    setHistoryError('')
    try {
      const rows = await getAppraisalChecklistHistory(loanId)
      setHistory([...(Array.isArray(rows) ? rows : [])].reverse())
    } catch (err) {
      setHistoryError(userMessageFromError(err, 'Could not load the history.'))
    }
  }

  if (!checklist) {
    return (
      <Card>
        <h2 className="text-[16px] font-semibold">Appraisal checklist</h2>
        {error ? (
          <div className="mt-3 space-y-3">
            <Alert>{error}</Alert>
            <SecondaryButton onClick={reload}>Try again</SecondaryButton>
          </div>
        ) : (
          <p className="mt-3 text-[14px] text-[#68736C]">Loading checklist…</p>
        )}
      </Card>
    )
  }

  const { items, deferred } = applicableSections(checklist.items || [], { employmentStatus })
  const editable = canEdit && checklist.editable && !hasActiveRequest
  const pending = editable ? suggestedDrafts(items, drafts) : drafts
  const { answered, total } = completion(items, pending)
  const { answers, problems } = checklistChanges(items, pending)
  const itemText = Object.fromEntries((checklist.items || []).map((item) => [item.code, item.text]))
  const edit = (item, patch) =>
    setDrafts((current) => ({
      ...current,
      [item.code]: { ...effectiveAnswer(item, current[item.code] ?? pending[item.code]), ...patch },
    }))

  const save = async () => {
    const ok = await onSave({ templateVersion: checklist.template?.version, answers })
    await reload()
    if (!ok) return
    setDrafts({})
    if (history) loadHistory()
  }

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold">Appraisal checklist</h2>
            <p className="mt-1 text-[13px] text-[#68736C]">
              {answered} of {total} answered{answers.length ? ' (including unsaved drafts)' : ''}
              {' · '}{completion(items).answered} saved
              {checklist.lastAnsweredAt ? ` · Last saved ${formatDateTime(checklist.lastAnsweredAt)}` : ''}
            </p>
          </div>
          <SecondaryButton onClick={history ? () => setHistory(null) : loadHistory}>
            {history ? 'Hide history' : 'Show history'}
          </SecondaryButton>
        </div>
        <div className="mt-3 space-y-3">
          {error ? <Alert>{error}</Alert> : null}
          {historyError ? <Alert>{historyError}</Alert> : null}
          {!canEdit ? (
            <Alert tone="info">You can read this checklist. Only staff who recommend loans can answer it.</Alert>
          ) : !checklist.editable ? (
            <Alert tone="info">The checklist can only be changed while the application is pending review.</Alert>
          ) : hasActiveRequest ? (
            <Alert tone="warning">Resolve or cancel the open information request before changing the checklist.</Alert>
          ) : checklist.latestRecommendationAt ? (
            <Alert tone="warning">
              Saving a change ends the current committee referral, and a new recommendation will be needed.
            </Alert>
          ) : null}
        </div>
      </Card>

      {history ? (
        <Card>
          <h3 className="text-[15px] font-semibold">History</h3>
          {history.length === 0 ? (
            <p className="mt-2 text-[14px] text-[#68736C]">No answers saved yet.</p>
          ) : (
            <ul className="mt-2 divide-y divide-[#E4E9E6]">
              {history.map((row) => (
                <li key={row.id} className="py-2.5 text-[13.5px]">
                  <p className="font-medium">
                    {itemText[row.itemCode] || row.itemCode}: {ANSWER_LABELS[row.answer] || row.answer}
                  </p>
                  {row.remarks ? <p className="text-[#3D4A44]">{row.remarks}</p> : null}
                  <p className="text-[12.5px] text-[#68736C]">
                    {formatDateTime(row.answeredAt)} · {staffLabel(row.answeredBy, currentUserId)}
                    {row.disagreement ? ' · Differed from the system record' : ''}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : null}

      {deferred.length > 0 && (
        <details>
          <summary className="cursor-pointer">Done after appraisal ({deferred.length})</summary>
          {deferred.map(item => <p key={item.code}>{item.text}</p>)}
        </details>
      )}
      {groupBySection(items).map((group) => (
        <Card key={group.title}>
          <h3 className="text-[15px] font-semibold">{group.title}</h3>
          <ul className="mt-2 divide-y divide-[#E4E9E6]">
            {group.items.map((item) => {
              const value = effectiveAnswer(item, pending[item.code])
              const differs = disagreesWithSystem(value.answer, item.systemFact)
              const remarkNeeded = needsRemark(item, value)
              const showRemarks = editable && (value.answer || value.remarks)
              return (
                <li key={item.code} className="py-3">
                  <div className="grid gap-3 md:grid-cols-[1fr_190px] md:items-start">
                    <div>
                      <p className="text-[14px] font-medium">{item.text}</p>
                      {pending[item.code] && !drafts[item.code] && (
                        <span className="text-xs font-semibold text-[#7A5B00]">Suggested from system record</span>
                      )}
                      {item.systemFact ? (
                        <p className={`mt-1 text-[12.5px] ${differs ? 'text-[#B42318]' : 'text-[#68736C]'}`}>
                          {FACT_LABELS[item.systemFact.status]} ({factDetail(item.systemFact.detail)})
                        </p>
                      ) : null}
                      {!editable && item.currentAnswer?.remarks ? (
                        <p className="mt-1 text-[13px] text-[#3D4A44]">{item.currentAnswer.remarks}</p>
                      ) : null}
                    </div>
                    {!item.answerable ? (
                      <p className="text-[13px] text-[#68736C]">Done after appraisal</p>
                    ) : editable ? (
                      <select
                        aria-label={`Answer: ${item.text}`}
                        className={inputClass}
                        value={value.answer}
                        disabled={Boolean(busy)}
                        onChange={(event) => edit(item, { answer: event.target.value })}
                      >
                        <option value="" disabled={Boolean(item.currentAnswer)}>
                          Select answer
                        </option>
                        <option value="YES">Yes</option>
                        <option value="NO">No</option>
                        {item.conditional ? <option value="NOT_APPLICABLE">Not applicable</option> : null}
                      </select>
                    ) : (
                      <p className="text-[14px] font-semibold">
                        {ANSWER_LABELS[item.currentAnswer?.answer] || 'Not answered'}
                      </p>
                    )}
                  </div>
                  {showRemarks ? (
                    <div className="mt-2">
                      <textarea
                        aria-label={`Remarks: ${item.text}`}
                        aria-invalid={remarkNeeded}
                        className={textareaClass}
                        rows={2}
                        maxLength={4000}
                        placeholder={remarkNeeded ? 'Remark required' : 'Remarks (optional)'}
                        value={value.remarks}
                        disabled={Boolean(busy)}
                        onChange={(event) => edit(item, { remarks: event.target.value })}
                      />
                      {remarkNeeded ? (
                        <p className="mt-1 text-[12.5px] text-[#B42318]">
                          {differs
                            ? 'Your answer differs from the system record. Explain why.'
                            : 'Explain why this does not apply.'}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              )
            })}
          </ul>
        </Card>
      ))}

      {editable ? (
        <Card>
          {problems.length ? (
            <div className="mb-3">
              <Alert tone="warning">
                {`Fix before saving: ${problems
                  .map((problem) => `${itemText[problem.code]} (${problem.message.toLowerCase()})`)
                  .join('; ')}`}
              </Alert>
            </div>
          ) : null}
          <PrimaryButton disabled={Boolean(busy) || !answers.length || problems.length > 0} onClick={save}>
            {busy === 'appraisal'
              ? 'Saving…'
              : answers.length
                ? `Save ${answers.length} change${answers.length === 1 ? '' : 's'}`
                : 'No changes to save'}
          </PrimaryButton>
        </Card>
      ) : null}
      <ActionFeedback action="appraisal" />
    </div>
  )
}
