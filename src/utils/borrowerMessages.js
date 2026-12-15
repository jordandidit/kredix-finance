import { kigaliInput } from './money.js'

function messageTarget(item, loans) {
  const data = item.payload || item.data || {}
  const text = [item.actionType, data.actionType, item.type, item.title, item.content, item.message].join(' ').replaceAll('_', ' ')
  const ref = String(item.loanReference || data.loanReference || data.reference || text).match(/\bLN-[A-Z0-9-]+\b/i)?.[0]?.toUpperCase()
  const id = item.loanId || data.loanId
  const loan = loans.find(row => id ? (row.id || row.loanId) === id : ref && row.reference === ref)
  const request = /(?:more |additional )?information (?:required|request)|awaiting borrower information/i.test(text)
  const path = request ? '/documents' : /(?:agreement|offer) (?:is )?(?:ready|generated)|loan approved/i.test(text) ? '/agreement' : ''
  return { id: id || loan?.id || loan?.loanId || ref, path, text, loan }
}

export function notificationLink(item, loans = []) {
  const { id, path } = messageTarget(item, loans)
  return id ? '/loans/' + encodeURIComponent(id) + path : null
}

export function requestResolved(item, items, loans = []) {
  const target = messageTarget(item, loans)
  if (!target.id || target.path !== '/documents') return false
  if (target.loan?.status === 'AWAITING_BORROWER_INFORMATION') return false
  if (['OFFERED', 'READY_TO_DISBURSE', 'DISBURSED', 'ACTIVE', 'OVERDUE', 'DEFAULTED', 'PAID', 'DECLINED', 'EXPIRED'].includes(target.loan?.status)) return true
  return items.some(other => {
    const next = messageTarget(other, loans)
    return next.id === target.id && Date.parse(kigaliInput(other.createdAt)) > Date.parse(kigaliInput(item.createdAt)) &&
      /loan (?:approved|declined|disbursed)|agreement ready|offer ready/i.test(next.text)
  })
}
