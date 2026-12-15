import { APPLICATION_EXTENDED_FIELDS, GUARANTOR_SELF_CONFIRM } from '../constants/lending.js'
import { factErrors } from '../utils/applicationFacts.js'
import { payBasis, summaryMode, wholePart } from '../utils/applicationWork.js'
import { z } from 'zod'
import { MIN_PRINCIPAL_RWF } from '../constants/lending.js'
import { requiredDocumentKeys } from '../services/applicationMapper.js'
import { isValidTenureMonths, STEPS } from '../utils/applicationConfig.js'

const requiredString = (message) => z.string().trim().min(1, message)

const phone = (t) =>
  z
    .string()
    .trim()
    .min(8, t('errors.telephone'))
    .regex(/^[+\d][\d\s-]{7,18}$/, t('errors.telephone'))

const email = (t) => z.string().trim().email(t('errors.email'))

const optionalString = z.string().optional().or(z.literal(''))

const positiveAmount = (t, messageKey = 'errors.positive') =>
  z.union([z.number(), z.string()]).refine((value) => {
    const n = Number(value)
    return Number.isFinite(n) && n > 0
  }, t(messageKey))

const minPrincipalAmount = (t) =>
  z.union([z.number(), z.string()]).refine((value) => {
    const n = Number(value)
    return Number.isFinite(n) && n >= MIN_PRINCIPAL_RWF
  }, t('errors.minAmount'))

const optionalAmount = z.union([z.number(), z.string(), z.literal('')]).optional()

function isEmployedLike(status) {
  return ['employed', 'selfEmployed', 'businessOwner', 'casualWorker'].includes(status)
}

