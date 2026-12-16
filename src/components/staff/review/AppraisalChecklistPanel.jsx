import { useCallback, useEffect, useRef, useState } from 'react'
import { userMessageFromError } from '../../../api/errors'
import { DOCUMENT_TYPE_LABELS } from '../../../constants/lending'
import { getAppraisalChecklist, getAppraisalChecklistHistory } from '../../../services/adminLendingService'
import {
  ANSWER_LABELS, applyBulkAnswer, reviewRequired,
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
import { Alert, Card, PrimaryButton, SecondaryButton, textareaClass } from '../../portal/ui'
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
  onDocuments,
  onSave,
  onAccept,
}) {
  const [checklist, setChecklist] = useState(null)
  const [drafts, setDrafts] = useState({})
  const [error, setError] = useState('')
  const [history, setHistory] = useState(null)
  const [historyError, setHistoryError] = useState('')
  const request = useRef(0)
  const [filter, setFilter] = useState('Sections')
  const [section, setSection] = useState('')
  const [marked, setMarked] = useState(new Set())
  const [notes, setNotes] = useState({})
  const [storageError, setStorageError] = useState(false)
  const navigation = useRef(null)
  const initialized = useRef(false)
  const storageKey = currentUserId && 'appraisal-draft:' + JSON.stringify([currentUserId, loanId])
  const editable = canEdit && checklist?.editable && !hasActiveRequest

  useEffect(() => {
    if (!storageKey || !editable || !checklist) return
    try {
      if (!initialized.current) {
        initialized.current = true
        const saved = JSON.parse(sessionStorage.getItem(storageKey))
        if (saved && saved.version === checklist.template?.version) {
          setSection(saved.section)
          const restored = Object.fromEntries(checklist.items.flatMap(item => {
            const entry = saved.rows[item.code]
            return item.answerable && entry && entry.base === JSON.stringify(item.currentAnswer ?? null)
              ? [[item.code, entry.value]] : []
          }))
          setDrafts(restored)
          if (Object.keys(saved.rows).length) setNotice({
            tone: 'info', text: 'Restored ' + Object.keys(restored).length + ' of ' + Object.keys(saved.rows).length + ' draft answers. Changed server answers take priority.',
          })
          return
        }
      }
      const rows = Object.fromEntries(checklist.items.filter(item => item.answerable && drafts[item.code])
        .map(item => [item.code, { value: drafts[item.code], base: JSON.stringify(item.currentAnswer ?? null) }]))
      sessionStorage.setItem(storageKey, JSON.stringify({ section, rows, version: checklist.template?.version }))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
  }, [checklist, drafts, editable, section, storageKey])
  const [editing, setEditing] = useState(null)
  const [loading, setLoading] = useState(false)
  const [excluded, setExcluded] = useState(new Set())
  const [notice, setNotice] = useState(null)

  const reload = useCallback(async () => {
    const id = ++request.current
    setMarked(new Set())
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
  const sections = [...new Set(items.map(item => item.section || 'General'))]
  const inSection = name => items.filter(item => (item.section || 'General') === name)
  const current = sections.includes(section) ? section : sections[0]
  const index = sections.indexOf(current)
  const navigate = (name, target = current) => {
    setMarked(new Set())
    setEditing(null)
    setSection(target)
    setFilter(name)
    navigation.current?.scrollIntoView({ block: 'start' })
  }
  const categories = {
    Sections: inSection(current),
    Review: items.filter(item => reviewRequired(item, pending[item.code])),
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
  const eligible = matches.filter(item => !effectiveAnswer(item, pending[item.code]).answer)
  const batch = eligible.filter(item => marked.has(item.code))
  const mark = (rows, checked) => setMarked(previous => {
    const next = new Set(previous)
    for (const { code } of rows) {
      if (checked) next.add(code)
      else next.delete(code)
    }
    return next
  })
  const apply = answer => {
    setDrafts(previous => applyBulkAnswer(batch, previous, answer))
    setMarked(new Set())
    setNotice({ tone: 'info', text: 'Applied ' + ANSWER_LABELS[answer] + ' to ' + batch.length + ' draft answers. Review before saving.' })
  }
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
    setNotes({})
    setDrafts({})
    navigate('Sections')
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
          {storageError || !storageKey ? 'Draft storage unavailable. Save before leaving.' : 'Drafts autosave in this tab. Save changes to update the loan.'}
        </p>}
        {notice && <div className="mt-3" role="status"><Alert tone={notice.tone}>{notice.text}</Alert></div>}
        <div ref={navigation} className="mt-4 grid scroll-mt-24 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {sections.map(name => {
            const rows = inSection(name)
            const done = rows.filter(row => {
              const value = effectiveAnswer(row, pending[row.code])
              return value.answer && !needsRemark(row, value)
            }).length
            const chosen = filter === 'Sections' && current === name
            return <button type="button" key={name} aria-pressed={chosen}
              onClick={() => navigate('Sections', name)}
              className={'flex items-center justify-between gap-2 rounded-lg border p-3 text-left text-sm ' +
                (chosen ? 'border-[#16704C] bg-[#EFF6F1] font-semibold' : 'border-[#D5DFD9] hover:bg-[#EFF6F1]')}>
              {name}<span className="shrink-0 text-[#16704C]">{done === rows.length && '✓ '}{done}/{rows.length}</span>
            </button>
          })}
        </div>
        <div role="group" aria-label="Filter checklist" className="mt-3 flex flex-wrap gap-2">
          {Object.entries(categories).filter(([name]) => name !== 'Sections').map(([name, rows]) => (
            <button key={name} type="button" aria-pressed={matches === rows}
              onClick={() => navigate(name)}
              className={`rounded-full border px-3 py-1.5 text-[13px] font-medium ${matches === rows
                ? 'border-[#164C38] bg-[#164C38] text-white'
                : 'border-[#D5DFD9] text-[#364C41] hover:bg-[#EFF6F1]'}`}>
              {name} ({rows.length})
            </button>
          ))}
        </div>
        {editable && filter === 'Suggested' && categories.Suggested.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#EFF6F1] p-3">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" disabled={locked}
                checked={selected.length === categories.Suggested.length}
                onChange={event => selectRows(categories.Suggested, event.target.checked)} />
              Select all suggestions for immediate saving
            </label>
            <PrimaryButton disabled={locked || !selected.length} onClick={accept}>
              Accept and save suggestions ({selected.length})
            </PrimaryButton>
          </div>
        )}
        {filter === 'Review' && <p className="mt-3 text-sm">
          {items.filter(row => effectiveAnswer(row, pending[row.code]).answer === 'NO').length} No · {' '}
          {items.filter(row => effectiveAnswer(row, pending[row.code]).answer === 'NOT_APPLICABLE').length} N/A · {' '}
          {total - answered} unanswered · {categories['Evidence changed'].length} changed evidence · {categories.Discrepancies.length} discrepancies
        </p>}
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
        <SecondaryButton onClick={() => navigate('All')}>Show all questions</SecondaryButton>
      </Card>}
      {groupBySection(visible).map((group) => {
        const suggestions = group.items.filter(suggestion)
        const selectable = group.items.filter(row => eligible.includes(row))
        return (
          <Card key={group.title}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[15px] font-semibold">{group.title}</h3>
              {editable && filter !== 'Suggested' && selectable.length > 0 &&
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" disabled={locked} checked={selectable.every(row => marked.has(row.code))}
                    onChange={event => mark(selectable, event.target.checked)} />
                  Select unanswered ({selectable.length})
                </label>}
              {editable && filter === 'Suggested' && suggestions.length > 0 && (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" disabled={locked} checked={suggestions.every(row => selected.includes(row.code))}
                    onChange={event => selectRows(suggestions, event.target.checked)} />
                  Select suggestions ({suggestions.length})
                </label>
              )}
            </div>
            <ul className="mt-2 divide-y divide-[#E4E9E6]">
              {group.items.map((item) => {
                const value = effectiveAnswer(item, pending[item.code])
                const proposed = suggestion(item)
                const differs = disagreesWithSystem(value.answer, item.systemFact)
                const remarkNeeded = needsRemark(item, value)
                const showRemarks = editable && (remarkNeeded || value.remarks || (value.answer && notes[item.code]))
                return (
                  <li key={item.code} className="scroll-mb-44 py-3"
                    onFocus={event => {
                      if (event.target.matches('textarea')) setNotes(previous => ({ ...previous, [item.code]: true }))
                      if (event.target.matches('textarea, button')) setEditing(item.code)
                    }}
                    onBlur={event => {
                      if (!event.currentTarget.contains(event.relatedTarget)) setEditing(null)
                    }}>
                    <div className="grid gap-3 md:grid-cols-[1fr_auto] md:items-start">
                      <div>
                        <label className="flex items-start gap-2 text-[14px] font-medium">
                          {editable && filter !== 'Suggested' && eligible.includes(item) &&
                            <input type="checkbox" className="mt-1 size-4 shrink-0 accent-[#164C38]" disabled={locked}
                              aria-label={'Select question: ' + item.text} checked={marked.has(item.code)}
                              onChange={event => mark([item], event.target.checked)} />}
                          {item.code} {item.text}
                        </label>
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
                          {filter === 'Suggested' && proposed && <label className="flex items-center gap-2 text-sm">
                            <input type="checkbox" disabled={locked} checked={selected.includes(item.code)}
                              aria-label={`Select suggestion: ${item.text}`}
                              onChange={event => selectRows([item], event.target.checked)} />
                            Include in acceptance
                          </label>}
                          <div role="group" aria-label={'Answer: ' + item.text} className="flex gap-1">
                            {Object.entries(ANSWER_LABELS).map(([answer, label]) => {
                              const na = answer === 'NOT_APPLICABLE'
                              if (na && !item.conditional && value.answer !== answer) return null
                              return <button key={answer} type="button" disabled={locked || (na && !item.conditional)}
                                aria-pressed={value.answer === answer}
                                className={'rounded-lg border px-4 py-2 text-sm font-medium ' + (value.answer === answer
                                  ? 'border-[#164C38] bg-[#164C38] text-white' : 'border-[#D5DFD9] hover:bg-[#EFF6F1]')}
                                onClick={() => {
                                  if (answer === value.answer) return
                                  mark([item], false)
                                  const clear = item.currentAnswer?.source === 'SYSTEM_NOT_APPLICABLE_ACCEPTED'
                                    && value.remarks === item.currentAnswer.remarks
                                  edit(item, clear ? { answer, remarks: '' } : { answer })
                                }}>{na ? 'N/A' : label}</button>
                            })}
                          </div>
                          {value.answer && !showRemarks && <button type="button" disabled={locked}
                            className="text-sm text-[#164C38] underline"
                            onClick={() => setNotes({ ...notes, [item.code]: true })}>Add note</button>}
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

      <div className="flex flex-wrap items-center justify-between gap-2">
        <SecondaryButton onClick={onDocuments}>View documents</SecondaryButton>
        {filter === 'Sections' && index > 0 && <SecondaryButton onClick={() => navigate('Sections', sections[index - 1])}>Previous section</SecondaryButton>}
        {filter === 'Sections' && <SecondaryButton onClick={() => index + 1 < sections.length
          ? navigate('Sections', sections[index + 1]) : navigate('Review')}>
          {index + 1 < sections.length ? 'Next section' : 'Review exceptions'}
        </SecondaryButton>}
      </div>
      {editable ? (
        <div className="sticky bottom-2 z-10 rounded-xl border border-[#D5DFD9] bg-white p-3 shadow-md">
          {batch.length > 0 && <div className="mb-2 flex flex-wrap items-center gap-2 rounded-lg bg-[#EFF6F1] p-2 text-sm">
            <strong>{batch.length} selected</strong>
            {Object.entries(ANSWER_LABELS).map(([answer, label]) =>
              <SecondaryButton key={answer} disabled={locked || (answer === 'NOT_APPLICABLE' && !batch.every(row => row.conditional))}
                onClick={() => apply(answer)}>Apply {answer === 'NOT_APPLICABLE' ? 'N/A' : label}</SecondaryButton>)}
            <button type="button" className="underline" onClick={() => setMarked(new Set())}>Clear selection</button>
          </div>}
          {problems.length ? (
            <div className="mb-3">
              <Alert tone="warning">
                <button type="button" className="underline" onClick={() => navigate('Unsaved')}>{problems[0].code} · {problems[0].message}</button>
                {problems.length > 1 && ` and resolve ${problems.length - 1} more before saving`}
              </Alert>
            </div>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" className="text-sm font-medium text-[#164C38] underline"
              onClick={() => {
                setEditing(null)
                navigate(filter === 'Unsaved' ? 'All' : 'Unsaved')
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
