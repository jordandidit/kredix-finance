import { api } from '../api/http'
import { toQuery } from '../api/query'

/** GET /api/audit-logs/all — needs VIEW_LOGS. Read only: the server refuses deletes. */
export function listAuditLogs({ page = 0, limit = 50, action, details, from, to } = {}) {
  return api.get(
    `/api/audit-logs/all${toQuery({
      page,
      limit,
      action: action?.trim(),
      details: details?.trim(),
      startDate: from ? `${from}T00:00:00` : null,
      endDate: to ? `${to}T23:59:59` : null,
    })}`,
  )
}

/** GET /api/auth/roles/all — needs VIEW_ROLES. */
export function listRoles() {
  return api.get('/api/auth/roles/all')
}
