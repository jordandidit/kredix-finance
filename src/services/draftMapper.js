import { APPLICATION_EXTENDED_FIELDS } from '../constants/lending.js'
import { restoreFacts } from '../utils/applicationFacts.js'
import { BUSINESS_TYPE_LABELS, purposeFields } from '../utils/applicationConfig.js'
import { splitMonths } from '../utils/applicationWork.js'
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
export function mapDraftToFormValues(draft, base = defaultApplication, extended = APPLICATION_EXTENDED_FIELDS) {
  if (!draft || typeof draft !== 'object') return base

  const personal = draft.personal || {}
  const employment = draft.employment || {}
  const loanRequest = draft.loanRequest || {}
  const financial = draft.financialPosition || {}
  const liabilities = Array.isArray(draft.existingLiabilities) ? draft.existingLiabilities : []
  const collateralRow = Array.isArray(draft.collateral) ? draft.collateral[0] : null
  const guarantorRow = Array.isArray(draft.guarantors) ? draft.guarantors[0] : null

  const activity = text(employment.positionOrBusinessActivity)
  const [label, ...detail] = activity.split(': ')
  const business = ['SELF_EMPLOYED', 'BUSINESS_OWNER'].includes(employment.employmentStatus)
  const businessType = business && Object.keys(BUSINESS_TYPE_LABELS).find(key => BUSINESS_TYPE_LABELS[key] === label || key === label)
  const provinceRaw = text(personal.residenceProvince)
  const province =
    Object.entries(FORM_TO_API.province).find(([, api]) => api === provinceRaw)?.[0] || provinceRaw

  return {
    ...base,
    ...(extended && { facts: restoreFacts(draft, base.facts) }),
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
      street: text(personal.street) || base.residentialAddress.street,
      houseNumber: text(personal.houseNumber) || base.residentialAddress.houseNumber,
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
      position: businessType || (business && activity ? 'other' : activity || base.employment.position),
      otherBusinessType: businessType === 'other' ? detail.join(': ') : business && !businessType ? activity : base.employment.otherBusinessType,
      ...splitMonths(employment.employmentOrBusinessDurationMonths),
      monthlyIncome: money(employment.averageMonthlyIncome ?? financial.monthlySalaryOrBusinessIncome) || base.employment.monthlyIncome,
      otherIncome: money(employment.otherMonthlyIncome ?? financial.otherMonthlyIncome) || base.employment.otherIncome,
      otherIncomeSource: text(employment.otherIncomeSource) || base.employment.otherIncomeSource,
    },
    workAddress: {
      ...base.workAddress,
      telephone: text(employment.workOrBusinessPhone) || base.workAddress.telephone,
    },
    financing: {
      ...base.financing,
      amount: money(loanRequest.requestedAmount) || base.financing.amount,
      ...(loanRequest.purpose ? purposeFields(loanRequest.purpose) : {}),
      loanType: loanRequest.loanTypeSource === 'ANSWERED' ? loanRequest.loanType : '',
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
      incomeBasis: text(financial.incomeBasis),
      summaryOnly: !liabilities.length && financial.monthlyLoanRepaymentsAlreadyDeductedFromNetSalary != null,
      deductedTotal: money(financial.monthlyLoanRepaymentsAlreadyDeductedFromNetSalary),
      salaryIncome: money(employment.averageMonthlyIncome ?? financial.monthlySalaryOrBusinessIncome) || base.financialPosition.salaryIncome,
      otherIncome: money(employment.otherMonthlyIncome ?? financial.otherMonthlyIncome) || base.financialPosition.otherIncome,
      rent: money(financial.monthlyRent) || base.financialPosition.rent,
      utilities: money(financial.monthlyUtilities) || base.financialPosition.utilities,
      schoolFees: money(financial.monthlySchoolFees) || base.financialPosition.schoolFees,
      food: money(financial.monthlyFoodHousehold) || base.financialPosition.food,
      transport: money(financial.monthlyTransport) || base.financialPosition.transport,
      existingLoanRepayments:
        money(financial.monthlyExistingLoanRepayments) || base.financialPosition.existingLoanRepayments,
      otherExpenses: money(financial.monthlyOtherExpenses) || base.financialPosition.otherExpenses,
    },
    hasLiabilities: liabilities.length || Number(financial.monthlyExistingLoanRepayments) > 0
      ? 'yes' : financial.monthlyExistingLoanRepayments === 0 ? 'no' : base.hasLiabilities,
    liabilities: liabilities.length
      ? liabilities.map((row) => ({
          ...createLiability(),
          lenderType: text(row.lenderType),
          deducted: yesNo(row.deductedFromReportedNetSalary),
          lender: text(row.lenderName || row.lender),
          originalAmount: money(row.originalAmount),
          outstandingBalance: money(row.outstandingBalance),
          monthlyInstallment: money(row.monthlyInstallment),
        }))
      : Array.isArray(draft.existingLiabilities) ? [] : base.liabilities,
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
          occupation: text(guarantorRow.employmentOrBusiness || guarantorRow.occupation).split(' at ')[0],
          employerName: text(guarantorRow.employmentOrBusiness).split(' at ').slice(1).join(' at '),
          relationship: text(guarantorRow.relationshipToApplicant || guarantorRow.relationship),
          ...(extended && guarantorRow.applicantDeclaredFinances && {
            monthlyIncome: money(guarantorRow.applicantDeclaredFinances.monthlyIncome),
            monthlyObligations: money(guarantorRow.applicantDeclaredFinances.monthlyObligations),
            guaranteesOthers: yesNo(guarantorRow.applicantDeclaredFinances.guaranteesOthers),
            installmentsGuaranteedForOthers: money(guarantorRow.applicantDeclaredFinances.installmentsGuaranteedForOthers),
          }),
          declarationAck: guarantorRow.declarationAccepted === true,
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
export function mapFormToDraftUpdate(values, version, extended = APPLICATION_EXTENDED_FIELDS) {
  const sections = mapApplicationToApplyRequest(values, extended)
  const parsedVersion = Number(version)
  return {
    version: Number.isFinite(parsedVersion) ? parsedVersion : 0,
    ...sections,
    confirmedSteps: confirmedStepsForValues(values),
  }
}

export function draftHasSeededContent(draft) {
  if (!draft) return false
  if (Array.isArray(draft.draftSeededSections) && draft.draftSeededSections.length) return true
  if (draft.personal?.fullName || draft.loanRequest?.requestedAmount || draft.employment?.employmentStatus ||
      draft.employment?.averageMonthlyIncome != null || draft.guarantors?.length || draft.existingLiabilities?.length) return true
  if (Array.isArray(draft.documents) && draft.documents.length) return true
  return false
}
