import { prefillWork, pendingApplication } from './applicationWork.js'
import { pageContent } from '../api/query'
import { PROVINCE_TO_API, RWANDA_PROVINCES, districtsOf, sectorsOf } from '../data/rwandaAdmin'
import { mapDraftToFormValues } from '../services/draftMapper'
import { getMyLoan, listMyLoans } from '../services/lendingService'
import { GENDERS, MARITAL_STATUSES } from './applicationConfig'

function text(value) {
  const next = String(value ?? '').trim()
  return next || ''
}

function pick(...values) {
  for (const value of values) {
    const next = text(value)
    if (next) return next
  }
  return ''
}

function keepOrFill(current, next) {
  return text(current) || text(next) || ''
}

function formGender(value) {
  const raw = text(value).toLowerCase()
  if (!raw) return ''
  if (GENDERS.includes(raw)) return raw
  if (raw === 'm' || raw === 'male' || raw === 'man') return 'male'
  if (raw === 'f' || raw === 'female' || raw === 'woman') return 'female'
  if (raw === 'other' || raw === 'o') return 'other'
  return ''
}

function formMaritalStatus(value) {
  const raw = text(value)
    .toLowerCase()
    .replace(/[\s-]+/g, '')
  if (!raw) return ''
  const match = MARITAL_STATUSES.find((status) => status.toLowerCase() === raw)
  return match || ''
}

/** Profile / API province → form dataset key (East, Kigali, …). */
export function formProvince(value) {
  const raw = text(value)
  if (!raw) return ''
  if (RWANDA_PROVINCES.includes(raw)) return raw
  const byLabel = Object.entries(PROVINCE_TO_API).find(
    ([key, api]) =>
      api.toLowerCase() === raw.toLowerCase() || key.toLowerCase() === raw.toLowerCase(),
  )
  if (byLabel && RWANDA_PROVINCES.includes(byLabel[0])) return byLabel[0]
  const hit = RWANDA_PROVINCES.find((name) => name.toLowerCase() === raw.toLowerCase())
  return hit || ''
}

function formDate(value) {
  const raw = text(value)
  if (!raw) return ''
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10)
  const parsed = new Date(raw)
  if (Number.isNaN(parsed.getTime())) return ''
  return parsed.toISOString().slice(0, 10)
}

function resolveDistrict(province, candidate) {
  if (!province || !candidate) return ''
  if (districtsOf(province).includes(candidate)) return candidate
  return districtsOf(province).find((name) => name.toLowerCase() === candidate.toLowerCase()) || ''
}

function resolveSector(province, district, candidate) {
  if (!province || !district || !candidate) return ''
  if (sectorsOf(province, district).includes(candidate)) return candidate
  return (
    sectorsOf(province, district).find((name) => name.toLowerCase() === candidate.toLowerCase()) || ''
  )
}

/**
 * Prefill About-you fields from a prior loan application payload (API shape).
 * Personal, residential address and work details — not loan product / amounts.
 */
export function prefillFromPriorApplication(values, application) {
  if (!application || !values) return values
  const seed =
    application.personal || application.employment || application.loanRequest
      ? application
      : application.application || null
  if (!seed) return values

  const mapped = mapDraftToFormValues(seed, values)
  // A previous payslip is not an answer about today's salary.
  mapped.financialPosition.incomeBasis = values.financialPosition.incomeBasis
  mapped.financialPosition.deductedTotal = values.financialPosition.deductedTotal
  mapped.liabilities = mapped.liabilities.map(row => ({ ...row, deducted: '' }))
  return {
    ...prefillWork(values, mapped),
    facts: {
      ...values.facts,
      incomeLines: values.facts?.incomeLines?.length ? values.facts.incomeLines : mapped.facts?.incomeLines || [],
    },
    personal: { ...values.personal, ...mapped.personal },
    residentialAddress: { ...values.residentialAddress, ...mapped.residentialAddress },
    financing: {
      ...values.financing,
      accountHolderName: keepOrFill(values.financing?.accountHolderName, mapped.personal?.fullName),
    },
  }
}

