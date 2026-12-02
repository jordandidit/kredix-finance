import { defaultApplication, createLiability } from '../types/loanApplication.js'
import { FORM_TO_API } from '../constants/lending.js'
import { mapApplicationToApplyRequest } from './applicationMapper.js'

function text(value) {
  const next = String(value ?? '').trim()
  return next || ''
}

function money(value) {
  if (value === '' || value == null) return ''
  return String(value)
}

function yearsFromMonths(months) {
  if (months == null || months === '') return ''
  const n = Number(months)
  if (!Number.isFinite(n)) return ''
  return String(Math.round((n / 12) * 10) / 10)
}

function invertEnumMap(group) {
  const source = FORM_TO_API[group] || {}
  return Object.fromEntries(Object.entries(source).map(([form, api]) => [api, form]))
}

const API_TO_FORM = {
  gender: invertEnumMap('gender'),
  maritalStatus: invertEnumMap('maritalStatus'),
  employmentStatus: invertEnumMap('employmentStatus'),
  productType: {
    ASSET_FINANCE: 'assetFinance',
    FINANCE_LEASE: 'financeLease',
    FACTORING: 'factoring',
    MORTGAGE_FINANCE: 'mortgageFinance',
    MONEY_LENDING: 'moneyLending',
    PAWNSHOP: 'pawnshop',
    // Legacy API enums
    ASSET_FINANCING_LEASING: 'assetFinance',
    BUSINESS_LOAN: 'factoring',
    SALARY_LOAN: 'moneyLending',
    EMERGENCY_LOAN: 'moneyLending',
    OTHER: 'pawnshop',
  },
  repaymentFrequency: invertEnumMap('repaymentFrequency'),
  disbursementMethod: invertEnumMap('disbursementMethod'),
  ownershipType: invertEnumMap('ownershipType'),
}

function mapApiEnum(group, value) {
  if (!value) return ''
  return API_TO_FORM[group]?.[value] || ''
}

function yesNo(value) {
  if (value === true) return 'yes'
  if (value === false) return 'no'
  return ''
}

/**
 * Merge a server application draft into local form defaults (claim seed / resume).
 */
