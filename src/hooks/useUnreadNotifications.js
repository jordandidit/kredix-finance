import { useEffect, useState } from 'react'
import { pageMeta } from '../api/query'
import { NOTIFICATIONS_CHANGED, listMyNotifications } from '../services/notificationService'

/** Unread count for the menu. Stays at 0 if it cannot load: the inbox itself shows errors. */
export function useUnreadNotifications(userId, refreshKey) {
  const [count, setCount] = useState(0)

  useEffect(() => {
    if (!userId) {
      setCount(0)
      return undefined
    }
    let cancelled = false
    const load = () =>
      listMyNotifications(userId, { limit: 1, viewed: false })
        .then((page) => {
          if (!cancelled) setCount(pageMeta(page).totalElements)
        })
        .catch(() => {
          if (!cancelled) setCount(0)
        })
    load()
    window.addEventListener(NOTIFICATIONS_CHANGED, load)
    return () => {
      cancelled = true
      window.removeEventListener(NOTIFICATIONS_CHANGED, load)
    }
  }, [userId, refreshKey])

  return count
}
