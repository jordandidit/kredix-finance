import { maskId } from '../../../utils/maskId.js'
import { enumLabel } from '../../../utils/displayLabels.js'
import { formatDateTime, formatMoney } from '../../../utils/money'
import { Card, DefinitionList } from '../../portal/ui'
import CollateralAssessmentForm from './CollateralAssessmentForm'
import GuarantorAssessmentForm from './GuarantorAssessmentForm'
import GuarantorOfficerRecordForm from './GuarantorOfficerRecordForm'
import { GUARANTOR_OFFICER_RECORD } from '../../../constants/lending'
import { guarantorStatusLabel } from '../../../utils/guarantorRecord'
import { recordGuarantorConfirmation } from '../../../services/guarantorConfirmation'
import { labelMap, valueOrMissing } from './display'
import { OWNERSHIP_TYPE_LABELS } from './labels'

function assessmentEntries(assessment) {
  if (!assessment || typeof assessment !== 'object') return []
  return Object.entries(assessment)
    .filter(([, value]) => value !== null && value !== undefined && typeof value !== 'object')
    .map(([label, value]) => ({
      label: enumLabel(label),
      value: /nationalId|passport/i.test(label) ? maskId(value)
        : /At$|Date$/.test(label) ? formatDateTime(value)
        : /Amount|Value|Income|Balance/i.test(label) ? formatMoney(value)
        : /Status|Type|Outcome/i.test(label) ? enumLabel(value) : String(value),
    }))
}

function findCollateralAssessment(reviews, collateralId) {
  if (!collateralId || !Array.isArray(reviews)) return null
  return (
    reviews.find(
      (item) =>
        item?.collateralId === collateralId ||
        item?.id === collateralId ||
        item?.collateral?.id === collateralId,
    ) || null
  )
}

function findGuarantorAssessment(reviews, guarantorId) {
  if (!guarantorId || !Array.isArray(reviews)) return null
  return (
    reviews.find(
      (item) =>
        item?.guarantorId === guarantorId ||
        item?.id === guarantorId ||
        item?.guarantor?.id === guarantorId,
    ) || null
  )
}