/**
 * Prefill from the signed-in profile. Never overwrites values already filled
 * (draft, prior application, or borrower edits).
 */
export function prefillFromUser(values, user) {
  if (!user || !values) return values

  const fullName = pick(
    values.personal?.fullName,
    [user.firstname || user.firstName, user.lastname || user.lastName].filter(Boolean).join(' '),
    user.fullName,
    user.name,
    user.displayName,
  )

  const province = formProvince(
    values.residentialAddress?.province || user.province || user.residenceProvince,
  )
  const district = resolveDistrict(
    province,
    pick(values.residentialAddress?.district, user.district, user.residenceDistrict),
  )
  const sector = resolveSector(
    province,
    district,
    pick(values.residentialAddress?.sector, user.sector, user.residenceSector),
  )

  const personal = {
    ...values.personal,
    fullName: keepOrFill(values.personal?.fullName, fullName),
    gender: keepOrFill(values.personal?.gender, formGender(user.gender)),
    dateOfBirth: keepOrFill(
      values.personal?.dateOfBirth,
      formDate(user.dateOfBirth || user.dob || user.birthDate),
    ),
    nationality: keepOrFill(values.personal?.nationality, user.nationality),
    maritalStatus: keepOrFill(values.personal?.maritalStatus, formMaritalStatus(user.maritalStatus)),
    nationalId: keepOrFill(
      values.personal?.nationalId,
      user.nationalId || user.nationalIdOrPassport || user.idNumber || user.nationalIdNumber,
    ),
    tin: keepOrFill(values.personal?.tin, user.tinNumber || user.tin),
    telephone: keepOrFill(
      values.personal?.telephone,
      user.phoneNumber || user.telephone || user.primaryPhone,
    ),
    altTelephone: keepOrFill(values.personal?.altTelephone, user.secondaryPhone || user.altTelephone),
    email: keepOrFill(values.personal?.email, user.email),
  }

  const residentialAddress = {
    ...values.residentialAddress,
    province: keepOrFill(values.residentialAddress?.province, province),
    district: keepOrFill(values.residentialAddress?.district, district),
    sector: keepOrFill(values.residentialAddress?.sector, sector),
    cell: keepOrFill(values.residentialAddress?.cell, user.cell || user.residenceCell),
    village: keepOrFill(values.residentialAddress?.village, user.village || user.residenceVillage),
    yearsAtResidence: keepOrFill(
      values.residentialAddress?.yearsAtResidence,
      user.yearsAtCurrentResidence != null ? String(user.yearsAtCurrentResidence) : '',
    ),
  }

  return {
    ...values,
    personal,
    residentialAddress,
    financing: {
      ...values.financing,
      accountHolderName: keepOrFill(values.financing?.accountHolderName, personal.fullName),
    },
  }
}

/** Profile first, then prior application fills remaining gaps (ID, DOB, address, …). */
export function prefillPersonalDetails(values, { user = null, priorApplication = null, verified = {} } = {}) {
  let next = values
  // Prior application is richer for ID / DOB / nationality — apply first, then profile fills gaps.
  next = prefillFromPriorApplication(next, priorApplication)
  next = prefillFromUser(next, user)
  return {
    ...prefillWork(next, next),
    personal: { ...next.personal, ...verified },
  }
}

/** Load the most recent loan application for the signed-in borrower (best-effort). */
export async function loadPriorApplication(onPending) {
  try {
    const page = await listMyLoans({ page: 0, limit: onPending ? 100 : 5, sortBy: 'createdAt', order: 'desc' })
    const rows = pageContent(page)
    onPending?.(pendingApplication(rows))
    for (const loan of rows.slice(0, 5)) {
      const id = loan?.id || loan?.loanId
      if (!id) continue
      try {
        const detail = await getMyLoan(id)
        const application = detail?.application || detail?.loanApplication || null
        if (application?.personal?.fullName || application?.personal?.nationalIdOrPassport) {
          return application
        }
        if (application?.personal || application?.employment) return application
      } catch {
        // Try the next loan.
      }
    }
  } catch {
    // No prior loans / network — caller keeps profile-only prefill.
  }
  return null
}
