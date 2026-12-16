import { useCallback, useEffect, useRef, useState } from 'react'
import { userMessageFromError } from '../../../api/errors'
import { DOCUMENT_TYPE_LABELS } from '../../../constants/lending'
import { getAppraisalChecklist, getAppraisalChecklistHistory } from '../../../services/adminLendingService'
import {
  ANSWER_LABELS, applyBulkAnswer, reviewRequired,
  applicableSections,
  acceptSuggestions, firstMissing, needsAttention, remainingYes,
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
  onChecklist,
  jump,
}) {
  const [checklist, setChecklist] = useState(null)
  const [drafts, setDrafts] = useState({})
  const [notice, setNotice] = useState(null)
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
          if (!jump && checklist.items.some(row => (row.section || 'General') === saved.section &&
            row.answerable && !row.currentAnswer?.answer)) setSection(saved.section)
          const restored = Object.fromEntries(checklist.items.flatMap(item => {
            const entry = saved.rows[item.code]
            return item.answerable && entry && entry.base === JSON.stringify(item.currentAnswer ?? null)
              ? [[item.code, entry.value]] : []
          }))
          setDrafts(restored)
          if (!jump && Object.keys(saved.rows).length) setNotice({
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
  }, [checklist, drafts, editable, section, storageKey, jump])
  const [editing, setEditing] = useState(null)
  const [loading, setLoading] = useState(false)
  const previousVersion = useRef()
  const handledJump = useRef(null)
  const [targetCode, setTargetCode] = useState(null)
  const rowRefs = useRef(new Map())
  useEffect(() => {
    if (!active || !targetCode || loading) return
    const row = rowRefs.current.get(targetCode)
    if (!row) return
    row.focus({ preventScroll: true })
    row.scrollIntoView({ block: 'center' })
    setTargetCode(null)
  }, [targetCode, active, loading])

  const reload = useCallback(async () => {
    const id = ++request.current
    setMarked(new Set())
    setLoading(true)
    try {
      const next = await getAppraisalChecklist(loanId)
      if (id !== request.current) return
      if (previousVersion.current !== undefined && previousVersion.current !== next.template.version) {
        setDrafts({})
        setNotice({ tone: 'warning', text: 'The template changed. Review the new checklist and re-enter unsaved answers.' })
      }
      previousVersion.current = next.template.version
      setChecklist(next)
      onChecklist(next)
      if (jump && jump !== handledJump.current) {
        handledJump.current = jump
        const missing = firstMissing(next.items, jump.message)
        setFilter('Sections')
        setSection(missing?.section || 'General')
        setTargetCode(missing?.code)
        setNotice({ tone: 'warning', text: 'Complete the checklist first', code: missing?.code })
      }
      setError('')
    } catch (err) {
      if (id === request.current) setError(userMessageFromError(err, 'Could not load the checklist.'))
    } finally {
      if (id === request.current) setLoading(false)
    }
  }, [loanId, jump, onChecklist])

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
  const saved = completion(items)
  const answered = checklist.answeredCount ?? saved.answered
  const total = checklist.answerableCount ?? saved.total
  const { answers, problems } = checklistChanges(items, pending)
  const changed = new Set([...answers.map(a => a.itemCode), ...problems.map(p => p.code)])
  const suggestion = item => availableSuggestion(item, pending[item.code])
  const sections = [...new Set(items.map(item => item.section || 'General'))]
  const inSection = name => items.filter(item => (item.section || 'General') === name)
  const firstOpen = sections.find(name => inSection(name).some(row => !row.currentAnswer?.answer))
  const current = sections.includes(section) ? section : firstOpen
  const sectionRows = inSection(current)
  const remaining = remainingYes(sectionRows, pending)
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
    'Unanswered only': items.filter(row => !effectiveAnswer(row, pending[row.code]).answer),
    'Needs attention': items.filter(row => needsAttention(row, pending[row.code])),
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
  const accept = () => {
    setDrafts(previous => acceptSuggestions(items, previous))
    navigate('Sections', current)
    setNotice({ tone: 'info', text: 'Suggestions added to your drafts. Review them before saving.' })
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

  const save = async rows => {
    const batch = checklistChanges(rows, pending)
    if (locked || !batch.answers.length) return
    if (batch.problems.length) {
      const first = batch.problems[0]
      navigate('Sections', rows.find(row => row.code === first.code).section || 'General')
      setTargetCode(first.code)
      setNotice({ tone: 'warning', text: first.message })
      return
    }
    setLoading(true)
    setNotice(null)
    setMarked(new Set())
    try {
      const next = await onSave({ templateVersion: checklist.template.version, answers: batch.answers })
      previousVersion.current = next.template.version
      setChecklist(next)
      const savedCodes = new Set(batch.answers.map(row => row.itemCode))
      setDrafts(previous => Object.fromEntries(Object.entries(previous).filter(([code]) => !savedCodes.has(code))))
      const open = next.items.find(row => row.answerable && !row.currentAnswer?.answer)
      navigate('Sections', open ? open.section || 'General' : '')
      setNotice({ tone: 'success', text: 'Saved ' + savedCodes.size + ' answers.' })
      if (history) loadHistory()
    } catch (err) {
      if (err.status === 409 && err.code === 'TEMPLATE_VERSION_MISMATCH') {
        setNotice({ tone: 'warning', text: 'Template changed. Reloading the checklist.' })
        await reload()
      } else {
        setNotice({ tone: 'error', text: userMessageFromError(err, 'Could not save answers. Review your drafts and try again.') })
        navigation.current?.scrollIntoView({ block: 'center' })
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold">Appraisal checklist</h2>
            <p className="mt-1 text-[13px] text-[#68736C]">
              {answered} / {total} saved · {changed.size} unsaved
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
          {storageError || !storageKey ? 'Draft storage unavailable. Save before leaving.' : 'Drafts stay in this tab.'}
          {' '}Saving cancels any committee referral and makes an existing recommendation stale.
        </p>}
        {editable && categories.Suggested.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#EFF6F1] p-3">
            <span className="text-sm">{categories.Suggested.length} suggestions across all sections · Adds drafts only</span>
            <SecondaryButton disabled={locked} onClick={accept}>Accept all suggestions</SecondaryButton>
          </div>
        )}
        {notice && (!notice.code || !visible.some(row => row.code === notice.code)) && <div className="mt-3" role="status"><Alert tone={notice.tone}>{notice.text}</Alert></div>}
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
          {Object.entries(categories).filter(([name, rows]) => name !== 'Sections' && (rows.length || !['Evidence changed', 'Discrepancies'].includes(name))).map(([name, rows]) => (
            <button key={name} type="button" aria-pressed={matches === rows}
              onClick={() => navigate(name)}
              className={`rounded-full border px-3 py-1.5 text-[13px] font-medium ${matches === rows
                ? 'border-[#164C38] bg-[#164C38] text-white'
                : 'border-[#D5DFD9] text-[#364C41] hover:bg-[#EFF6F1]'}`}>
              {name} ({rows.length})
            </button>
          ))}
        </div>
        {filter === 'Review' && <p className="mt-3 text-sm">
          {items.filter(row => effectiveAnswer(row, pending[row.code]).answer === 'NO').length} No · {' '}
          {items.filter(row => effectiveAnswer(row, pending[row.code]).answer === 'NOT_APPLICABLE').length} N/A · {' '}
          {categories['Unanswered only'].length} unanswered · {categories['Evidence changed'].length} changed evidence · {categories.Discrepancies.length} discrepancies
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
        <details className="rounded-xl border border-[#D5DFD9] bg-white p-4">
          <summary className="cursor-pointer font-medium">Sections 8–9 · After appraisal · Read only ({deferred.length})</summary>
          {groupBySection(deferred).map(group => <div className="mt-3 text-sm" key={group.title}>
            <h3 className="font-semibold">{group.title}</h3>
            {group.items.map(item => <p className="py-1" key={item.code}>{item.code} {item.text} · {ANSWER_LABELS[item.currentAnswer?.answer] || 'Not answered'} {item.currentAnswer?.remarks}</p>)}
          </div>)}
        </details>
      )}
      {editable && filter === 'Sections' && current && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span>Skips conditional questions and negative system facts.</span>
          <SecondaryButton disabled={locked || !remaining.length} onClick={() => {
            setDrafts(previous => applyBulkAnswer(remaining, previous, 'YES'))
            setMarked(new Set())
          }}>Mark remaining as Yes ({remaining.length})</SecondaryButton>
        </div>
      )}
      {!visible.length && filter === 'Sections' && <Card>
        <p role="status" className="text-sm">All sections saved. Select a section to review its answers.</p>
      </Card>}
      {!visible.length && filter !== 'Sections' && <Card>
        <p role="status" className="mb-3 text-sm">No questions match this filter.</p>
        <SecondaryButton onClick={() => navigate('All')}>Show all questions</SecondaryButton>
      </Card>}
      {groupBySection(visible).map((group) => {
        const selectable = group.items.filter(row => eligible.includes(row))
        return (
          <Card key={group.title}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[15px] font-semibold">{group.title}</h3>
              {editable && selectable.length > 0 &&
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" disabled={locked} checked={selectable.every(row => marked.has(row.code))}
                    onChange={event => mark(selectable, event.target.checked)} />
                  Select unanswered ({selectable.length})
                </label>}
            </div>
            <ul className="mt-2 divide-y divide-[#E4E9E6]">
              {group.items.map((item) => {
                const value = effectiveAnswer(item, pending[item.code])
                const proposed = suggestion(item)
                const differs = (!pending[item.code] && item.disagreement) || disagreesWithSystem(value.answer, item.systemFact)
                const remarkNeeded = needsRemark(item, value)
                const showRemarks = editable && (remarkNeeded || value.remarks || (value.answer && notes[item.code]))
                return (
                  <li key={item.code} tabIndex={-1}
                    ref={node => { if (node) rowRefs.current.set(item.code, node); else rowRefs.current.delete(item.code) }}
                    className={'scroll-mb-44 rounded-lg py-3 focus:outline-2 focus:outline-[#16704C] ' +
                      (problems.some(issue => issue.code === item.code) ? 'border-l-4 border-red-600 bg-red-50 px-3' : '')}
                    onFocus={event => {
                      if (event.target.matches('textarea')) setNotes(previous => ({ ...previous, [item.code]: true }))
                      if (event.target.matches('textarea, button')) setEditing(item.code)
                    }}
                    onBlur={event => {
                      if (!event.currentTarget.contains(event.relatedTarget)) setEditing(null)
                    }}>
                    {notice?.code === item.code &&
                      <p role="alert" className="mb-2 font-semibold text-amber-800">{notice.text}</p>}
                    <div className="grid gap-3 md:grid-cols-[1fr_auto] md:items-start">
                      <div>
                        <label className="flex items-start gap-2 text-[14px] font-medium">
                          {editable && eligible.includes(item) &&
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

                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-semibold">
                          {proposed && <span className="rounded border border-dashed border-[#16704C] bg-[#E4F5EB] px-2 py-1 text-[#115A37]">
                            Suggested · {ANSWER_LABELS[proposed]}
                          </span>}
                          {differs && <span className="text-[#B42318]">Differs from system evidence</span>}
                          {!proposed && !value.answer && editable && <span className="text-[#805800]">Officer input required</span>}
                          {value.answer && !changed.has(item.code) && <span>Saved</span>}
                          {changed.has(item.code) && <>
                            <span className="rounded bg-amber-100 px-2 py-1 text-amber-900">Draft</span>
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
                                  edit(item, { answer, remarks: '' })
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
        {filter === 'Sections' && current && <SecondaryButton onClick={() => index + 1 < sections.length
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
            <div className="flex flex-wrap gap-2">
              {filter === 'Sections' && current && <SecondaryButton disabled={locked || !sectionRows.some(row => changed.has(row.code))}
                onClick={() => save(sectionRows)}>Save section</SecondaryButton>}
              <PrimaryButton disabled={locked || !answers.length} onClick={() => save(items)}>
                {busy === 'appraisal' ? 'Saving…' : 'Save all (' + answers.length + ')'}
              </PrimaryButton>
            </div>
          </div>
        </div>
      ) : null}
      <ActionFeedback action="appraisal" />
    </div>
  )
}
