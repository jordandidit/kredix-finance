import AgreementReader from '../components/portal/AgreementReader'
import { acceptGate, acknowledged, agreementLabel, agreementContent, keyFactsView, reviewKey, reviewedInTab } from '../utils/offerFacts'
import { loanStatusLabel, enumLabel } from '../utils/displayLabels'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { userMessageFromError } from '../api/errors'
import { useAuth } from '../auth/AuthContext'
import { canAcceptLoan, canDeclineLoan } from '../auth/roles'
import { INTEREST_METHOD_LABELS, REPAYMENT_FREQUENCY_LABELS } from '../constants/lending'
import {
  acceptLoan,
  acknowledgeLoanKeyFacts,
  declineLoan,
  getLoanAgreement,
  getLoanOffer,
  getLoanSchedule,
  getMyLoan,
} from '../services/lendingService'
import { formatDate, formatDateTime, formatMoney } from '../utils/money'
import LoanSubnav from '../components/portal/LoanSubnav'
import {

  Alert,
  Card,
  DefinitionList,
  LoadingScreen,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  StatusBadge,
} from '../components/portal/ui'

/**
 * Borrower offer screen. Opening this page calls GET /offer which marks KFS PRESENTED.
 * Do not prefetch this route or call /offer elsewhere.
 */
export default function LoanAgreement() {
  const { loanId } = useParams()
  return <Offer key={loanId} loanId={loanId} />
}

