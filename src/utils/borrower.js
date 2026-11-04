function cleanPart(value) {
  const text = String(value ?? '').trim()
  if (!text) return ''
  const lower = text.toLowerCase()
  if (lower === 'null' || lower === 'undefined' || lower === 'unknown' || lower === 'unknown borrower') {
    return ''
  }
  return text
}

function joinNameParts(...parts) {
  return parts.map(cleanPart).filter(Boolean).join(' ')
}

/** Pull a human name from any object that might carry identity fields. */
export function nameFromObject(source) {
  if (!source || typeof source !== 'object') return ''
  return (
    cleanPart(source.fullName) ||
    cleanPart(source.full_name) ||
    cleanPart(source.displayName) ||
    cleanPart(source.borrowerName) ||
    cleanPart(source.customerName) ||
    cleanPart(source.applicantName) ||
    cleanPart(source.signedName) ||
    cleanPart(source.name) ||
    joinNameParts(
      source.firstName ?? source.firstname ?? source.first_name,
      source.middleName ?? source.middlename ?? source.middle_name,
      source.lastName ?? source.lastname ?? source.last_name,
    )
  )
}

function personalBlobs(loan) {
  return [
    loan?.application?.personal,
    loan?.applicationSnapshot?.personal,
    loan?.loanApplication?.personal,
    loan?.personal,
    loan?.applicantPersonal,
  ].filter(Boolean)
}

/**
 * Canonical borrower / applicant display name from list rows or loan detail.
 * Prefer application personal.fullName (what the borrower submitted), then auth names.
 */
export function borrowerDisplayName(loan) {
  if (!loan || typeof loan !== 'object') return ''

  for (const personal of personalBlobs(loan)) {
    const fromPersonal = nameFromObject(personal)
    if (fromPersonal) return fromPersonal
  }

  const fromDeclaration =
    cleanPart(loan.application?.declaration?.signedName) ||
    cleanPart(loan.declaration?.signedName)
  if (fromDeclaration) return fromDeclaration

  for (const nested of [loan.borrower, loan.user, loan.customer, loan.applicant, loan.client]) {
    const fromNested = nameFromObject(nested)
    if (fromNested) return fromNested
  }

  const fromTop = nameFromObject(loan)
  if (fromTop) return fromTop

  return (
    joinNameParts(loan.borrowerFirstName, loan.borrowerLastName) ||
    joinNameParts(loan.customerFirstName, loan.customerLastName) ||
    ''
  )
}

/** @deprecated Prefer borrowerDisplayName — kept for existing imports. */
export function borrowerFullName(loan) {
  return borrowerDisplayName(loan)
}

export function borrowerUserId(loan) {
  return String(
    loan?.userId ??
      loan?.borrowerUserId ??
      loan?.borrowerId ??
      loan?.customerId ??
      loan?.clientId ??
      loan?.ownerId ??
      loan?.user?.id ??
      loan?.borrower?.id ??
      '',
  ).trim()
}

export function borrowerLabel(loan) {
  const name = borrowerDisplayName(loan)
  if (name) return name
  const id = borrowerUserId(loan)
  return id ? `Unknown borrower · ${id.slice(0, 8)}` : 'Unknown borrower'
}

export function initialsFromName(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (!parts.length) return 'K'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

/** Attach resolved first/last onto a list row so all consumers see the same name. */
export function withBorrowerName(loan, nameOrParts) {
  if (!loan) return loan
  if (typeof nameOrParts === 'string') {
    const name = cleanPart(nameOrParts)
    if (!name) return loan
    const parts = name.split(/\s+/).filter(Boolean)
    const firstName = parts[0] || null
    const lastName = parts.slice(1).join(' ') || null
    return {
      ...loan,
      firstName: loan.firstName || firstName,
      lastName: loan.lastName || lastName,
      firstname: loan.firstname || firstName,
      lastname: loan.lastname || lastName,
      fullName: loan.fullName || name,
      borrowerName: loan.borrowerName || name,
      application: {
        ...(loan.application || {}),
        personal: {
          ...(loan.application?.personal || {}),
          fullName: loan.application?.personal?.fullName || name,
        },
      },
    }
  }
  const first = cleanPart(nameOrParts?.firstName ?? nameOrParts?.firstname)
  const last = cleanPart(nameOrParts?.lastName ?? nameOrParts?.lastname)
  const full = joinNameParts(first, last) || cleanPart(nameOrParts?.fullName)
  if (!full) return loan
  return withBorrowerName(loan, full)
}
