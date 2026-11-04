# Kredix Frontend API Handoff — Disbursement (KREDIX-14)

> Primary handoff lives in [`KREDIX_FRONTEND_INTEGRATION_GUIDE.md`](./KREDIX_FRONTEND_INTEGRATION_GUIDE.md).  
> This note summarizes the V1 manual bank disbursement UI contract.

## Button / form labeling

| Do | Don't |
|----|-------|
| **Confirm Bank Disbursement** | Send Money |
| **Record Disbursement** | Disburse Funds (implies Kredix pays) |

## Staff warning (required copy)

> Confirm that the bank transfer has already been completed before recording the loan as disbursed.

## Request

`POST /api/lending/admin/loans/{loanId}/disburse`

```json
{
  "method": "BANK_TRANSFER",
  "bankName": "Bank of Kigali",
  "transactionReference": "FT123456789",
  "externalPaidAt": "2026-09-18T14:30:00Z",
  "destinationAccountMasked": "****1234",
  "notes": "optional"
}
```

Never send amount, interest, schedule, or staff IDs in the body.

## Response

`LoanResponse.disbursement` includes safe evidence fields (method, amount, bankName, transactionReference, externalPaidAt, recordedAt, recordedBy for admin).
