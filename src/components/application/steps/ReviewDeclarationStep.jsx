import { APPLICATION_EXTENDED_FIELDS, GUARANTOR_SELF_CONFIRM } from '../../../constants/lending'
import { factReview, incomeTotal } from '../../../utils/applicationFacts'
import { payBasis, summaryMode, businessApplicant } from '../../../utils/applicationWork'
import { useWatch } from 'react-hook-form'
import FormSection from '../fields/FormSection'
import FormInput from '../fields/FormInput'
import { CheckboxField } from '../fields/RadioGroup'
import { provinceLabel } from '../../../data/rwandaAdmin'
import { BUSINESS_TYPES } from '../../../utils/applicationConfig'
import { formatRwfDisplay } from '../../../utils/currency'

const BUSINESS_TYPE_KEYS = new Set(BUSINESS_TYPES)

function Row({ label, value }) {
  if (value == null || value === '') return null
  return (
    <div className="flex flex-col gap-0.5 border-b border-[#E4E9E6] py-3 sm:flex-row sm:justify-between sm:gap-6">
      <dt className="text-[13px] text-[#68736C]">{label}</dt>
      <dd className="text-[14.5px] font-medium text-[#111814] sm:text-right">{value}</dd>
    </div>
  )
}

function Block({ title, onEdit, editLabel, children }) {
  return (
    <section className="rounded-[16px] border border-[#E4E9E6] bg-white p-4 md:p-5">
      <div className="mb-1 flex items-center justify-between gap-3">
        <h3 className="text-[16px] font-semibold text-[#111814]">{title}</h3>
        <button type="button" className="text-[13px] font-semibold text-[#0F6B4F]" onClick={onEdit}>
          {editLabel}
        </button>
      </div>
      <dl>{children}</dl>
    </section>
  )
}

function opt(t, prefix, value) {
  if (!value) return ''
  return t(`${prefix}.${value}`) || value
}

function fileName(file) {
  return file?.name || ''
}

