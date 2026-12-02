import { useState } from 'react'
import { REPAYMENT_STATUS_LABELS } from '../../../constants/lending'
import { formatDate, formatDateTime, formatMoney } from '../../../utils/money'
import {
  Alert,
  Card,
  Field,
  PrimaryButton,
  SecondaryButton,
  inputClass,
  textareaClass,
} from '../../portal/ui'
import { ActionFeedback } from './ActionFeedback'
import BankSelect from './BankSelect'

function emptyForm() {
  return {
    amount: '',
    method: 'BANK_TRANSFER',
    bankName: '',
    transactionReference: '',
    externalPaidAt: '',
    notes: '',
  }
}

function toPayload(form, { settleEarly = false, amountOverride } = {}) {
  const amount = amountOverride != null ? Number(amountOverride) : Number(form.amount)
  return {
    amount,
    method: form.method || 'BANK_TRANSFER',
    bankName: form.method === 'BANK_TRANSFER' ? form.bankName.trim() : undefined,
    transactionReference: form.transactionReference.trim(),
    externalPaidAt: form.externalPaidAt
      ? new Date(form.externalPaidAt).toISOString()
      : undefined,
    notes: form.notes.trim() || undefined,
    settleEarly: Boolean(settleEarly),
  }
}

/**
 * Staff record money received in a Kredix bank or mobile money account.
 * POST /api/lending/admin/loans/{loanId}/repay
 */
