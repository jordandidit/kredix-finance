/** Lifecycle milestones for borrower loan detail — derived only from known status. */

const STEPS = [
  { id: 'submitted', label: 'Submitted' },
  { id: 'review', label: 'Under review' },
  { id: 'offer', label: 'Offer' },
  { id: 'accepted', label: 'Accepted' },
  { id: 'repaying', label: 'Active' },
]

export function borrowerTimeline(status) {
  const s = String(status || '').toUpperCase()
  let active = 0
  if (s === 'PENDING' || s === 'AWAITING_BORROWER_INFORMATION') active = 1
  else if (s === 'OFFERED') active = 2
  else if (s === 'READY_TO_DISBURSE') active = 3
  else if (['DISBURSED', 'ACTIVE', 'OVERDUE', 'DEFAULTED', 'PAID'].includes(s)) active = 4
  else if (s === 'EXPIRED') active = -1

  return STEPS.map((step, index) => ({
    ...step,
    state: active < 0 ? 'idle' : index < active ? 'done' : index === active ? 'current' : 'upcoming',
  }))
}
