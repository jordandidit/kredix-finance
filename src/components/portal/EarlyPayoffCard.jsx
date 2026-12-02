import { useState } from 'react'
import { messageFromError } from '../../api/errors'
import { getSettlementQuote } from '../../services/lendingService'
import { formatDate, formatMoney } from '../../utils/money'
import { Alert, Card, DefinitionList, SecondaryButton } from './ui'

/** Shows today's payoff amount. It never pays: staff record the money once Kredix has received it. */
export default function EarlyPayoffCard({ loanId, currency = 'RWF' }) {
  const [quote, setQuote] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    setQuote(null)
    try {
      setQuote(await getSettlementQuote(loanId))
    } catch (err) {
      setError(messageFromError(err, 'Could not get your payoff amount. Please try again.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card className="mb-4">
      <h2 className="text-[16px] font-semibold tracking-[-0.02em] text-[#073D2D]">Pay off early</h2>
      <p className="mt-1 text-[13.5px] text-[#68736C]">
        See how much it would cost to pay off your whole loan today. Checking does not change your loan.
      </p>
      {error ? (
        <div className="mt-4">
          <Alert>{error}</Alert>
        </div>
      ) : null}
      {quote ? (
        <div className="mt-4 space-y-4">
          <DefinitionList
            items={[
              { label: 'Amount for', value: formatDate(quote.quoteDate) },
              { label: 'Loan balance left', value: formatMoney(quote.outstandingPrincipal, currency) },
              { label: 'Interest due', value: formatMoney(quote.accruedOrOutstandingInterest, currency) },
              ...(Number(quote.fees) > 0 ? [{ label: 'Fees', value: formatMoney(quote.fees, currency) }] : []),
              { label: 'Total to pay', value: <strong>{formatMoney(quote.settlementAmount, currency)}</strong> },
            ]}
          />
          <Alert tone="info">
            The amount can change after this date. Before you pay, tell Kredix you want to pay off early, then pay this
            exact amount using the details Kredix shared with you. Kredix closes the loan after confirming the payment.
          </Alert>
        </div>
      ) : null}
      <SecondaryButton type="button" className="mt-4" onClick={load} disabled={loading}>
        {loading ? 'Checking…' : quote ? 'Check again' : 'See payoff amount'}
      </SecondaryButton>
    </Card>
  )
}
