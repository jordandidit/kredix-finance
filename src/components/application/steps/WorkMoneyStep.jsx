import { APPLICATION_EXTENDED_FIELDS } from '../../../constants/lending'
import { WorkFacts } from './ApplicationFacts'
import EmploymentStep from './EmploymentStep'
import FinancialPositionStep from './FinancialPositionStep'

export default function WorkMoneyStep({ t }) {
  return (
    <div className="space-y-10">
      <EmploymentStep t={t} />
      <FinancialPositionStep t={t} />
      {APPLICATION_EXTENDED_FIELDS && <WorkFacts t={t} />}
    </div>
  )
}
