import { createContext, useContext } from 'react'
import { Alert } from '../../portal/ui'

const ActionFeedbackContext = createContext(null)

/** Provides the latest mutation result `{ action, tone, text }` to nested forms. */
export function ActionFeedbackProvider({ feedback, children }) {
  return (
    <ActionFeedbackContext.Provider value={feedback || null}>{children}</ActionFeedbackContext.Provider>
  )
}

/**
 * Renders success/error for a specific save/submit action, directly under that button.
 * Only shows when the latest feedback matches `action`.
 */
function resolveTone(tone) {
  if (tone === 'success' || tone === 'warning' || tone === 'info') return tone
  return 'error'
}

export function ActionFeedback({ action, className = 'mt-3' }) {
  const feedback = useContext(ActionFeedbackContext)
  if (!feedback || !action || feedback.action !== action) return null
  return (
    <div className={className} role="status" aria-live="polite">
      <Alert tone={resolveTone(feedback.tone)}>{feedback.text}</Alert>
    </div>
  )
}

/** Optional local feedback when a panel manages its own mutations (e.g. credit scoring). */
export function LocalActionFeedback({ feedback, action, className = 'mt-3' }) {
  if (!feedback || !action || feedback.action !== action) return null
  return (
    <div className={className} role="status" aria-live="polite">
      <Alert tone={resolveTone(feedback.tone)}>{feedback.text}</Alert>
    </div>
  )
}