export default function StaffRepaymentPanel({
  loan,
  schedule = [],
  history = [],
  quote,
  canRecord,
  busy,
  onRecordPayment,
  onLoadQuote,
  onSettleEarly,
}) {
  const [form, setForm] = useState(emptyForm)
  const currency = loan?.currency || 'RWF'
  const outstanding = loan?.outstandingBalance ?? loan?.outstandingTotal

  const set = (key) => (event) => {
    const value = event.target.value
    setForm((current) => ({ ...current, [key]: value }))
  }

  const formReady =
    form.amount &&
    form.transactionReference.trim() &&
    form.externalPaidAt &&
    (form.method !== 'BANK_TRANSFER' || form.bankName.trim())

  const settleReady =
    quote?.settlementAmount != null &&
    form.transactionReference.trim() &&
    form.externalPaidAt &&
    (form.method !== 'BANK_TRANSFER' || form.bankName.trim())

  const submit = async (event) => {
    event.preventDefault()
    const value = Number(form.amount)
    if (!Number.isFinite(value) || value <= 0) return
    const ok = await onRecordPayment(toPayload(form, { settleEarly: false }))
    if (ok === false) return
    setForm((current) => ({
      ...emptyForm(),
      method: current.method,
      bankName: current.bankName,
    }))
  }

  return (
    <div className="space-y-4">
      <Card>
        <h2 className="text-[16px] font-semibold">Record repayment</h2>
        <p className="mt-1 text-[13px] text-[#68736C]">
          Confirm money already received in a Kredix bank or mobile money account. Amount cannot exceed outstanding unless you
          settle early with the quote amount.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div>
            <p className="text-[12px] text-[#68736C]">Outstanding</p>
            <p className="text-[18px] font-semibold">{formatMoney(outstanding, currency)}</p>
          </div>
          <div>
            <p className="text-[12px] text-[#68736C]">Next payment</p>
            <p className="font-medium">
              {loan?.nextPaymentDate
                ? `${formatDate(loan.nextPaymentDate)} · ${formatMoney(loan.nextPaymentAmount, currency)}`
                : '—'}
            </p>
          </div>
          <div>
            <p className="text-[12px] text-[#68736C]">Overdue</p>
            <p className="font-medium">{formatMoney(loan?.overdueAmount, currency)}</p>
          </div>
        </div>

        {canRecord ? (
          <form className="mt-5 grid gap-3 md:grid-cols-2" onSubmit={submit}>
            <Field label="Amount received (RWF)" required>
              <input
                className={inputClass}
                type="number"
                min="1"
                step="1"
                value={form.amount}
                onChange={set('amount')}
                required
                disabled={Boolean(busy)}
              />
            </Field>
            <Field label="Received by" required>
              <select className={inputClass} value={form.method} onChange={set('method')} required disabled={Boolean(busy)}>
                <option value="BANK_TRANSFER">Kredix bank account</option>
                <option value="MOBILE_MONEY">Kredix mobile money account</option>
              </select>
            </Field>
            {form.method === 'BANK_TRANSFER' ? (
              <BankSelect
                label="Kredix bank that received the money"
                value={form.bankName}
                onChange={(bankName) => setForm((current) => ({ ...current, bankName }))}
                disabled={Boolean(busy)}
              />
            ) : null}
            <Field label="Transaction reference" required>
              <input
                className={inputClass}
                value={form.transactionReference}
                onChange={set('transactionReference')}
                required
                disabled={Boolean(busy)}
              />
            </Field>
            <Field label="Paid at" required>
              <input
                className={inputClass}
                type="datetime-local"
                value={form.externalPaidAt}
                onChange={set('externalPaidAt')}
                required
                disabled={Boolean(busy)}
              />
            </Field>
            <div className="md:col-span-2">
              <Field label="Notes">
                <textarea
                  className={textareaClass}
                  rows={2}
                  value={form.notes}
                  onChange={set('notes')}
                  disabled={Boolean(busy)}
                />
              </Field>
            </div>
            <div className="md:col-span-2">
              <PrimaryButton type="submit" disabled={Boolean(busy) || !formReady}>
                {busy === 'repay' ? 'Confirming…' : 'Confirm repayment'}
              </PrimaryButton>
              <ActionFeedback action="repay" />
            </div>
          </form>
        ) : (
          <div className="mt-4">
            <Alert tone="warning">
              Your account cannot record repayments. Ask a trust admin to grant this action, then
              sign in again.
            </Alert>
          </div>
        )}
      </Card>

      {canRecord && onLoadQuote ? (
        <Card>
          <h2 className="text-[16px] font-semibold">Early settlement</h2>
          <p className="mt-1 text-[13px] text-[#68736C]">
            Load the settlement quote, fill in the payment details above, then
            confirm. Amount must match the quote when settleEarly is true.
          </p>
          <SecondaryButton className="mt-4" onClick={onLoadQuote} disabled={Boolean(busy)}>
            {busy === 'quote' ? 'Loading quote…' : 'Get settlement quote'}
          </SecondaryButton>
          {quote ? (
            <div className="mt-4 rounded-[12px] bg-[#FAFBFA] p-4">
              <p className="text-[14.5px]">
                Settlement amount:{' '}
                <strong>{formatMoney(quote.settlementAmount, currency)}</strong>
              </p>
              {quote.convention ? (
                <p className="mt-2 text-[13px] text-[#68736C]">{quote.convention}</p>
              ) : null}
              <PrimaryButton
                className="mt-4"
                disabled={Boolean(busy) || !settleReady}
                onClick={() =>
                  onSettleEarly(
                    toPayload(form, {
                      settleEarly: true,
                      amountOverride: quote.settlementAmount,
                    }),
                  )
                }
              >
                {busy === 'settle' ? 'Settling…' : 'Confirm early settlement'}
              </PrimaryButton>
              <ActionFeedback action="settle" />
              {!settleReady ? (
                <p className="mt-2 text-[12.5px] text-[#7A5B00]">
                  Complete the payment details above before settling.
                </p>
              ) : null}
            </div>
          ) : null}
        </Card>
      ) : null}

      <Card className="overflow-x-auto">
        <h2 className="text-[16px] font-semibold">Schedule</h2>
        <table className="mt-4 w-full min-w-[840px] text-left text-[13.5px]">
          <thead className="text-[#68736C]">
            <tr>
              <th className="pb-2 font-medium">#</th>
              <th className="pb-2 font-medium">Due</th>
              <th className="pb-2 font-medium">Principal</th>
              <th className="pb-2 font-medium">Interest</th>
              <th className="pb-2 font-medium">Total</th>
              <th className="pb-2 font-medium">Paid</th>
              <th className="pb-2 font-medium">Remaining</th>
              <th className="pb-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {schedule.map((row) => (
              <tr key={row.id || row.sequence} className="border-t border-[#E4E9E6]">
                <td className="py-3">{row.sequence}</td>
                <td>{formatDate(row.dueDate)}</td>
                <td>{formatMoney(row.principalDue, currency)}</td>
                <td>{formatMoney(row.interestDue, currency)}</td>
                <td>{formatMoney(row.amountDue, currency)}</td>
                <td>{formatMoney(row.amountPaid, currency)}</td>
                <td>{formatMoney(row.remainingAmount, currency)}</td>
                <td>{REPAYMENT_STATUS_LABELS[row.status] || row.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {schedule.length === 0 ? (
          <p className="mt-3 text-[14.5px] text-[#68736C]">No schedule yet.</p>
        ) : null}
      </Card>

      <Card>
        <h2 className="text-[16px] font-semibold">Payment history</h2>
        {history.length === 0 ? (
          <p className="mt-3 text-[14.5px] text-[#68736C]">No payments recorded yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-[#E4E9E6]">
            {history.map((item) => (
              <li
                key={item.id || `${item.paidAt}-${item.amount}`}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-[14px]"
              >
                <span>{formatDateTime(item.paidAt)}</span>
                <span className="font-medium">{formatMoney(item.amount, currency)}</span>
                <span className="text-[#68736C]">
                  {item.transactionReference || item.paymentReference || '—'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
