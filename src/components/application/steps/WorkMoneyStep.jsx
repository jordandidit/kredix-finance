import EmploymentStep from './EmploymentStep'
import FinancialPositionStep from './FinancialPositionStep'

export default function WorkMoneyStep({ t }) {
  return (
    <div className="space-y-10">
      <EmploymentStep t={t} />
      <FinancialPositionStep t={t} />
    </div>
  )
}
