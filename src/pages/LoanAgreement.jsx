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
  getMyLoan,
} from '../services/lendingService'
import { formatDate, formatDateTime, formatMoney } from '../utils/money'
import LoanSubnav from '../components/portal/LoanSubnav'
import {
  AgreementStatusBadge,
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
  const { user } = useAuth()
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
      const offerResult = await getLoanOffer(loanId)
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
  const canAccept =
    offered &&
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
        description="Review the key facts and agreement. Accepting confirms these terms — Kredix sends the money afterward."
        actions={loan ? <StatusBadge value={loan.status} /> : null}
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
            Terms changed after you opened them. Review the current offer below, then accept again
            only when you confirm these are the terms you agree to.
          </Alert>
        </div>
      ) : null}

      {offer ? (
        <Card className="mb-4">
          <h2 className="text-[16px] font-semibold">Final offer terms</h2>
          {offer.displayNote ? (
            <p className="mt-1 text-[13px] text-[#68736C]">{offer.displayNote}</p>
          ) : (
            <p className="mt-1 text-[13px] text-[#68736C]">
              These are the approved terms for your offer.
            </p>
          )}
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
                    offer.interestCalculationMethod ||
                    '—',
                },
                { label: 'Tenure', value: offer.tenureMonths != null ? `${offer.tenureMonths} months` : '—' },
                {
                  label: 'Frequency',
                  value:
                    REPAYMENT_FREQUENCY_LABELS[offer.repaymentFrequency] ||
                    offer.repaymentFrequency ||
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
                    offer.totalKnownFees == null
                      ? 'None / not charged'
                      : formatMoney(offer.totalKnownFees, currency),
                },
                {
                  label: 'Total amount to repay',
                  value: formatMoney(offer.totalAmountToRepay ?? offer.scheduledTotalPayable, currency),
                },
                {
                  label: 'Key facts',
                  value: offer.kfsAcknowledgedAt
                    ? `Acknowledged ${formatDateTime(offer.kfsAcknowledgedAt)}`
                    : offer.kfsPresentedAt
                      ? 'Ready to acknowledge'
                      : 'Pending',
                },
                { label: 'Agreement number', value: offer.agreementNumber || '—' },
                {
                  label: 'Agreement',
                  value: offer.agreementStatus || (offer.agreementVersion != null ? `Version ${offer.agreementVersion}` : '—'),
                },
              ]}
            />
          </div>
          {Array.isArray(offer.fees) && offer.fees.length ? (
            <ul className="mt-4 divide-y divide-[#E4E9E6] text-[13.5px]">
              {offer.fees.map((fee, index) => (
                <li key={fee.feeType || index} className="flex justify-between gap-3 py-2">
                  <span>
                    {fee.feeType || 'Fee'}
                    {fee.description ? ` — ${fee.description}` : ''}
                  </span>
                  <span className="font-medium">{formatMoney(fee.amount, currency)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-[13.5px] text-[#68736C]">No fee lines on this offer.</p>
          )}
          {offer.kfsStatus !== 'ACKNOWLEDGED' && offered ? (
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
          <AgreementStatusBadge value={agreement?.status || offer?.agreementStatus} />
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
              Accepting confirms you agree to these terms. It does not send the money yet — Kredix
              completes the transfer afterward.
            </p>
          </div>
        ) : null}
      </Card>
    </div>
  )
}
