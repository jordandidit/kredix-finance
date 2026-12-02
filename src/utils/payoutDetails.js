/** Payout form values: staff entries first, then what the borrower gave in the application. */
export function payoutDetails(form, loanRequest = {}) {
  const requestedMethod = loanRequest.disbursementMethod || null
  const method = form.method || requestedMethod || 'BANK_TRANSFER'
  const sameMethod = !requestedMethod || requestedMethod === method
  const requestedBank = (requestedMethod === 'BANK_TRANSFER' && loanRequest.disbursementBankName) || ''
  const bankName = method === 'BANK_TRANSFER' ? form.bankName || requestedBank : ''
  const bankChanged = Boolean(requestedBank && bankName && bankName !== requestedBank)
  const typedMask = String(form.destinationAccountMasked || '').trim()
  // The saved number belongs to the borrower's own choice, so a different method or bank needs its own.
  const needsMask = (!sameMethod || bankChanged) && !typedMask
  const saved = String(loanRequest.disbursementDestination || '').trim()
  const savedMask = saved ? `****${saved.length > 4 ? saved.slice(-4) : ''}` : ''
  return {
    method,
    requestedMethod,
    methodChanged: !sameMethod,
    bankName,
    requestedBank,
    bankChanged,
    needsMask,
    accountMask: typedMask || (sameMethod && !bankChanged ? savedMask : ''),
    complete: Boolean((method !== 'BANK_TRANSFER' || bankName) && !needsMask),
  }
}
