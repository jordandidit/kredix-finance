import { api } from '../api/http'
import { toQuery } from '../api/query'

export function listMyNotifications(userId, { page = 0, limit = 20, viewed } = {}) {
  // toQuery drops false, but viewed=false is a real filter here.
  const query = toQuery({ page, limit, viewed: viewed === undefined ? undefined : String(viewed) })
  return api.get(`/api/notifications/by-user/${encodeURIComponent(userId)}${query}`)
}

export function markNotificationRead(id) {
  return api.patch(`/api/notifications/${encodeURIComponent(id)}/viewed`, { viewed: true })
}

/** Lets the menu badge refresh after a message is read. */
export const NOTIFICATIONS_CHANGED = 'kredix:notifications-changed'
