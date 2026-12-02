import { useEffect, useRef, useState } from 'react'
import { getAdminLoan, listAdminLoanDocuments, listAdminLoanReviews } from '../../../services/adminLendingService'
import { loanSnapshot } from '../../../utils/loanSnapshot'
import { Alert, SecondaryButton } from '../../portal/ui'

const CHECK_EVERY_MS = 60_000

/** Warns when someone else changed the open loan. Only a warning: the server still decides what is allowed. */
export default function LoanChangedNotice({ loan, documents, reviews, paused, onReload }) {
  const shown = loanSnapshot(loan, documents, reviews)
  const latest = useRef({ shown, paused })
  latest.current = { shown, paused }
  const [changedFrom, setChangedFrom] = useState(null)
  const [failed, setFailed] = useState(false)
  const loanId = loan?.id

  useEffect(() => {
    if (!loanId) return undefined
    let cancelled = false
    const check = async () => {
      if (latest.current.paused || document.visibilityState === 'hidden') return
      const before = latest.current.shown
      try {
        const now = loanSnapshot(
          ...(await Promise.all([getAdminLoan(loanId), listAdminLoanDocuments(loanId), listAdminLoanReviews(loanId)])),
        )
        // Skip if this screen saved or reloaded while we were asking.
        if (cancelled || latest.current.paused || latest.current.shown !== before) return
        setChangedFrom(now === before ? null : before)
      } catch {
        /* try again on the next check */
      }
    }
    const timer = window.setInterval(check, CHECK_EVERY_MS)
    window.addEventListener('focus', check)
    return () => {
      cancelled = true
      window.clearInterval(timer)
      window.removeEventListener('focus', check)
    }
  }, [loanId])

  if (changedFrom !== shown) return null

  const reload = async () => {
    setFailed(false)
    try {
      await onReload()
    } catch {
      setFailed(true)
    }
  }

  return (
    <div className="mb-4 space-y-2" role="status">
      <Alert tone="warning">This loan changed since you opened it. Reload before you decide anything.</Alert>
      {failed ? <Alert>Could not reload. Try again.</Alert> : null}
      <SecondaryButton onClick={reload}>Reload loan</SecondaryButton>
    </div>
  )
}