export function createStepSchema(stepId, t, extended = APPLICATION_EXTENDED_FIELDS) {
  if (extended && ['workMoney', 'loanSecurity'].includes(stepId)) {
    return createStepSchema(stepId, t, false).and(z.any().superRefine((values, ctx) => {
      for (const path of factErrors(values, stepId)) {
        ctx.addIssue({ code: 'custom', path, message: t('checkAnswer') })
      }
    }))
  }
  switch (stepId) {
    case 'personal':
      return z.object({
        personal: z.object({
          fullName: requiredString(t('errors.fullName')),
          gender: requiredString(t('errors.gender')),
          dateOfBirth: requiredString(t('errors.dateOfBirth')),
          nationality: requiredString(t('errors.nationality')),
          maritalStatus: requiredString(t('errors.maritalStatus')),
          nationalId: requiredString(t('errors.nationalId')),
          tin: optionalString,
          telephone: phone(t),
          altTelephone: optionalString,
          email: email(t),
        }),
        residentialAddress: z.object({
          province: requiredString(t('errors.province')),
          district: requiredString(t('errors.district')),
          sector: requiredString(t('errors.sector')),
          cell: requiredString(t('errors.cell')),
          village: requiredString(t('errors.village')),
          street: z.string().max(128).optional(),
          houseNumber: z.string().max(128).optional(),
          yearsAtResidence: optionalAmount.refine(v => wholePart(v), t('wholeYears')),
          monthsAtResidence: optionalAmount.refine(v => wholePart(v, 11), t('extraMonths')),
        }),
      })

    case 'employment':
      return z
        .object({
          employment: z.object({
            status: requiredString(t('errors.employmentStatus')),
            employerName: optionalString,
            position: optionalString,
            otherBusinessType: optionalString,
            durationYears: optionalAmount,
            durationMonths: optionalAmount,
            monthlyIncome: positiveAmount(t, 'errors.monthlyIncome'),
            otherIncome: optionalAmount,
            otherIncomeSource: optionalString,
          }),
          workAddress: z.object({
            sameAsResidential: z.boolean(),
            province: optionalString,
            district: optionalString,
            sector: optionalString,
            cell: optionalString,
            village: optionalString,
            telephone: optionalString,
          }),
        })
        .superRefine((data, ctx) => {
          if (isEmployedLike(data.employment.status)) {
            if (!wholePart(data.employment.durationYears)) {
              ctx.addIssue({ code: 'custom', path: ['employment', 'durationYears'], message: t('wholeYears') })
            }
            if (!wholePart(data.employment.durationMonths, 11)) {
              ctx.addIssue({ code: 'custom', path: ['employment', 'durationMonths'], message: t('extraMonths') })
            }
            if (!String(data.employment.employerName || '').trim()) {
              ctx.addIssue({ code: 'custom', path: ['employment', 'employerName'], message: t('errors.employerName') })
            }
            if (!String(data.employment.position || '').trim()) {
              ctx.addIssue({
                code: 'custom',
                path: ['employment', 'position'],
                message:
                  data.employment.status === 'selfEmployed' || data.employment.status === 'businessOwner'
                    ? t('errors.businessType')
                    : t('errors.position'),
              })
            }
            if (
              (data.employment.status === 'selfEmployed' || data.employment.status === 'businessOwner') &&
              data.employment.position === 'other' &&
              !String(data.employment.otherBusinessType || '').trim()
            ) {
              ctx.addIssue({
                code: 'custom',
                path: ['employment', 'otherBusinessType'],
                message: t('errors.otherBusinessType'),
              })
            }
          }
        })

    case 'financing':
      return z
        .object({
          financing: z.object({
            amount: minPrincipalAmount(t),
            purpose: requiredString(t('errors.purpose')),
            otherPurpose: optionalString,
            productType: requiredString(t('errors.productType')),
            period: z.union([z.number(), z.string()]).refine((value) => isValidTenureMonths(value), t('errors.period')),
            repaymentMode: requiredString(t('errors.repaymentMode')),
            disbursementMethod: requiredString(t('errors.disbursementMethod')),
            bankName: optionalString,
            accountHolderName: optionalString,
            accountNumber: optionalString,
            mobileMoneyNumber: optionalString,
            mobileMoneyName: optionalString,
          }),
        })
        .superRefine((data, ctx) => {
          const f = data.financing
          if (f.purpose === 'other' && !String(f.otherPurpose || '').trim()) {
            ctx.addIssue({ code: 'custom', path: ['financing', 'otherPurpose'], message: t('errors.otherPurpose') })
          }
          if (f.disbursementMethod === 'bank') {
            ;['bankName', 'accountHolderName', 'accountNumber'].forEach((key) => {
              if (!String(f[key] || '').trim()) {
                ctx.addIssue({ code: 'custom', path: ['financing', key], message: t('errors.bankDetails') })
              }
            })
          }
          if (f.disbursementMethod === 'mobileMoney') {
            if (!phone(t).safeParse(f.mobileMoneyNumber).success) {
              ctx.addIssue({ code: 'custom', path: ['financing', 'mobileMoneyNumber'], message: t('errors.telephone') })
            }
            if (!String(f.mobileMoneyName || '').trim()) {
              ctx.addIssue({ code: 'custom', path: ['financing', 'mobileMoneyName'], message: t('errors.mobileMoneyDetails') })
            }
          }
        })

    case 'financial':
      return z
        .object({
          employment: z.object({ status: optionalString }).optional(),
          financialPosition: z.object({
            incomeBasis: optionalString,
            summaryOnly: z.boolean().optional(),
            deductedTotal: optionalAmount,
            salaryIncome: optionalAmount,
            otherIncome: optionalAmount,
            rent: optionalAmount,
            utilities: optionalAmount,
            schoolFees: optionalAmount,
            food: optionalAmount,
            transport: optionalAmount,
            existingLoanRepayments: optionalAmount,
            otherExpenses: optionalAmount,
          }),
          hasLiabilities: requiredString(t('errors.hasLiabilities')),
          liabilities: z.array(
            z.object({
              id: z.string(),
              lender: optionalString,
              deducted: optionalString,
              originalAmount: optionalAmount,
              outstandingBalance: optionalAmount,
              monthlyInstallment: optionalAmount,
            }),
          ),
        })
        .superRefine((data, ctx) => {
          if (data.employment?.status === 'employed' && !payBasis(data)) {
            ctx.addIssue({ code: 'custom', path: ['financialPosition', 'incomeBasis'], message: t('chooseAnswer') })
          }
          if (data.hasLiabilities !== 'yes') return
          if (summaryMode(data)) {
            const { deductedTotal, existingLoanRepayments } = data.financialPosition
            if (!(Number(existingLoanRepayments) > 0)) {
              ctx.addIssue({ code: 'custom', path: ['financialPosition', 'existingLoanRepayments'], message: t('errors.positive') })
            }
            if (deductedTotal === '' || !(Number(deductedTotal) >= 0 && Number(deductedTotal) <= Number(existingLoanRepayments))) {
              ctx.addIssue({ code: 'custom', path: ['financialPosition', 'deductedTotal'], message: t('deductLimit') })
            }
            return
          }
          if (!data.liabilities.length) {
            ctx.addIssue({ code: 'custom', path: ['liabilities'], message: t('errors.liability') })
            return
          }
          data.liabilities.forEach((row, i) => {
            if (payBasis(data) === 'NET_SALARY' && !['yes', 'no'].includes(row.deducted)) {
              ctx.addIssue({ code: 'custom', path: ['liabilities', i, 'deducted'], message: t('chooseAnswer') })
            }
            if (!String(row.lender || '').trim() || !row.originalAmount || !row.outstandingBalance || !row.monthlyInstallment) {
              ctx.addIssue({ code: 'custom', path: ['liabilities', i, 'lender'], message: t('errors.liability') })
            }
          })
        })

    case 'collateral':
      return z
        .object({
          collateral: z.object({
            hasCollateral: requiredString(t('errors.hasCollateral')),
            type: optionalString,
            marketValue: optionalAmount,
            description: optionalString,
            ownershipStatus: optionalString,
            ownershipProof: optionalString,
            insurance: optionalString,
          }),
        })
        .superRefine((data, ctx) => {
          if (data.collateral.hasCollateral !== 'yes') return
          const c = data.collateral
          if (!String(c.type || '').trim() || !c.marketValue || !String(c.description || '').trim() || !c.ownershipStatus) {
            ctx.addIssue({ code: 'custom', path: ['collateral', 'type'], message: t('errors.collateralDetails') })
          }
        })

    case 'guarantor':
      return z
        .object({
          guarantor: z.object({
            included: requiredString(t('errors.includeGuarantor')),
            fullName: optionalString,
            gender: optionalString,
            dateOfBirth: optionalString,
            nationalId: optionalString,
            telephone: optionalString,
            email: optionalString,
            occupation: optionalString,
            employerName: optionalString,
            village: optionalString,
            cell: optionalString,
            sector: optionalString,
            district: optionalString,
            province: optionalString,
            relationship: optionalString,
            declarationAck: z.boolean(),
          }),
        })
        .superRefine((data, ctx) => {
          if (data.guarantor.included !== 'yes') return
          const g = data.guarantor
          const needed = ['fullName', 'nationalId', 'telephone', 'occupation', 'relationship']
          needed.forEach((key) => {
            if (!String(g[key] || '').trim()) {
              ctx.addIssue({ code: 'custom', path: ['guarantor', key], message: t('errors.guarantorDetails') })
            }
          })
          if (g.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(g.email)) {
            ctx.addIssue({ code: 'custom', path: ['guarantor', 'email'], message: t('errors.email') })
          }
          if (!GUARANTOR_SELF_CONFIRM && !g.declarationAck) {
            ctx.addIssue({ code: 'custom', path: ['guarantor', 'declarationAck'], message: t('errors.guarantorAck') })
          }
        })

    case 'documents':
      return z
        .object({
          financing: z.object({ productType: optionalString }).optional(),
          employment: z.object({ status: optionalString }).optional(),
          collateral: z.object({ hasCollateral: optionalString }).optional(),
          guarantor: z.object({ included: optionalString }).optional(),
          documents: z.object({
            files: z.record(z.string(), z.any()).optional(),
          }),
        })
        .superRefine((data, ctx) => {
          const files = data.documents.files || {}
          requiredDocumentKeys(data).forEach((key) => {
            if (!files[key]) {
              ctx.addIssue({
                code: 'custom',
                path: ['documents', 'files', key],
                message: t('errors.requiredDocument'),
              })
            }
          })
        })

    case 'review':
      return z
        .object({
          declaration: z.object({
            acknowledged: z.boolean(),
            signedName: requiredString(t('errors.signedName')),
            signedDate: requiredString(t('errors.signedDate')),
          }),
        })
        .superRefine((data, ctx) => {
          if (!data.declaration.acknowledged) {
            ctx.addIssue({
              code: 'custom',
              path: ['declaration', 'acknowledged'],
              message: t('errors.declarationAck'),
            })
          }
        })

    case 'workMoney':
      return createStepSchema('employment', t).and(createStepSchema('financial', t))

    case 'loanSecurity':
      return createStepSchema('financing', t)
        .and(createStepSchema('collateral', t))
        .and(createStepSchema('guarantor', t))

    case 'docsReview':
      return createStepSchema('documents', t).and(createStepSchema('review', t))

    default:
      return z.object({})
  }
}

export function applyZodErrors(result, setError) {
  if (result.success) return []
  const paths = []
  result.error.issues.forEach((issue) => {
    const path = issue.path.join('.')
    paths.push(path)
    setError(path, { type: 'manual', message: issue.message })
  })
  return paths
}

/** Validate every wizard step before final submit. */
export function validateAllApplicationSteps(values, t) {
  for (let index = 0; index < STEPS.length; index += 1) {
    const step = STEPS[index]
    const parsed = createStepSchema(step.id, t).safeParse(values)
    if (!parsed.success) {
      return { success: false, stepIndex: index, stepId: step.id, result: parsed }
    }
  }
  return { success: true, stepIndex: -1, stepId: null, result: null }
}

export function questionsLeft(stepId, values, t) {
  const parsed = createStepSchema(stepId, t).safeParse(values)
  return parsed.success ? 0 : new Set(parsed.error.issues.map(issue => issue.path.join('.'))).size
}
