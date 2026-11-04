import { getAdminLoan } from '../services/adminLendingService'
import { getUserInfoById } from '../services/authService'
import {
  borrowerDisplayName,
  borrowerUserId,
  withBorrowerName,
} from './borrower'

async function mapPool(items, concurrency, worker) {
  const results = new Map()
  let index = 0

  async function run() {
    while (index < items.length) {
      const current = index
      index += 1
      const item = items[current]
      try {
        results.set(item, await worker(item))
      } catch {
        results.set(item, null)
      }
    }
  }

  const runners = Array.from({ length: Math.min(concurrency, items.length) }, () => run())
  await Promise.all(runners)
  return results
}

function loanKey(loan) {
  return String(loan?.id ?? loan?.loanId ?? '')
}

/**
 * Fill missing borrower names on admin list rows so queues match case-file titles.
 * 1) Auth user-info by userId (any staff JWT)
 * 2) Loan detail application.personal.fullName for anything still missing
 */
export async function hydrateBorrowerNames(loans) {
  const list = Array.isArray(loans) ? loans : []
  if (!list.length) return list

  let next = list.map((loan) => ({ ...loan }))

  const missingUserIds = [
    ...new Set(
      next
        .filter((loan) => !borrowerDisplayName(loan))
        .map((loan) => borrowerUserId(loan))
        .filter(Boolean),
    ),
  ]

  if (missingUserIds.length) {
    const authNames = await mapPool(missingUserIds, 4, async (userId) => {
      const info = await getUserInfoById(userId)
      return (
        borrowerDisplayName(info) ||
        borrowerDisplayName({ firstname: info?.firstname, lastname: info?.lastname }) ||
        null
      )
    })

    next = next.map((loan) => {
      if (borrowerDisplayName(loan)) return loan
      const userId = borrowerUserId(loan)
      const name = userId ? authNames.get(userId) : null
      return name ? withBorrowerName(loan, name) : loan
    })
  }

  const stillMissing = next.filter((loan) => loanKey(loan) && !borrowerDisplayName(loan))
  if (!stillMissing.length) return next

  const details = await mapPool(stillMissing.map(loanKey), 3, async (id) => getAdminLoan(id))

  return next.map((loan) => {
    if (borrowerDisplayName(loan)) return loan
    const detail = details.get(loanKey(loan))
    if (!detail) return loan

    const name =
      borrowerDisplayName(detail) ||
      detail.application?.personal?.fullName ||
      detail.application?.declaration?.signedName
    if (!name) {
      // Still merge personal blob for later consumers.
      if (detail.application?.personal && !loan.application?.personal) {
        return {
          ...loan,
          firstName: loan.firstName ?? detail.firstName ?? null,
          lastName: loan.lastName ?? detail.lastName ?? null,
          application: {
            ...(loan.application || {}),
            personal: { ...detail.application.personal },
            declaration: detail.application.declaration,
            loanRequest: detail.application.loanRequest || loan.application?.loanRequest,
          },
          productType:
            loan.productType ||
            detail.productType ||
            detail.application?.loanRequest?.productType ||
            null,
        }
      }
      return loan
    }

    const merged = withBorrowerName(
      {
        ...loan,
        productType:
          loan.productType ||
          detail.productType ||
          detail.application?.loanRequest?.productType ||
          null,
        application: {
          ...(loan.application || {}),
          personal: {
            ...(loan.application?.personal || {}),
            ...(detail.application?.personal || {}),
          },
          loanRequest: loan.application?.loanRequest || detail.application?.loanRequest,
        },
      },
      name,
    )
    return merged
  })
}
