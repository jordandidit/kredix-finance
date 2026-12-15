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

export function applicableSections(items, { employmentStatus } = {}) {
  const visible = items.filter(item => {
    const title = [item.section, item.subsection].join(' ').replaceAll('_', ' ')
    if (['EMPLOYED', 'SALARIED'].includes(employmentStatus)) return !/self[- ]employed/i.test(title)
    if (['SELF_EMPLOYED', 'BUSINESS_OWNER'].includes(employmentStatus)) return !/salaried/i.test(title)
    return true
  })
  // Post-appraisal records are informational. Never hide an editable question.
  return {
    items: visible.filter(item => item.answerable),
    deferred: visible.filter(item => !item.answerable),
  }
}

export function suggestedDrafts(items, drafts) {
  const result = { ...drafts }
  for (const item of items) {
    const answer = suggestedAnswer(item)
    if (answer && item.answerable && !item.currentAnswer?.answer && !drafts[item.code]) {
      result[item.code] = { answer }
    }
  }
  return result
}

export function completion(items, drafts = {}) {
  const questions = items.filter(item => item.answerable)
  return {
    answered: questions.filter(item => effectiveAnswer(item, drafts[item.code]).answer).length,
    total: questions.length,
  }
}