export function mapDraftToFormValues(draft, base = defaultApplication) {
  if (!draft || typeof draft !== 'object') return base

  const personal = draft.personal || {}
  const employment = draft.employment || {}
  const loanRequest = draft.loanRequest || {}
  const financial = draft.financialPosition || {}
  const liabilities = Array.isArray(draft.existingLiabilities) ? draft.existingLiabilities : []
  const collateralRow = Array.isArray(draft.collateral) ? draft.collateral[0] : null
  const guarantorRow = Array.isArray(draft.guarantors) ? draft.guarantors[0] : null

  const provinceRaw = text(personal.residenceProvince)
  const province =
    Object.entries(FORM_TO_API.province).find(([, api]) => api === provinceRaw)?.[0] || provinceRaw

  return {
    ...base,
    personal: {
      ...base.personal,
      fullName: text(personal.fullName) || base.personal.fullName,
      gender: mapApiEnum('gender', personal.gender) || base.personal.gender,
      dateOfBirth: text(personal.dateOfBirth) || base.personal.dateOfBirth,
      nationality: text(personal.nationality) || base.personal.nationality,
      maritalStatus: mapApiEnum('maritalStatus', personal.maritalStatus) || base.personal.maritalStatus,
      nationalId: text(personal.nationalIdOrPassport) || base.personal.nationalId,
      tin: text(personal.tinNumber) || base.personal.tin,
      telephone: text(personal.primaryPhone) || base.personal.telephone,
      altTelephone: text(personal.secondaryPhone) || base.personal.altTelephone,
      email: text(personal.email) || base.personal.email,
    },
    residentialAddress: {
      ...base.residentialAddress,
      village: text(personal.residenceVillage) || base.residentialAddress.village,
      cell: text(personal.residenceCell) || base.residentialAddress.cell,
      sector: text(personal.residenceSector) || base.residentialAddress.sector,
      district: text(personal.residenceDistrict) || base.residentialAddress.district,
      province: province || base.residentialAddress.province,
      yearsAtResidence:
        personal.yearsAtCurrentResidence != null
          ? String(personal.yearsAtCurrentResidence)
          : base.residentialAddress.yearsAtResidence,
    },
    employment: {
      ...base.employment,
      status: mapApiEnum('employmentStatus', employment.employmentStatus) || base.employment.status,
      employerName: text(employment.employerOrBusinessName) || base.employment.employerName,
      position: text(employment.positionOrBusinessActivity) || base.employment.position,
      duration: yearsFromMonths(employment.employmentOrBusinessDurationMonths) || base.employment.duration,
      monthlyIncome: money(employment.averageMonthlyIncome) || base.employment.monthlyIncome,
      otherIncome: money(employment.otherMonthlyIncome) || base.employment.otherIncome,
      otherIncomeSource: text(employment.otherIncomeSource) || base.employment.otherIncomeSource,
    },
    workAddress: {
      ...base.workAddress,
      telephone: text(employment.workOrBusinessPhone) || base.workAddress.telephone,
    },
    financing: {
      ...base.financing,
      amount: money(loanRequest.requestedAmount) || base.financing.amount,
      purpose: text(loanRequest.purpose) || base.financing.purpose,
      productType: mapApiEnum('productType', loanRequest.productType) || base.financing.productType,
      period:
        loanRequest.requestedTenureMonths != null
          ? String(loanRequest.requestedTenureMonths)
          : base.financing.period,
      repaymentMode:
        mapApiEnum('repaymentFrequency', loanRequest.repaymentFrequency) || base.financing.repaymentMode,
      disbursementMethod:
        mapApiEnum('disbursementMethod', loanRequest.disbursementMethod) ||
        base.financing.disbursementMethod,
      // One stored destination: it is a phone number only when the method is mobile money.
      accountNumber:
        (loanRequest.disbursementMethod !== 'MOBILE_MONEY' && text(loanRequest.disbursementDestination)) ||
        base.financing.accountNumber,
      mobileMoneyNumber:
        (loanRequest.disbursementMethod === 'MOBILE_MONEY' && text(loanRequest.disbursementDestination)) ||
        base.financing.mobileMoneyNumber,
      bankName: text(loanRequest.disbursementBankName) || base.financing.bankName,
      accountHolderName:
        (loanRequest.disbursementMethod !== 'MOBILE_MONEY' && text(loanRequest.disbursementAccountHolderName)) ||
        base.financing.accountHolderName,
      mobileMoneyName:
        (loanRequest.disbursementMethod === 'MOBILE_MONEY' && text(loanRequest.disbursementAccountHolderName)) ||
        base.financing.mobileMoneyName,
    },
    financialPosition: {
      ...base.financialPosition,
      salaryIncome: money(financial.monthlySalaryOrBusinessIncome) || base.financialPosition.salaryIncome,
      otherIncome: money(financial.otherMonthlyIncome) || base.financialPosition.otherIncome,
      rent: money(financial.monthlyRent) || base.financialPosition.rent,
      utilities: money(financial.monthlyUtilities) || base.financialPosition.utilities,
      schoolFees: money(financial.monthlySchoolFees) || base.financialPosition.schoolFees,
      food: money(financial.monthlyFoodHousehold) || base.financialPosition.food,
      transport: money(financial.monthlyTransport) || base.financialPosition.transport,
      existingLoanRepayments:
        money(financial.monthlyExistingLoanRepayments) || base.financialPosition.existingLoanRepayments,
      otherExpenses: money(financial.monthlyOtherExpenses) || base.financialPosition.otherExpenses,
    },
    hasLiabilities: liabilities.length ? 'yes' : base.hasLiabilities,
    liabilities: liabilities.length
      ? liabilities.map((row) => ({
          ...createLiability(),
          lender: text(row.lenderName || row.lender),
          originalAmount: money(row.originalAmount),
          outstandingBalance: money(row.outstandingBalance),
          monthlyInstallment: money(row.monthlyInstallment),
        }))
      : base.liabilities,
    collateral: collateralRow
      ? {
          ...base.collateral,
          hasCollateral: 'yes',
          type: text(collateralRow.collateralType),
          marketValue: money(collateralRow.estimatedMarketValue),
          description: text(collateralRow.description),
          ownershipStatus: mapApiEnum('ownershipType', collateralRow.ownershipType),
          ownershipProof: yesNo(collateralRow.proofOfOwnershipProvided) || base.collateral.ownershipProof,
          insurance: yesNo(collateralRow.insured) || base.collateral.insurance,
        }
      : base.collateral,
    guarantor: guarantorRow
      ? {
          ...base.guarantor,
          included: 'yes',
          fullName: text(guarantorRow.fullName),
          nationalId: text(guarantorRow.nationalIdOrPassport),
          telephone: text(guarantorRow.phone || guarantorRow.primaryPhone),
          email: text(guarantorRow.email),
          occupation: text(guarantorRow.employmentOrBusiness || guarantorRow.occupation),
          relationship: text(guarantorRow.relationshipToApplicant || guarantorRow.relationship),
          declaration: guarantorRow.declarationAccepted === true,
        }
      : base.guarantor,
  }
}

export function confirmedStepsForValues(values) {
  const steps = []
  if (values?.hasLiabilities === 'yes' || values?.hasLiabilities === 'no') {
    steps.push('LIABILITIES')
  }
  if (values?.collateral?.hasCollateral || values?.guarantor?.included) {
    steps.push('COLLATERAL_AND_GUARANTORS')
  }
  const files = values?.documents?.files || {}
  if (values?.declaration?.acknowledged || Object.keys(files).length) {
    steps.push('DOCUMENTS')
  }
  return steps
}

/** Build PATCH body from form values + draft version (from last server response). */
export function mapFormToDraftUpdate(values, version) {
  const sections = mapApplicationToApplyRequest(values)
  const parsedVersion = Number(version)
  return {
    version: Number.isFinite(parsedVersion) ? parsedVersion : 0,
    personal: sections.personal,
    employment: sections.employment,
    loanRequest: sections.loanRequest,
    financialPosition: sections.financialPosition,
    existingLiabilities: sections.existingLiabilities,
    collateral: sections.collateral,
    guarantors: sections.guarantors,
    confirmedSteps: confirmedStepsForValues(values),
  }
}

export function draftHasSeededContent(draft) {
  if (!draft) return false
  if (Array.isArray(draft.draftSeededSections) && draft.draftSeededSections.length) return true
  if (draft.personal?.fullName || draft.loanRequest?.requestedAmount) return true
  if (Array.isArray(draft.documents) && draft.documents.length) return true
  return false
}
