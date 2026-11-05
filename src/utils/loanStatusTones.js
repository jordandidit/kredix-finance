/**
 * Consistent status colour mapping for loan book, badges, and dashboard chips.
 */
export const LOAN_STATUS_TONES = {
  PENDING: 'bg-[#E8F1FF] text-[#1849A9]',
  AWAITING_BORROWER_INFORMATION: 'bg-[#FFF4D6] text-[#7A5B00]',
  OFFERED: 'bg-[#E8F1FF] text-[#1849A9]',
  READY_TO_DISBURSE: 'bg-[#FFF4D6] text-[#7A5B00]',
  DISBURSED: 'bg-[#E9F8EF] text-[#0F6B4F]',
  ACTIVE: 'bg-[#E9F8EF] text-[#0F6B4F]',
  OVERDUE: 'bg-[#FDECEC] text-[#B42318]',
  DEFAULTED: 'bg-[#FDECEC] text-[#B42318]',
  PAID: 'bg-[#EEF3F0] text-[#3D4A44]',
  EXPIRED: 'bg-[#EEF3F0] text-[#3D4A44]',
  APPROVED: 'bg-[#E9F8EF] text-[#0F6B4F]',
  MORE_INFORMATION_REQUIRED: 'bg-[#FFF4D6] text-[#7A5B00]',
  REVIEW_REQUIRED: 'bg-[#E8F1FF] text-[#1849A9]',
  READY_FOR_REVIEW: 'bg-[#E8F1FF] text-[#1849A9]',
  REVIEWED: 'bg-[#E9F8EF] text-[#0F6B4F]',
  UPLOADED: 'bg-[#E8F1FF] text-[#1849A9]',
  VERIFIED: 'bg-[#E9F8EF] text-[#0F6B4F]',
  REJECTED: 'bg-[#FDECEC] text-[#B42318]',
  GENERATED: 'bg-[#E8F1FF] text-[#1849A9]',
  ACCEPTED: 'bg-[#E9F8EF] text-[#0F6B4F]',
  AUTHORIZED: 'bg-[#E9F8EF] text-[#0F6B4F]',
  VOIDED: 'bg-[#EEF3F0] text-[#3D4A44]',
}

export const LOAN_STATUS_HEX = {
  PENDING: '#68736C',
  OFFERED: '#1849A9',
  READY_TO_DISBURSE: '#C5A35A',
  DISBURSED: '#0F6B4F',
  ACTIVE: '#0F6B4F',
  OVERDUE: '#B42318',
  PAID: '#68736C',
  DEFAULTED: '#7A2E2E',
  AWAITING_BORROWER_INFORMATION: '#C5A35A',
}

export function loanStatusToneClass(status) {
  const key = String(status || '').toUpperCase()
  return LOAN_STATUS_TONES[key] || 'bg-[#EEF3F0] text-[#3D4A44]'
}