function Offer({ loanId }) {
  const { user } = useAuth()
  const [opened, setOpened] = useState(null)
  const [schedule, setSchedule] = useState([])
  const [loan, setLoan] = useState(null)
  const [offer, setOffer] = useState(null)
  const [agreement, setAgreement] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [staleOffer, setStaleOffer] = useState(false)

  const load = async () => {
    const loanResult = await getMyLoan(loanId)
    setLoan(loanResult)

    const status = loanResult.status
    // GET /offer presents the KFS. Call it only when the borrower intentionally
    // opens an offer that is still awaiting acceptance.
    if (status === 'OFFERED') {
      const [offerResult, rows] = await Promise.all([
        getLoanOffer(loanId), getLoanSchedule(loanId).catch(() => []),
      ])
      setSchedule(rows)
      setOffer(offerResult)
    } else {
      setOffer(null)
    }

    try {
      const agreementResult = await getLoanAgreement(loanId)
      setAgreement(agreementResult)
    } catch {
      setAgreement(null)
    }
  }

  useEffect(() => {
    let cancelled = false
    setLoan(null)
    setOffer(null)
    setAgreement(null)
    setLoading(true)
    setError('')
    setStaleOffer(false)
    load()
      .catch((err) => {
        if (!cancelled) setError(userMessageFromError(err, 'Could not load the offer.'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [loanId])

  const run = async (label, action) => {
    setBusy(label)
    setError('')
    try {
      await action()
      setStaleOffer(false)
      await load()
    } catch (err) {
      if (err?.code === 'AGREEMENT_VERSION_MISMATCH') {
        setStaleOffer(true)
        setError(
          userMessageFromError(
            err,
            'The agreement changed. Review the reloaded terms, then accept again.',
          ),
        )
        try {
          await load()
          setStaleOffer(false)
        } catch {
          /* keep prior offer until reload succeeds */
        }
      } else {
        setError(userMessageFromError(err))
      }
    } finally {
      setBusy('')
    }
  }

  if (loading) return <LoadingScreen label="Loading offer" />

  const offered = loan?.status === 'OFFERED'
  const currency = loan?.currency || offer?.currency || 'RWF'
  const agreementVersion = offer?.agreementVersion ?? agreement?.version
  const termsHash = offer?.termsHash ?? agreement?.termsHash
  const facts = keyFactsView({
    ...loan, ...offer, schedule: offer?.schedule || schedule,
    latePaymentTerms: offer?.latePaymentTerms || agreement?.latePaymentTerms || loan?.latePaymentTerms,
  })
  const terms = agreementContent(agreement, offer, loan)
  const revision = reviewKey(loanId, agreementVersion, termsHash)
  const gate = acceptGate({ loan, keyFacts: offer, agreement, agreementOpened: Boolean(terms && revision && (opened === revision || reviewedInTab(revision))) })
  const canAccept = gate.canAccept &&
    offered &&
    Boolean(terms) &&
    canAcceptLoan(user) &&
    agreementVersion != null &&
    Boolean(termsHash) &&
    !staleOffer
  const canDecline = offered && canDeclineLoan(user)

  return (
    <div>
      <PageHeader
        eyebrow={loan?.reference || offer?.loanReference || 'Loan'}
        title="Offer"
        description={offered ? 'Review the key facts and agreement before accepting.' : 'Offer and agreement details for this application.'}
        actions={loan ? <StatusBadge value={loan.status} labels={{ [loan.status]: loanStatusLabel(loan.status, 'borrower') }} /> : null}
      />
      <LoanSubnav />
      {error ? (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      ) : null}
      {staleOffer ? (
        <div className="mb-4">
          <Alert tone="warning">
            The offer changed. Reload this page and review the new terms before accepting.
          </Alert>
        </div>
      ) : null}

      {offer ? (
        <Card className="mb-4">
          <h2 className="text-[16px] font-semibold">Final offer terms</h2>
          <p>These are the approved terms. Your repayments are fixed at the amounts below.</p>
          <div className="mt-4">
            <DefinitionList
              items={[
                {
                  label: 'Approved principal',
                  value: formatMoney(offer.approvedPrincipal, currency),
                },
                {
                  label: 'Interest rate',
                  value:
                    offer.interestRate != null
                      ? `${offer.interestRate}% ${
                          offer.interestRateUnit === 'PERCENT_PER_MONTH' ? 'per month' : ''
                        }`.trim()
                      : '—',
                },
                {
                  label: 'Interest type',
                  value:
                    offer.interestTypeDisplay ||
                    INTEREST_METHOD_LABELS[offer.interestCalculationMethod] ||
                    enumLabel(offer.interestCalculationMethod) ||
                    '—',
                },
                { label: 'Tenure', value: offer.tenureMonths != null ? `${offer.tenureMonths} months` : '—' },
                {
                  label: 'Frequency',
                  value:
                    REPAYMENT_FREQUENCY_LABELS[offer.repaymentFrequency] ||
                    enumLabel(offer.repaymentFrequency) ||
                    '—',
                },
                {
                  label: 'Regular installment',
                  value: formatMoney(offer.regularInstallmentAmount, currency),
                },
                {
                  label: 'Number of repayments',
                  value: offer.numberOfRepayments ?? '—',
                },
                {
                  label: 'Total known fees',
                  value:
                    facts.knownFees == null ? 'Not provided' : formatMoney(facts.knownFees, currency),
                },
                {
                  label: 'Total amount to repay',
                  value: formatMoney(offer.totalAmountToRepay ?? offer.scheduledTotalPayable, currency),
                },
                ...(facts.totalCostOfCredit != null
                  ? [{ label: 'Total cost of credit', value: formatMoney(facts.totalCostOfCredit, currency) }] : []),
                ...(offer.totalInterestPayable != null
                  ? [{ label: 'Total interest', value: formatMoney(offer.totalInterestPayable, currency) }]
                  : offer.totalInterest != null ? [{ label: 'Total interest', value: formatMoney(offer.totalInterest, currency) }]
                  : facts.totalInterest != null ? [{ label: 'Total interest (derived)', value: formatMoney(facts.totalInterest, currency) }] : []),
                ...(offer.annualRateNominal != null ? [{ label: 'Nominal annual rate', value: offer.annualRateNominal + '%' }]
                  : facts.annualRateNominal != null ? [{ label: 'Nominal annual rate (derived)', value: facts.annualRateNominal + '%' }] : []),
                ...(facts.firstDueDate ? [{ label: 'First payment', value: formatDate(facts.firstDueDate) }] : []),
                ...(facts.payoutAccount ? [{ label: 'Payout account', value: facts.payoutAccount }] : []),
                ...(typeof facts.latePaymentTerms === 'string' ? [{ label: 'Late payment', value: facts.latePaymentTerms }] : []),
                {
                  label: 'Key facts',
                  value: offer.kfsAcknowledgedAt
                    ? `Acknowledged ${formatDateTime(offer.kfsAcknowledgedAt)}`
                    : acknowledged(offer) ? 'Acknowledged' : offer.kfsPresentedAt
                      ? 'Ready to acknowledge'
                      : 'Pending',
                },
                { label: 'Agreement number', value: offer.agreementNumber || '—' },
                {
                  label: 'Agreement',
                  value: offer.agreementStatus ? agreementLabel(offer.agreementStatus) : (offer.agreementVersion != null ? `Version ${offer.agreementVersion}` : '—'),
                },
              ]}
            />
          </div>
          {Array.isArray(offer.fees) && offer.fees.length ? (
            <ul className="mt-4 divide-y divide-[#E4E9E6] text-[13.5px]">
              {offer.fees.map((fee, index) => (
                <li key={fee.feeType || index} className="flex justify-between gap-3 py-2">
                  <span>
                    {fee.feeType ? enumLabel(fee.feeType) : 'Fee'}
                    {fee.description ? ` — ${fee.description}` : ''}
                  </span>
                  <span className="font-medium">{formatMoney(fee.amount, currency)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-[13.5px] text-[#68736C]">No fee lines on this offer.</p>
          )}
          {!acknowledged(offer) && offered ? (
            <PrimaryButton
              className="mt-5"
              disabled={Boolean(busy)}
              onClick={() => run('ack', () => acknowledgeLoanKeyFacts(loanId))}
            >
              {busy === 'ack' ? 'Saving…' : 'Acknowledge key facts'}
            </PrimaryButton>
          ) : null}
        </Card>
      ) : (
        <Card className="mb-4">
          <h2 className="text-[16px] font-semibold">Offer</h2>
          <p className="mt-3 text-[14.5px] text-[#68736C]">
            {loan?.status === 'PENDING'
              ? 'Your offer will appear here once Kredix has approved your application.'
              : loan?.status === 'READY_TO_DISBURSE'
                ? 'You have accepted this offer. Kredix will send the funds and update your loan when the transfer is complete.'
                : 'There is no offer to show for this application yet.'}
          </p>
        </Card>
      )}

      <Card>
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-[16px] font-semibold">Loan agreement</h2>
          <span>{agreementLabel(agreement?.status || offer?.agreementStatus)}</span>
        </div>
        {agreement || offer ? (
          <div className="mt-4">
            <DefinitionList
              items={[
                {
                  label: 'Agreement number',
                  value: agreement?.agreementNumber || offer?.agreementNumber || '—',
                },
                {
                  label: 'Version',
                  value: agreement?.version ?? offer?.agreementVersion ?? '—',
                },
                {
                  label: 'Generated',
                  value: agreement?.generatedAt ? formatDateTime(agreement.generatedAt) : '—',
                },
                {
                  label: 'Accepted',
                  value: formatDate(
                    agreement?.borrowerAcceptedAt || offer?.borrowerAcceptedAt,
                  ),
                },
              ]}
            />
          </div>
        ) : (
          <p className="mt-3 text-[14.5px] text-[#68736C]">No agreement is available yet.</p>
        )}

        {terms ? (
          <AgreementReader
            key={revision}
            terms={terms}
            number={agreement?.agreementNumber || offer?.agreementNumber}
            version={agreementVersion}
            reviewed={Boolean(revision && (opened === revision || reviewedInTab(revision)))}
            onOpen={() => {
              if (!revision) return
              reviewedInTab(revision, true)
              setOpened(revision)
            }}
          />
        ) : offered && <p className="mt-4">Agreement terms unavailable. Contact Kredix for a copy.</p>}

        {offered ? (
          <div className="mt-6 space-y-3">
            {!termsHash || agreementVersion == null ? (
              <Alert tone="warning">
                We could not load the full agreement details. Refresh this page, then try again.
              </Alert>
            ) : null}
            <div className="flex flex-wrap gap-3">
              <PrimaryButton
                disabled={Boolean(busy) || !canAccept}
                onClick={() =>
                  run('accept', () =>
                    acceptLoan(loanId, {
                      agreementVersion: Number(agreementVersion),
                      termsHash: String(termsHash),
                    }),
                  )
                }
              >
                {busy === 'accept' ? 'Accepting…' : 'Accept agreement'}
              </PrimaryButton>
              <SecondaryButton
                disabled={Boolean(busy) || !canDecline}
                onClick={() => run('decline', () => declineLoan(loanId))}
              >
                {busy === 'decline' ? 'Declining…' : 'Decline offer'}
              </SecondaryButton>
            </div>
            <p className="text-[12.5px] text-[#68736C]">
              {gate.reason && <strong className="block">{gate.reason}</strong>}
              Accepting confirms you agree to these terms. It does not send the money yet — Kredix
              completes the transfer afterward.
            </p>
          </div>
        ) : null}
      </Card>
    </div>
  )
}
