import FinancingRequestStep from './FinancingRequestStep'
import CollateralStep from './CollateralStep'
import GuarantorStep from './GuarantorStep'

export default function LoanSecurityStep({ t }) {
  return (
    <div className="space-y-10">
      <FinancingRequestStep t={t} />
      <CollateralStep t={t} />
      <GuarantorStep t={t} />
    </div>
  )
}
