import { APPLICATION_EXTENDED_FIELDS } from '../../../constants/lending'
import { BusinessFigures, Referees } from './ApplicationFacts'
import FinancingRequestStep from './FinancingRequestStep'
import CollateralStep from './CollateralStep'
import GuarantorStep from './GuarantorStep'

export default function LoanSecurityStep({ t }) {
  return (
    <div className="space-y-10">
      <FinancingRequestStep t={t} />
      {APPLICATION_EXTENDED_FIELDS && <BusinessFigures step="loanSecurity" t={t} />}
      <CollateralStep t={t} />
      <GuarantorStep t={t} />
      {APPLICATION_EXTENDED_FIELDS && <Referees t={t} />}
    </div>
  )
}
