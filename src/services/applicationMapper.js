import { FILE_TO_DOCUMENT_TYPE, FORM_TO_API } from '../constants/lending.js'
import { BUSINESS_TYPE_LABELS, LOAN_USE_LABELS } from '../utils/applicationConfig.js'
import { toNumber } from '../utils/currency.js'

function mapEnum(group, value) {
  if (!value) return null
  return FORM_TO_API[group]?.[value] || String(value).toUpperCase()
}

function text(value) {
  const next = String(value ?? '').trim()
  return next || null
}

function amount(value) {
  if (value === '' || value == null) return null
  const n = toNumber(value)
  return Number.isFinite(n) ? n : null
}

function numberOrNull(value) {
  if (value === '' || value == null) return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

function formatAddress(address = {}) {
  return [address.village, address.cell, address.sector, address.district, mapEnum('province', address.province) || address.province]
    .map((part) => text(part))
    .filter(Boolean)
    .join(', ')
}

function yearsToMonths(value) {
  const n = numberOrNull(value)
  if (n == null) return null
  return Math.round(n * 12)
}

function maskAccount(value) {
  const digits = String(value || '').replace(/\s/g, '')
  if (digits.length < 4) return digits || null
  return `****${digits.slice(-4)}`
}

export function needsBusinessDocuments(values) {
  const productType = mapEnum('productType', values?.financing?.productType)
  const employmentStatus = mapEnum('employmentStatus', values?.employment?.status)
  if (['FACTORING', 'MONEY_LENDING', 'PAWNSHOP', 'BUSINESS_LOAN'].includes(productType)) return true
  return (
    ['ASSET_FINANCE', 'FINANCE_LEASE', 'ASSET_FINANCING_LEASING'].includes(productType) &&
    ['SELF_EMPLOYED', 'BUSINESS_OWNER'].includes(employmentStatus)
  )
}

/** Asset Finance / Finance Lease need a supplier quotation (Credit Policy §9.4). */
export function needsAssetQuotationDocument(values) {
  const productType = mapEnum('productType', values?.financing?.productType)
  return ['ASSET_FINANCE', 'FINANCE_LEASE', 'ASSET_FINANCING_LEASING'].includes(productType)
}

export function requiredDocumentKeys(values) {
  const keys = ['nationalId', 'proofOfIncome', 'bankStatement', 'proofOfResidence', 'passportPhoto']
  if (needsBusinessDocuments(values)) {
    keys.push('incorporation', 'tinCertificate')
  }
  if (needsAssetQuotationDocument(values)) keys.push('assetQuotation')
  if (values?.collateral?.hasCollateral === 'yes') keys.push('collateralDocs')
  if (values?.guarantor?.included === 'yes') keys.push('guarantorDocs')
  return keys
}

export function collectDocumentUploads(values) {
  const files = values?.documents?.files || {}
  const uploads = []
  const seen = new Set()

  Object.entries(files).forEach(([key, file]) => {
    if (!(file instanceof File)) return
    const documentType = FILE_TO_DOCUMENT_TYPE[key]
    if (!documentType) return
    const unique = `${documentType}:${file.name}:${file.size}`
    if (seen.has(unique)) return
    seen.add(unique)
    uploads.push({ key, documentType, file })
  })

  return uploads
}

export function mapApplicationToApplyRequest(values) {
  const personal = values.personal || {}
  const address = values.residentialAddress || {}
  const employment = values.employment || {}
  const work = values.workAddress || {}
  const financing = values.financing || {}
  const financial = values.financialPosition || {}
  const productType = mapEnum('productType', financing.productType)
  const disbursementMethod = mapEnum('disbursementMethod', financing.disbursementMethod)

  const useLabel =
    LOAN_USE_LABELS[financing.purpose] || text(financing.purpose) || ''
  const useDetail =
    financing.purpose === 'other' ? text(financing.otherPurpose) : null
  const purpose = text(useDetail ? `${useLabel}: ${useDetail}` : useLabel)

  const disbursementDestination =
    disbursementMethod === 'MOBILE_MONEY'
      ? text(financing.mobileMoneyNumber)
      : text(financing.accountNumber)

  const existingLiabilities =
    values.hasLiabilities === 'yes'
      ? (values.liabilities || [])
          .map((row) => ({
            lenderName: text(row.lender),
            originalAmount: amount(row.originalAmount),
            outstandingBalance: amount(row.outstandingBalance),
            monthlyInstallment: amount(row.monthlyInstallment),
          }))
          .filter((row) => row.lenderName)
      : []

  const collateral =
    values.collateral?.hasCollateral === 'yes'
      ? [
          {
            collateralType: text(values.collateral.type),
            estimatedMarketValue: amount(values.collateral.marketValue),
            description: text(values.collateral.description),
            ownershipType: mapEnum('ownershipType', values.collateral.ownershipStatus),
            proofOfOwnershipProvided: values.collateral.ownershipProof === 'yes',
            insured: values.collateral.insurance === 'yes',
          },
        ]
      : []

  const guarantors =
    values.guarantor?.included === 'yes'
      ? [
          {
            fullName: text(values.guarantor.fullName),
            nationalIdOrPassport: text(values.guarantor.nationalId),
            phone: text(values.guarantor.telephone),
            email: text(values.guarantor.email),
            employmentOrBusiness:
              text(values.guarantor.occupation) || text(values.guarantor.employerName),
            residenceAddress: [
              text(values.guarantor.village),
              text(values.guarantor.cell),
              text(values.guarantor.sector),
              text(values.guarantor.district),
              mapEnum('province', values.guarantor.province) || text(values.guarantor.province),
            ]
              .filter(Boolean)
              .join(', ') || null,
            relationshipToApplicant: text(values.guarantor.relationship),
            declarationAccepted: Boolean(values.guarantor.declaration),
          },
        ]
      : []

  return {
    personal: {
      fullName: text(personal.fullName),
      gender: mapEnum('gender', personal.gender),
      dateOfBirth: text(personal.dateOfBirth),
      nationality: text(personal.nationality),
      maritalStatus: mapEnum('maritalStatus', personal.maritalStatus),
      nationalIdOrPassport: text(personal.nationalId),
      tinNumber: text(personal.tin),
      primaryPhone: text(personal.telephone),
      secondaryPhone: text(personal.altTelephone),
      email: text(personal.email),
      residenceVillage: text(address.village),
      residenceCell: text(address.cell),
      residenceSector: text(address.sector),
      residenceDistrict: text(address.district),
      residenceProvince: mapEnum('province', address.province) || text(address.province),
      yearsAtCurrentResidence: numberOrNull(address.yearsAtResidence),
    },
    employment: {
      employmentStatus: mapEnum('employmentStatus', employment.status),
      employerOrBusinessName: text(employment.employerName),
      positionOrBusinessActivity: (() => {
        const typeLabel = BUSINESS_TYPE_LABELS[employment.position]
        if (!typeLabel) return text(employment.position)
        if (employment.position === 'other' && text(employment.otherBusinessType)) {
          return `${typeLabel}: ${text(employment.otherBusinessType)}`
        }
        return typeLabel
      })(),
      employmentOrBusinessDurationMonths: yearsToMonths(employment.duration),
      averageMonthlyIncome: amount(employment.monthlyIncome),
      otherMonthlyIncome: amount(employment.otherIncome),
      otherIncomeSource: text(employment.otherIncomeSource),
      workOrBusinessAddress: formatAddress(work) || text(work.village),
      workOrBusinessPhone: text(work.telephone),
    },
    loanRequest: {
      requestedAmount: amount(financing.amount),
      purpose,
      productType,
      requestedTenureMonths: numberOrNull(financing.period),
      repaymentFrequency: mapEnum('repaymentFrequency', financing.repaymentMode),
      disbursementMethod,
      disbursementDestination,
      disbursementBankName: disbursementMethod === 'BANK_TRANSFER' ? text(financing.bankName) : null,
      disbursementAccountHolderName: disbursementMethod === 'BANK_TRANSFER' ? text(financing.accountHolderName) : null,
      disbursementAccountMasked: disbursementMethod === 'BANK_TRANSFER' ? maskAccount(financing.accountNumber) : null,
      disbursementMobileMoneyName: disbursementMethod === 'MOBILE_MONEY' ? text(financing.mobileMoneyName) : null,
    },
    financialPosition: {
      monthlySalaryOrBusinessIncome: amount(financial.salaryIncome) ?? amount(employment.monthlyIncome),
      otherMonthlyIncome: amount(financial.otherIncome) ?? amount(employment.otherIncome),
      monthlyRent: amount(financial.rent),
      monthlyUtilities: amount(financial.utilities),
      monthlySchoolFees: amount(financial.schoolFees),
      monthlyFoodHousehold: amount(financial.food),
      monthlyTransport: amount(financial.transport),
      monthlyExistingLoanRepayments: amount(financial.existingLoanRepayments),
      monthlyOtherExpenses: amount(financial.otherExpenses),
    },
    existingLiabilities,
    collateral,
    guarantors,
  }
}
