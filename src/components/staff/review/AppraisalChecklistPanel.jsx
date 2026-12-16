import { useCallback, useEffect, useRef, useState } from 'react'
import { userMessageFromError } from '../../../api/errors'
import { DOCUMENT_TYPE_LABELS } from '../../../constants/lending'
import { getAppraisalChecklist, getAppraisalChecklistHistory } from '../../../services/adminLendingService'
import {
  ANSWER_LABELS,
  applicableSections,
  selectedSuggestions,
  availableSuggestion,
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

const SOURCES = {
  SYSTEM_EVIDENCE_ACCEPTED: 'Accepted from system evidence',
  SYSTEM_NOT_APPLICABLE_ACCEPTED: 'Accepted as not applicable',
}

const FACT_LABELS = {
  SATISFIED: 'System evidence: Yes',
  NOT_SATISFIED: 'System evidence: No',
  INDETERMINATE: 'System evidence: Inconclusive',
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
  active,
  canEdit,
  hasActiveRequest,
  currentUserId,
  busy,
  onSave,
  onAccept,
}) {
  const [checklist, setChecklist] = useState(null)
  const [drafts, setDrafts] = useState({})
  const [error, setError] = useState('')
  const [history, setHistory] = useState(null)
  const [historyError, setHistoryError] = useState('')
  const request = useRef(0)
  const [filter, setFilter] = useState('All')
  const [editing, setEditing] = useState(null)
  const [loading, setLoading] = useState(false)
  const [excluded, setExcluded] = useState(new Set())
  const [notice, setNotice] = useState(null)

  const reload = useCallback(async () => {
    const id = ++request.current
    setLoading(true)
    try {
      const next = await getAppraisalChecklist(loanId)
      if (id !== request.current) return
      setChecklist(next)
      setError('')
    } catch (err) {
      if (id === request.current) setError(userMessageFromError(err, 'Could not load the checklist.'))
    } finally {
      if (id === request.current) setLoading(false)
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

  const { items, deferred } = applicableSections(checklist.items || [])
  const editable = canEdit && checklist.editable && !hasActiveRequest
  const pending = editable ? drafts : {}
  const locked = Boolean(busy || loading || error)
  const { answered, total } = completion(items, pending)
  const { answers, problems } = checklistChanges(items, pending)
  const changed = new Set([...answers.map(a => a.itemCode), ...problems.map(p => p.code)])
  const suggestion = item => availableSuggestion(item, pending[item.code])
  const selected = selectedSuggestions(items, pending, excluded)
  const selectRows = (rows, checked) => setExcluded(current => {
    const next = new Set(current)
    for (const row of rows) {
      if (checked) next.delete(row.code)
      else next.add(row.code)
    }
    return next
  })
  const categories = {
    All: items,
    Suggested: items.filter(suggestion),
    'Evidence changed': items.filter(item => item.evidenceChangedSinceAnswer),
    'Needs input': items.filter(item => {
      const value = effectiveAnswer(item, pending[item.code])
      return value.answer ? needsRemark(item, value) : !suggestion(item)
    }),
    Discrepancies: items.filter(item => disagreesWithSystem(effectiveAnswer(item, pending[item.code]).answer, item.systemFact)),
    ...(editable && { Unsaved: items.filter(item => changed.has(item.code)) }),
  }
  const matches = categories[filter] || items
  // Keep the row mounted while a remark is being typed, even after it becomes valid.
  const visible = editing ? items.filter(item => item.code === editing || matches.includes(item)) : matches
  const accept = async () => {
    if (locked || !selected.length) return
    setNotice(null)
    ++request.current
    try {
      const next = await onAccept({ templateVersion: checklist.template?.version, itemCodes: selected })
      setChecklist(next)
      setNotice({ tone: 'success', text: `Accepted and saved ${selected.length} suggestion${selected.length === 1 ? '' : 's'}. Manual edits remain separate.` })
      if (history) loadHistory()
    } catch (err) {
      if (err.code === 'APPRAISAL_EVIDENCE_CHANGED' || (err.status === 409 && !err.code)) {
        await reload()
        setExcluded(new Set(items.map(item => item.code)))
        setNotice({ tone: 'warning', text: 'Evidence or answers changed. Nothing was accepted. Review the refreshed checklist and select again.' })
      } else {
        setNotice({ tone: 'error', text: userMessageFromError(err, 'Could not accept suggestions.') })
      }
    }
  }
  const undo = code => setDrafts(current => {
    const next = { ...current }
    delete next[code]
    return next
  })
  const itemText = Object.fromEntries((checklist.items || []).map((item) => [item.code, item.text]))
  const edit = (item, patch) =>
    setDrafts((current) => ({
      ...current,
      [item.code]: { ...effectiveAnswer(item, current[item.code]), ...patch },
    }))

  const save = async () => {
    setNotice(null)
    const ok = await onSave({ templateVersion: checklist.template?.version, answers })
    await reload()
    if (!ok) return
    setDrafts({})
    setFilter('All')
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
          <SecondaryButton disabled={loading || Boolean(busy)} onClick={reload}>Refresh evidence</SecondaryButton>
          <SecondaryButton onClick={history ? () => setHistory(null) : loadHistory}>
            {history ? 'Hide history' : 'Show history'}
          </SecondaryButton>
        </div>
        <div className="my-3 h-1.5 overflow-hidden rounded-full bg-[#E4E9E6]">
          <div className="h-full bg-[#16704C]" style={{ width: total ? (100 * answered / total) + '%' : 0 }} />
        </div>
        {editable && <p className="text-sm text-[#46594E]">
          Accepting suggestions saves them immediately. Use Save changes separately for manual edits.
        </p>}
        {editable && categories.Suggested.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#EFF6F1] p-3">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" disabled={locked}
                checked={selected.length === categories.Suggested.length}
                onChange={event => selectRows(categories.Suggested, event.target.checked)} />
              Select all suggestions
            </label>
            <PrimaryButton disabled={locked || !selected.length} onClick={accept}>
              Accept selected suggestions ({selected.length})
            </PrimaryButton>
          </div>
        )}
        {notice && <div className="mt-3" role="status"><Alert tone={notice.tone}>{notice.text}</Alert></div>}
        <div role="group" aria-label="Filter checklist" className="mt-3 flex flex-wrap gap-2">
          {Object.entries(categories).map(([name, rows]) => (
            <button key={name} type="button" aria-pressed={matches === rows}
              onClick={() => { setEditing(null); setFilter(name) }}
              className={`rounded-full border px-3 py-1.5 text-[13px] font-medium ${matches === rows
                ? 'border-[#164C38] bg-[#164C38] text-white'
                : 'border-[#D5DFD9] text-[#364C41] hover:bg-[#EFF6F1]'}`}>
              {name} ({rows.length})
            </button>
          ))}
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
                    {SOURCES[row.source] && ` · ${SOURCES[row.source]}`}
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
      {!visible.length && <Card>
        <p role="status" className="mb-3 text-sm">No questions match this filter.</p>
        <SecondaryButton onClick={() => setFilter('All')}>Show all questions</SecondaryButton>
      </Card>}
      {groupBySection(visible).map((group) => {
        const suggestions = group.items.filter(suggestion)
        return (
          <Card key={group.title}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[15px] font-semibold">{group.title}</h3>
              {editable && suggestions.length > 0 && (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" disabled={locked} checked={suggestions.every(row => selected.includes(row.code))}
                    onChange={event => selectRows(suggestions, event.target.checked)} />
                  Select section ({suggestions.length})
                </label>
              )}
            </div>
            <ul className="mt-2 divide-y divide-[#E4E9E6]">
              {group.items.map((item) => {
                const value = effectiveAnswer(item, pending[item.code])
                const proposed = suggestion(item)
                const differs = disagreesWithSystem(value.answer, item.systemFact)
                const remarkNeeded = needsRemark(item, value)
                const showRemarks = editable && (value.answer || value.remarks)
                return (
                  <li key={item.code} className="scroll-mb-44 py-3"
                    onFocus={event => {
                      if (event.target.matches('textarea, select')) setEditing(item.code)
                    }}
                    onBlur={event => {
                      if (!event.currentTarget.contains(event.relatedTarget)) setEditing(null)
                    }}>
                    <div className="grid gap-3 md:grid-cols-[1fr_190px] md:items-start">
                      <div>
                        <p className="text-[14px] font-medium">{item.code} {item.text}</p>
                        {item.evidenceChangedSinceAnswer && <p className="mt-1 text-sm font-semibold text-amber-800">
                          Evidence changed since this was answered. Review the saved answer.
                        </p>}
                        {SOURCES[item.currentAnswer?.source] && <p className="text-xs text-[#456155]">
                          {SOURCES[item.currentAnswer.source]}
                        </p>}
                        {proposed && item.suggestion?.reason && <p className="mt-1 text-sm">{item.suggestion.reason}</p>}
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-semibold">
                          {proposed && <span className="rounded bg-[#E4F5EB] px-2 py-1 text-[#115A37]">
                            Suggested · {ANSWER_LABELS[proposed]}
                          </span>}
                          {differs && <span className="text-[#B42318]">Differs from system evidence</span>}
                          {!proposed && !value.answer && editable && <span className="text-[#805800]">Officer input required</span>}
                          {changed.has(item.code) && <>
                            <span className="text-[#456155]">Unsaved</span>
                            <button type="button" disabled={locked} onClick={() => undo(item.code)}
                              className="underline" aria-label={`Undo: ${item.text}`}>Undo</button>
                          </>}
                        </div>
                        {item.systemFact ? (
                          <p className={`mt-1 text-[12.5px] ${differs ? 'text-[#B42318]' : 'text-[#68736C]'}`}>
                            {FACT_LABELS[item.systemFact.status]}
                            {item.systemFact.detail && <> · {factDetail(item.systemFact.detail)}</>}
                          </p>
                        ) : null}
                        {!editable && item.currentAnswer?.remarks ? (
                          <p className="mt-1 text-[13px] text-[#3D4A44]">{item.currentAnswer.remarks}</p>
                        ) : null}
                      </div>
                      {!item.answerable ? (
                        <p className="text-[13px] text-[#68736C]">Done after appraisal</p>
                      ) : editable ? (
                        <div className="grid gap-2">
                          {proposed && <label className="flex items-center gap-2 text-sm">
                            <input type="checkbox" disabled={locked} checked={selected.includes(item.code)}
                              aria-label={`Select suggestion: ${item.text}`}
                              onChange={event => selectRows([item], event.target.checked)} />
                            Include in acceptance
                          </label>}
                          <select
                            aria-label={`Answer: ${item.text}`}
                            className={inputClass}
                            value={value.answer}
                            disabled={locked}
                            onChange={(event) => {
                              event.target.focus()
                              const answer = event.target.value
                              if (!answer) return undo(item.code)
                              const replacingSystemRemark = item.currentAnswer?.source === 'SYSTEM_NOT_APPLICABLE_ACCEPTED'
                                && value.remarks === item.currentAnswer.remarks
                              edit(item, replacingSystemRemark ? { answer, remarks: '' } : { answer })
                            }}
                          >
                            <option value="" disabled={Boolean(item.currentAnswer)}>
                              {proposed ? 'Choose manually' : 'Select answer'}
                            </option>
                            <option value="YES">Yes</option>
                            <option value="NO">No</option>
                            {(item.conditional || value.answer === 'NOT_APPLICABLE') &&
                              <option disabled={!item.conditional} value="NOT_APPLICABLE">Not applicable</option>}
                          </select>
                        </div>
                      ) : (
                        <p className="text-[14px] font-semibold">
                          {ANSWER_LABELS[item.currentAnswer?.answer] || 'Not answered'}
                        </p>
                      )}
                    </div>
                    {showRemarks && item.currentAnswer?.source === 'SYSTEM_NOT_APPLICABLE_ACCEPTED' && !pending[item.code] ? (
                      <p className="mt-2 text-sm">{value.remarks}</p>
                    ) : showRemarks ? (
                      <div className="mt-2">
                        <textarea
                          aria-label={`Remarks: ${item.text}`}
                          aria-invalid={remarkNeeded}
                          className={textareaClass}
                          rows={2}
                          maxLength={4000}
                          placeholder={remarkNeeded ? 'Remark required' : 'Remarks (optional)'}
                          value={value.remarks}
                          disabled={locked}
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
        )
      })}

      {editable ? (
        <div className="sticky bottom-2 z-10 rounded-xl border border-[#D5DFD9] bg-white p-3 shadow-md">
          {problems.length ? (
            <div className="mb-3">
              <Alert tone="warning">
                {problems[0].code} · {problems[0].message}
                {problems.length > 1 && ` and resolve ${problems.length - 1} more before saving`}
              </Alert>
            </div>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" className="text-sm font-medium text-[#164C38] underline"
              onClick={() => {
                setEditing(null)
                setFilter(filter === 'Unsaved' ? 'All' : 'Unsaved')
              }}>
              {filter === 'Unsaved' ? 'Show all questions' : `Review unsaved (${changed.size})`}
            </button>
            <PrimaryButton disabled={locked || !answers.length || problems.length > 0} onClick={save}>
              {busy === 'appraisal'
                ? 'Saving…'
                : answers.length
                  ? `Save ${answers.length} change${answers.length === 1 ? '' : 's'}`
                  : 'No changes to save'}
            </PrimaryButton>
          </div>
        </div>
      ) : null}
      <ActionFeedback action="appraisal" />
    </div>
  )
}
