export const ANSWER_LABELS = { YES: 'Yes', NO: 'No', NOT_APPLICABLE: 'Not applicable' }

const text = (value) => String(value || '').trim()

/** The answer shown on screen: the unsaved edit if there is one, else the saved answer. */
export function effectiveAnswer(item, draft) {
  return {
    answer: draft?.answer ?? item.currentAnswer?.answer ?? '',
    remarks: draft?.remarks ?? item.currentAnswer?.remarks ?? '',
  }
}

/** Same rule as the server: only a definite system record can contradict an answer. */
export function disagreesWithSystem(answer, systemFact) {
  return (
    (answer === 'YES' && systemFact?.status === 'NOT_SATISFIED') ||
    (answer === 'NO' && systemFact?.status === 'SATISFIED')
  )
}

export function needsRemark(item, { answer, remarks }) {
  if (text(remarks)) return false
  return answer === 'NOT_APPLICABLE' || disagreesWithSystem(answer, item.systemFact)
}

/** Changed rows in the PUT format, plus the rows that cannot be saved yet. */
export function checklistChanges(items, drafts) {
  const answers = []
  const problems = []
  items.forEach((item) => {
    const draft = drafts[item.code]
    if (!draft || !item.answerable) return
    const next = effectiveAnswer(item, draft)
    const saved = effectiveAnswer(item)
    if (next.answer === saved.answer && text(next.remarks) === text(saved.remarks)) return
    if (!next.answer) {
      problems.push({ code: item.code, message: 'Choose an answer' })
    } else if (next.answer === 'NOT_APPLICABLE' && !item.conditional) {
      problems.push({ code: item.code, message: 'Choose Yes or No' })
    } else if (needsRemark(item, next)) {
      problems.push({ code: item.code, message: 'Add a remark' })
    }
    answers.push({
      itemCode: item.code,
      answer: next.answer,
      remarks: text(next.remarks) || undefined,
    })
  })
  return { answers, problems }
}

/** Rows grouped under their section and subsection headings, in server order. */
export function groupBySection(items) {
  const groups = []
  items.forEach((item) => {
    const title = [item.section, item.subsection].filter(Boolean).join(' — ')
    const last = groups[groups.length - 1]
    if (last?.title === title) last.items.push(item)
    else groups.push({ title, items: [item] })
  })
  return groups
}

export function suggestedAnswer(item) {
  if (item.systemFact?.status === 'SATISFIED') return 'YES'
  if (item.systemFact?.status === 'NOT_SATISFIED') return 'NO'
  return ''
}

export function needsAttention(item, draft) {
  const value = effectiveAnswer(item, draft)
  return item.answerable && (item.systemFact?.status === 'NOT_SATISFIED' ||
    (!draft && Boolean(item.disagreement)) || disagreesWithSystem(value.answer, item.systemFact) ||
    needsRemark(item, value) || (value.answer === 'NOT_APPLICABLE' && !item.conditional))
}

export function remainingYes(rows, drafts) {
  return rows.filter(row => row.answerable && !row.conditional &&
    row.systemFact?.status !== 'NOT_SATISFIED' && !effectiveAnswer(row, drafts[row.code]).answer)
}

export function firstMissing(items, message = '') {
  const rows = items.filter(row => row.answerable)
  const codes = String(message).split(/[^A-Za-z0-9_-]+/)
  return codes.map(code => rows.find(row => row.code === code)).find(Boolean) ||
    rows.find(row => !row.currentAnswer?.answer)
}

export function applicableSections(items) {
  return {
    items: items.filter(item => item.answerable),
    deferred: items.filter(item => !item.answerable),
  }
}

export function availableSuggestion(item, draft) {
  return item.answerable && !item.currentAnswer?.answer && !draft ? suggestedAnswer(item) : ''
}

export function applyBulkAnswer(rows, drafts, answer) {
  if (!Object.hasOwn(ANSWER_LABELS, answer) ||
      (answer === 'NOT_APPLICABLE' && !rows.every(row => row.conditional))) return drafts
  const next = { ...drafts }
  for (const row of rows) {
    const value = effectiveAnswer(row, drafts[row.code])
    if (row.answerable && !value.answer) next[row.code] = { ...value, answer }
  }
  return next
}

export function reviewRequired(item, draft) {
  const value = effectiveAnswer(item, draft)
  return item.answerable && (value.answer !== 'YES' || Boolean(item.evidenceChangedSinceAnswer) ||
    disagreesWithSystem(value.answer, item.systemFact))
}

export function acceptSuggestions(items, drafts) {
  const next = { ...drafts }
  for (const row of items) {
    const answer = availableSuggestion(row, drafts[row.code])
    if (answer) next[row.code] = { answer, remarks: '' }
  }
  return next
}

export function completion(items, drafts = {}) {
  const questions = items.filter(item => item.answerable)
  return {
    answered: questions.filter(item => effectiveAnswer(item, drafts[item.code]).answer).length,
    total: questions.length,
  }
}