export default function ReviewDeclarationStep({ t, onEdit }) {
  const values = useWatch()
  const p = values.personal || {}
  const a = values.residentialAddress || {}
  const e = values.employment || {}
  const w = values.workAddress?.sameAsResidential ? { ...a, sameAsResidential: true } : values.workAddress || {}
  const f = values.financing || {}
  const fp = values.financialPosition || {}
  const c = values.collateral || {}
  const g = values.guarantor || {}
  const other = APPLICATION_EXTENDED_FIELDS ? incomeTotal(values.facts?.incomeLines) : e.otherIncome
  const d = values.documents || {}

  return (
    <div className="space-y-8">
      <FormSection title={t('sections.review')} description={t('sections.reviewHint')}>
        <div className="space-y-4">
          <Block title={t('sections.personal')} onEdit={() => onEdit(0)} editLabel={t('edit')}>
            <Row label={t('fields.fullName')} value={p.fullName} />
            <Row label={t('fields.gender')} value={opt(t, 'options', p.gender)} />
            <Row label={t('fields.dateOfBirth')} value={p.dateOfBirth} />
            <Row label={t('fields.nationality')} value={p.nationality} />
            <Row label={t('fields.maritalStatus')} value={opt(t, 'options', p.maritalStatus)} />
            <Row label={t('fields.nationalId')} value={p.nationalId} />
            <Row label={t('fields.tin')} value={p.tin} />
            <Row label={t('fields.telephone')} value={p.telephone} />
            <Row label={t('fields.altTelephone')} value={p.altTelephone} />
            <Row label={t('fields.email')} value={p.email} />
          </Block>

          <Block title={t('sections.address')} onEdit={() => onEdit(0)} editLabel={t('edit')}>
            <Row label={t('fields.province')} value={provinceLabel(a.province) || a.province} />
            <Row label={t('fields.district')} value={a.district} />
            <Row label={t('fields.sector')} value={a.sector} />
            <Row label={t('fields.cell')} value={a.cell} />
            <Row label={t('fields.village')} value={a.village} />
            <Row label={t('street')} value={a.street} />
            <Row label={t('houseNumber')} value={a.houseNumber} />
            <Row label={t('fields.yearsAtResidence')} value={a.yearsAtResidence} />
            <Row label={t('extraMonths')} value={a.monthsAtResidence} />
          </Block>

          <Block title={t('sections.employment')} onEdit={() => onEdit(1)} editLabel={t('edit')}>
            <Row label={t('fields.employmentStatus')} value={opt(t, 'options', e.status)} />
            <Row label={t('fields.employerOrBusiness')} value={e.employerName} />
            <Row
              label={t('fields.positionOrNature')}
              value={
                BUSINESS_TYPE_KEYS.has(e.position)
                  ? e.position === 'other' && e.otherBusinessType
                    ? `${opt(t, 'options', e.position)} — ${e.otherBusinessType}`
                    : opt(t, 'options', e.position)
                  : e.position
              }
            />
            {e.status !== 'notEmployed' && <>
              <Row label={t('workYears')} value={e.durationYears} />
              <Row label={t('extraMonths')} value={e.durationMonths} />
            </>}
            <Row label={t('fields.monthlyIncome')} value={e.monthlyIncome === '' ? '' : formatRwfDisplay(e.monthlyIncome)} />
            <Row label={t('fields.otherIncome')} value={other === '' ? '' : formatRwfDisplay(other)} />
            <Row label={t('fields.otherIncomeSource')} value={APPLICATION_EXTENDED_FIELDS ? '' : e.otherIncomeSource} />
            <Row label={t('sameAsResidential')} value={w.sameAsResidential ? t('yes') : t('no')} />
            <Row label={t('fields.province')} value={provinceLabel(w.province) || w.province} />
            <Row label={t('fields.district')} value={w.district} />
            <Row label={t('fields.sector')} value={w.sector} />
            <Row label={t('fields.cell')} value={w.cell} />
            <Row label={t('fields.village')} value={w.village} />
          </Block>

          <Block title={t('sections.financial')} onEdit={() => onEdit(1)} editLabel={t('edit')}>
            <Row label={t('fields.salaryIncome')} value={e.monthlyIncome === '' ? '' : formatRwfDisplay(e.monthlyIncome)} />
            <Row label={t('fields.rent')} value={fp.rent === '' ? '' : formatRwfDisplay(fp.rent)} />
            <Row label={t('fields.existingLoanRepayments')} value={fp.existingLoanRepayments === '' ? '' : formatRwfDisplay(fp.existingLoanRepayments)} />
            <Row label={t('fields.hasLiabilities')} value={values.hasLiabilities === 'yes' ? t('yes') : values.hasLiabilities === 'no' ? t('no') : ''} />
            {payBasis(values) && <Row label={t('basisQuestion')} value={t(payBasis(values) === 'NET_SALARY' ? 'yes' : 'no')} />}
            {summaryMode(values) && <Row label={t('deductTotal')} value={formatRwfDisplay(fp.deductedTotal)} />}
            {values.hasLiabilities === 'yes' && !summaryMode(values) && (values.liabilities || []).map((row, i) => (
              <Row
                key={row.id || i}
                label={`${t('fields.lender')} ${i + 1}`}
                value={`${row.lender || '—'} · ${row.outstandingBalance === '' ? '' : formatRwfDisplay(row.outstandingBalance)}${payBasis(values) === "NET_SALARY" && row.deducted ? " · " + t("deductQuestion") + " " + t(row.deducted) : ""}`}
              />
            ))}
          </Block>

          <Block title={t('sections.financing')} onEdit={() => onEdit(2)} editLabel={t('edit')}>
            <Row label={t('fields.amount')} value={f.amount === '' ? '' : formatRwfDisplay(f.amount)} />
            <Row
              label={t('fields.purpose')}
              value={
                f.purpose === 'other' && f.otherPurpose
                  ? `${opt(t, 'options', f.purpose)} — ${f.otherPurpose}`
                  : opt(t, 'options', f.purpose) || f.purpose
              }
            />
            <Row label={t('fields.productType')} value={opt(t, 'options', f.productType) || f.productType} />
            <Row
              label={t('fields.period')}
              value={
                f.period
                  ? Number(f.period) === 1
                    ? t('getStarted.months', { count: f.period })
                    : t('getStarted.monthsPlural', { count: f.period })
                  : ''
              }
            />
            <Row label={t('fields.repaymentMode')} value={opt(t, 'options', f.repaymentMode)} />
            <Row label={t('fields.disbursementMethod')} value={opt(t, 'options', f.disbursementMethod)} />
            {f.disbursementMethod === 'mobileMoney' ? (
              <>
                <Row label={t('fields.mobileMoneyNumber')} value={f.mobileMoneyNumber} />
                <Row label={t('fields.mobileMoneyName')} value={f.mobileMoneyName} />
              </>
            ) : (
              <>
                <Row label={t('fields.bankName')} value={f.bankName} />
                <Row label={t('fields.accountNumber')} value={f.accountNumber} />
              </>
            )}
          </Block>

          <Block title={t('sections.collateral')} onEdit={() => onEdit(2)} editLabel={t('edit')}>
            <Row
              label={t('fields.hasCollateral')}
              value={c.hasCollateral === 'notApplicable' ? t('notApplicable') : c.hasCollateral ? t(c.hasCollateral) : ''}
            />
            <Row label={t('fields.collateralType')} value={c.type} />
            <Row label={t('fields.marketValue')} value={c.marketValue === '' ? '' : formatRwfDisplay(c.marketValue)} />
            <Row label={t('fields.collateralDescription')} value={c.description} />
          </Block>

          <Block title={t('sections.guarantor')} onEdit={() => onEdit(2)} editLabel={t('edit')}>
            <Row label={t('fields.includeGuarantor')} value={g.included ? t(g.included) : ''} />
            {g.included === 'yes' && <>
              <Row label={t('declaredBy')} value={g.fullName} />
              <Row label={t('fields.telephone')} value={g.telephone} />
              <Row label={t('fields.relationship')} value={g.relationship} />
            </>}
          </Block>

          {APPLICATION_EXTENDED_FIELDS && <Block title={t('otherFacts')} onEdit={() => onEdit(1)} editLabel={t('edit')}>
            {factReview(values, t, GUARANTOR_SELF_CONFIRM).map(([label, value], i) => <Row key={i} label={label} value={value} />)}
          </Block>}

          <Block title={t('sections.documents')} onEdit={() => onEdit(3)} editLabel={t('edit')}>
            <Row
              label={t('fields.applicantType')}
              value={businessApplicant(e.status) ? t('options.businessApplicant') : t('options.individual')}
            />
            {Object.entries(d.files || {}).map(([key, file]) => (
              <Row key={key} label={t(`docs.${key}`) === `docs.${key}` ? key : t(`docs.${key}`)} value={fileName(file)} />
            ))}
          </Block>
        </div>
      </FormSection>

      <FormSection title={t('sections.declaration')}>
        <div className="rounded-[16px] border border-[#E4E9E6] bg-[#FAFBFA] p-4 md:p-5">
          <p className="whitespace-pre-line text-[14.5px] leading-relaxed text-[#111814]">{t('declaration')}</p>
        </div>
        <div className="mt-5 space-y-4">
          <CheckboxField name="declaration.acknowledged" label={t('fields.declarationAck')} required />
          <div className="grid gap-4 md:grid-cols-2">
            <FormInput name="declaration.signedName" label={t('fields.signedName')} required />
            <FormInput name="declaration.signedDate" label={t('fields.signedDate')} type="date" required />
          </div>
        </div>
      </FormSection>
    </div>
  )
}
