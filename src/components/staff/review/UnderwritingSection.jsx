import { affordability } from '../../../utils/affordability.js'
import { enumLabel } from '../../../utils/displayLabels.js'
import { formatMoney } from '../../../utils/money.js'
import { Card, DefinitionList } from '../../portal/ui'
import { valueOrMissing } from './display'

function asList(value) {
  if (Array.isArray(value)) return value
  return []
}

/**
 * Product underwriting from GET .../underwriting.
 * Render API blockers/rules only — do not reimplement product rules in the UI.
 */
export default function UnderwritingSection({ underwriting, assessment }) {
  if (!underwriting) {
    return (
      <Card>
        <h2 className="text-[16px] font-semibold">Product underwriting</h2>
        <p className="mt-3 text-[14.5px] text-[#68736C]">
          Not loaded. Refresh after document verification or collateral acceptance.
        </p>
      </Card>
    )
  }

  const blockers = asList(underwriting.blockers)
  const warnings = asList(underwriting.warnings)
  const rules = asList(underwriting.rules)
  const terms = underwriting.termsEvaluated || {}

  return (
    <Card>
      <h2 className="text-[16px] font-semibold">Product underwriting</h2>
      <p className="mt-1 text-[13px] text-[#68736C]">
        Affordability is assessed separately. {affordability(assessment).value}
      </p>
      <div className="mt-4">
        <DefinitionList
          items={[
            { label: 'Product', value: enumLabel(underwriting.product) },
            { label: 'Product rules met', value: underwriting.ready === true ? 'Yes' : 'No' },
            {
              label: 'Amount basis',
              value: enumLabel(terms.amountBasis),
            },
            {
              label: 'Evaluated amount',
              value: formatMoney(terms.amount, terms.currency),
            },
            {
              label: 'Tenure',
              value: valueOrMissing(terms.tenureMonths, (v) => `${v} months`),
            },
            {
              label: 'Frequency',
              value: enumLabel(terms.repaymentFrequency),
            },
          ]}
        />
      </div>

      {blockers.length ? (
        <div className="mt-4">
          <p className="text-[13px] font-semibold text-[#8B2E2E]">Blockers</p>
          <ul className="mt-2 space-y-1 text-[13.5px] text-[#3D4A44]">
            {blockers.map((item, index) => (
              <li key={item.code || index}>
                <span className="font-medium">{item.code ? enumLabel(item.code) : `Blocker ${index + 1}`}</span>
                {item.message ? ` — ${item.message}` : ''}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="mt-4 text-[13.5px] text-[#0F6B4F]">No underwriting blockers.</p>
      )}

      {warnings.length ? (
        <div className="mt-4">
          <p className="text-[13px] font-semibold text-[#7A5B00]">Warnings</p>
          <ul className="mt-2 space-y-1 text-[13.5px] text-[#3D4A44]">
            {warnings.map((item, index) => (
              <li key={item.code || index}>
                <span className="font-medium">{item.code ? enumLabel(item.code) : `Warning ${index + 1}`}</span>
                {item.message ? ` — ${item.message}` : ''}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {rules.length ? (
        <div className="mt-4">
          <p className="text-[13px] font-semibold text-[#3D4A44]">Rules</p>
          <ul className="mt-2 divide-y divide-[#E4E9E6]">
            {rules.map((rule, index) => (
              <li key={rule.code || index} className="flex justify-between gap-3 py-2 text-[13.5px]">
                <span>{rule.code ? enumLabel(rule.code) : `Rule ${index + 1}`}</span>
                <span
                  className={
                    rule.status === 'PASSED' ? 'font-medium text-[#0F6B4F]' : 'font-medium text-[#8B2E2E]'
                  }
                >
                  {enumLabel(rule.status)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Card>
  )
}