export default function SecuritySection({
  loan,
  collateralAssessments = [],
  guarantorAssessments = [],
  canAppraise = false,
  busy,
  onSaveCollateralAssessment,
  onSaveGuarantorAssessment,
}) {
  const collateral = Array.isArray(loan.application?.collateral) ? loan.application.collateral : []
  const guarantors = Array.isArray(loan.application?.guarantors) ? loan.application.guarantors : []
  const currency = loan.currency || 'RWF'
  const collateralReviews = Array.isArray(collateralAssessments)
    ? collateralAssessments
    : Array.isArray(collateralAssessments?.content)
      ? collateralAssessments.content
      : []
  const guarantorReviews = Array.isArray(guarantorAssessments)
    ? guarantorAssessments
    : Array.isArray(guarantorAssessments?.content)
      ? guarantorAssessments.content
      : []

  return (
    <div className="space-y-4">
      <div id="officer-security-collateral" className="scroll-mt-24">
      <Card>
        <h2 className="text-[16px] font-semibold">Collateral</h2>
        <p className="mt-1 text-[13px] text-[#68736C]">
          Declared application data. Staff appraisal is separate from document verification.
        </p>
        {collateral.length === 0 ? (
          <p className="mt-3 text-[14.5px] text-[#68736C]">Not provided</p>
        ) : (
          <ul className="mt-4 space-y-4">
            {collateral.map((item, index) => {
              const collateralId = item.id || item.collateralId
              const existing = findCollateralAssessment(collateralReviews, collateralId)
              return (
                <li
                  key={collateralId || index}
                  id={collateralId ? `officer-collateral-${collateralId}` : undefined}
                  className="scroll-mt-24 rounded-[12px] border border-[#E4E9E6] p-4"
                >
                  <p className="text-[13px] font-semibold text-[#0F6B4F]">Collateral {index + 1}</p>
                  <div className="mt-3">
                    <DefinitionList
                      items={[
                        { label: 'Type', value: enumLabel(item.collateralType || item.type) },
                        {
                          label: 'Declared value',
                          value: valueOrMissing(
                            item.declaredValue ?? item.estimatedValue ?? item.value,
                            (v) => formatMoney(v, currency),
                          ),
                        },
                        {
                          label: 'Ownership',
                          value: labelMap(OWNERSHIP_TYPE_LABELS, item.ownershipType || item.ownership),
                        },
                        {
                          label: 'Description',
                          value: valueOrMissing(item.description),
                          wide: true,
                        },
                        {
                          label: 'Location',
                          value: valueOrMissing(item.location || item.assetLocation),
                          wide: true,
                        },
                        {
                          label: 'Proof / registration',
                          value: valueOrMissing(item.proofOfOwnership || item.registrationNumber),
                        },
                        {
                          label: 'Insurance',
                          value: item.insuranceDetails || enumLabel(item.insuranceStatus),
                        },
                        ...(existing?.status
                          ? [{ label: 'Appraisal status', value: enumLabel(existing.status) }]
                          : []),
                        ...(GUARANTOR_OFFICER_RECORD
                          ? [{
                              label: 'Guarantor confirmation',
                              value: guarantorStatusLabel(item.confirmationStatus, item.confirmationSource),
                            }]
                          : []),
                      ]}
                    />
                  </div>
                  {canAppraise ? (
                    <CollateralAssessmentForm
                      collateralId={collateralId}
                      existingAssessment={existing}
                      busy={busy}
                      onSave={onSaveCollateralAssessment}
                    />
                  ) : null}
                </li>
              )
            })}
          </ul>
        )}
      </Card>
      </div>

      <Card>
        <h2 className="text-[16px] font-semibold">Collateral assessments</h2>
        {collateralReviews.length === 0 ? (
          <p className="mt-3 text-[14.5px] text-[#68736C]">No collateral assessments returned.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {collateralReviews.map((item, index) => (
              <li key={item.id || item.collateralId || index} className="rounded-[12px] border border-[#E4E9E6] p-4">
                <DefinitionList items={assessmentEntries(item)} />
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div id="officer-security-guarantors" className="scroll-mt-24">
      <Card>
        <h2 className="text-[16px] font-semibold">Guarantors</h2>
        <p className="mt-1 text-[13px] text-[#68736C]">
          Optional on the application. Declared only when the borrower included one. Staff appraisal is
          separate from document verification and does not record legal guarantee execution.
        </p>
        {guarantors.length === 0 ? (
          <p className="mt-3 text-[14.5px] text-[#68736C]">None declared — guarantor is optional for this file.</p>
        ) : (
          <ul className="mt-4 space-y-4">
            {guarantors.map((item, index) => {
              const guarantorId = item.id || item.guarantorId
              const existing = findGuarantorAssessment(guarantorReviews, guarantorId)
              return (
                <li
                  key={guarantorId || index}
                  id={guarantorId ? `officer-guarantor-${guarantorId}` : undefined}
                  className="scroll-mt-24 rounded-[12px] border border-[#E4E9E6] p-4"
                >
                  <p className="text-[13px] font-semibold text-[#0F6B4F]">Guarantor {index + 1}</p>
                  <div className="mt-3">
                    <DefinitionList
                      items={[
                        { label: 'Full name', value: valueOrMissing(item.fullName || item.name) },
                        { label: 'Relationship', value: valueOrMissing(item.relationship) },
                        {
                          label: 'National ID',
                          value: maskId(item.nationalIdOrPassport || item.nationalId),
                        },
                        { label: 'Phone', value: valueOrMissing(item.phoneNumber || item.primaryPhone) },
                        { label: 'Email', value: valueOrMissing(item.email) },
                        {
                          label: 'Residence',
                          value: valueOrMissing(item.residenceAddress || item.address),
                          wide: true,
                        },
                        {
                          label: 'Employer / occupation',
                          value: valueOrMissing(item.employerOrOccupation || item.occupation),
                        },
                        {
                          label: 'Acknowledgement',
                          value:
                            item.acknowledgementAccepted == null && item.acknowledged == null
                              ? 'Not provided'
                              : item.acknowledgementAccepted || item.acknowledged
                                ? 'Acknowledged'
                                : 'Not acknowledged',
                        },
                        ...(existing?.status
                          ? [{ label: 'Appraisal status', value: enumLabel(existing.status) }]
                          : []),
                      ]}
                    />
                  </div>
                  {canAppraise ? (
                    <GuarantorAssessmentForm
                      guarantorId={guarantorId}
                      existingAssessment={existing}
                      busy={busy}
                      onSave={onSaveGuarantorAssessment}
                    />
                  ) : null}
                  {canAppraise && GUARANTOR_OFFICER_RECORD ? (
                    <GuarantorOfficerRecordForm
                      guarantorId={guarantorId}
                      busy={busy}
                      onSave={recordGuarantorConfirmation}
                    />
                  ) : null}
                </li>
              )
            })}
          </ul>
        )}
      </Card>
      </div>

      <Card>
        <h2 className="text-[16px] font-semibold">Guarantor assessments</h2>
        {guarantorReviews.length === 0 ? (
          <p className="mt-3 text-[14.5px] text-[#68736C]">No guarantor assessments returned.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {guarantorReviews.map((item, index) => (
              <li key={item.id || item.guarantorId || index} className="rounded-[12px] border border-[#E4E9E6] p-4">
                <DefinitionList items={assessmentEntries(item)} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
