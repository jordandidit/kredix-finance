# Decline reasons and alternative offers — frontend guide

Backend changes of 2026-12-01 (KREDIX-TERM-SUGGEST-01, KREDIX-DECLINE-REASON-01). Everything the frontend needs for them is in this document. All changes are **additive**: nothing that works today breaks.

## What changed, in one paragraph

Before declining a loan, staff can now see whether a **smaller amount or a longer term** would pass the credit scoring (RATIOS), and offer that instead. When staff do decline, they pick a **reason category**, and the borrower is told that reason in plain words (in the app and by email/SMS). The staff notes no longer reach the borrower once a category is sent.

## Frontend work checklist

Staff portal:

- [ ] On the loan decision screen, call `GET .../ratios/term-suggestions` and show the options next to the decline button (section 1).
- [ ] "Offer this option" opens the existing approve form pre-filled with the option's amount and tenure (section 1.4).
- [ ] Add a **reason picker** (required) and a **message to the borrower** box to the decline form, and send them with `POST .../reject` (section 2).

Borrower app:

- [ ] On a declined loan, show `declineReason` as it comes (section 3). No other change.

No work needed for: the borrower's approval email now saying when the offer differs from what they asked for, money amounts in emails/SMS now written with commas (`5,989,000 RWF`), and notifications no longer being lost when Kafka is down. These are backend-only.

All paths below go through the API gateway with `Authorization: Bearer <jwt>`. Admin paths are under `/api/lending/admin/loans/{loanId}`.

---

## 1. Alternative offers (staff)

### 1.1 Endpoint

`GET /api/lending/admin/loans/{loanId}/ratios/term-suggestions`

- Permission: `APPRAISE_LOAN_SECURITY` (same as the other RATIOS screens). Hide the panel for users without it.
- Read-only: stores nothing, changes nothing. Safe to call every time the decision screen opens.
- Works only while the loan is undecided (`PENDING` or `AWAITING_BORROWER_INFORMATION`) and after the officer has **saved** RATIOS inputs (`PUT .../ratios/inputs`).

### 1.2 Response

```ts
type SuggestionOutcome = 'ALREADY_RECOMMENDED' | 'OPTIONS_AVAILABLE' | 'NO_TERMS_FIT' | 'INPUTS_INCOMPLETE';
type OptionType = 'REQUESTED' | 'SMALLER_AMOUNT' | 'LONGER_TERM' | 'LONGER_TERM_SMALLER_AMOUNT';

interface RatiosTermSuggestionsResponse {
  loanId: string;
  outcome: SuggestionOutcome;
  monthlyRatePercent: number;      // rate used for the figures (5); NOT the rate staff will offer
  maxTenureMonths: number | null;  // longest term a suggestion may use for this product; null = no longer-term option
  requested: TermOption;           // what the borrower asked for, scored, for comparison
  options: TermOption[];           // cheapest for the borrower first; empty unless OPTIONS_AVAILABLE
  blockers: string[];              // why nothing fits, or what is missing
  notes: string[];                 // show under the panel
}

interface TermOption {
  type: OptionType;
  amount: number;                  // RWF
  tenureMonths: number;
  installment: number;             // monthly, RWF
  totalRepayable: number;          // RWF
  totalRepayableDifference: number | null; // vs the request: negative = cheaper, positive = costs more; null on REQUESTED
  recommendation: 'DENY' | 'INCOMPLETE' | 'NOT_RECOMMENDED' | 'REVIEW' | 'RECOMMEND';
  totalScore: number | null;       // fraction: 0.92 = 92%
  grade: string | null;            // A–E
  summary: string;                 // one plain sentence staff can read to the borrower
}
```

Example (a 10,000,000 RWF request over 6 months that the scoring denies):

```json
{
  "loanId": "3f1c…",
  "outcome": "OPTIONS_AVAILABLE",
  "monthlyRatePercent": 5,
  "maxTenureMonths": 24,
  "requested": {
    "type": "REQUESTED", "amount": 10000000, "tenureMonths": 6,
    "installment": 1970175, "totalRepayable": 11821050, "totalRepayableDifference": null,
    "recommendation": "DENY", "totalScore": null, "grade": null,
    "summary": "Requested 10,000,000 RWF over 6 months: 1,970,175 RWF a month, 11,821,050 RWF in total. RATIOS: DENY."
  },
  "options": [
    {
      "type": "SMALLER_AMOUNT", "amount": 5989000, "tenureMonths": 6,
      "installment": 1179938, "totalRepayable": 7079628, "totalRepayableDifference": -4741422,
      "recommendation": "RECOMMEND", "totalScore": 1.0, "grade": "A",
      "summary": "5,989,000 RWF over the same 6 months: 1,179,938 RWF a month, 7,079,628 RWF in total (4,741,422 RWF less than the request)."
    },
    {
      "type": "LONGER_TERM", "amount": 10000000, "tenureMonths": 12,
      "installment": 1128254, "totalRepayable": 13539048, "totalRepayableDifference": 1717998,
      "recommendation": "RECOMMEND", "totalScore": 0.92, "grade": "A",
      "summary": "The requested 10,000,000 RWF over 12 months instead of 6: 1,128,254 RWF a month, 13,539,048 RWF in total (1,717,998 RWF more than the request)."
    }
  ],
  "blockers": [],
  "notes": ["Figures use the RATIOS pilot rate of 5% per month, not the rate you will offer. An option becomes an offer only through the normal approval."]
}
```

(Illustrative figures.)

### 1.3 How to show it

| `outcome` | Show |
|---|---|
| `ALREADY_RECOMMENDED` | "The requested terms already pass." No options. |
| `OPTIONS_AVAILABLE` | The `requested` row, then each option card in the order received. |
| `NO_TERMS_FIT` | "No amount or term would pass" and the `blockers` list (e.g. a credit-bureau default: changing the terms cannot help). |
| `INPUTS_INCOMPLETE` | The `blockers` list (what the officer still has to enter in RATIOS). |

Option cards, in the order the API returns them (do not re-sort):

| `type` | Label | Meaning |
|---|---|---|
| `SMALLER_AMOUNT` | Smaller amount | Same term, the largest amount that passes. |
| `LONGER_TERM` | Longer term | Same amount, the shortest longer term that passes. |
| `LONGER_TERM_SMALLER_AMOUNT` | Longer term, smaller amount | Only when the requested amount fits no term: the largest amount at `maxTenureMonths`. |

On each card show `summary`, `installment`, `totalRepayable` and `totalRepayableDifference`. Always show the difference on a longer term, as "costs X RWF more in total": a longer loan is cheaper per month but more expensive overall, and staff must be able to explain that.

Also show `notes`. Read `maxTenureMonths` from the response; do not hard-code the caps (currently 24 months for asset finance, finance lease and mortgage, 12 for money lending, 6 for pawnshop, none for factoring; awaiting stakeholder confirmation).

Format money with comma separators (`5,989,000 RWF`) and scores as percentages (`0.92` → `92%`).

### 1.4 "Offer this option"

There is no separate offer endpoint. Open the existing approve form (`POST /api/lending/admin/loans/{id}/approve`) pre-filled with:

- `approvedAmount` = option `amount`
- `tenureMonths` = option `tenureMonths`
- `repaymentFrequency` = `MONTHLY`

Staff still enter `interestRate` and everything else the approve form already needs; all approval checks (committee evidence, approval authority, readiness) apply as today. The suggestion's figures use 5% monthly; if staff offer another rate or frequency, the real installment differs.

The borrower then receives the normal offer, and the approval email/SMS tells them the offer differs from what they asked for. Nothing to build for that.

### 1.5 Errors

Error body: `{ "success": false, "message": "…", "code": "…", "status": 409 }`.

| Status | `code` | Meaning / UI |
|---|---|---|
| 409 | `RATIOS_INPUTS_MISSING` | RATIOS inputs not saved yet. Show "Complete the RATIOS appraisal to see alternatives". |
| 409 | `RATIOS_LOAN_NOT_APPRAISABLE` | Loan already decided. Hide the panel. |
| 409 | `RATIOS_DISABLED` | RATIOS pilot switched off. Hide the panel. |
| 409 | `RATIOS_PRODUCT_NOT_IN_PILOT` | Product not covered. Hide the panel. |
| 409 | `RATIOS_RULES_NOT_APPROVED` | Rules not approved. Hide the panel. |
| 403 | — | No `APPRAISE_LOAN_SECURITY`. Hide the panel. |
| 404 | — | Loan not found. |

---

## 2. Decline with a reason (staff)

### 2.1 Endpoint

`POST /api/lending/admin/loans/{id}/reject` — unchanged path and permission (`REJECT_LOAN`). Two new optional body fields:

```ts
interface RejectLoanRequest {
  notes: string;                 // required (as today): staff notes, staff-only once reasonCategory is sent
  reasonCategory?: DeclineReasonCategory; // NEW: always send it from the new form
  borrowerMessage?: string;      // NEW: ≤ 1000 chars, shown to the borrower after the category wording; required for OTHER
  rejectionReason?: string;      // legacy, ignore
}

type DeclineReasonCategory =
  'REPAYMENT_CAPACITY' | 'CREDIT_HISTORY' | 'INCOME' | 'SECURITY' | 'INCOMPLETE_INFORMATION' | 'OTHER';
```

Example:

```json
{
  "notes": "Installment 81% of net income per RATIOS; committee minute CM-2026-114.",
  "reasonCategory": "REPAYMENT_CAPACITY",
  "borrowerMessage": "We would be happy to look at an application for a smaller amount."
}
```

The response is the usual `LoanResponse` (`status: CANCELLED`, `finalDecision: DECLINED`).

### 2.2 The form

| Field | Control | Rule |
|---|---|---|
| Reason (`reasonCategory`) | Select, required | Labels below. Show the borrower wording as a preview when selected. |
| Message to the borrower (`borrowerMessage`) | Textarea, max 1000 | Optional, **required for "Other"**. Label it clearly: the borrower reads it. |
| Internal notes (`notes`) | Textarea, required | Label "Internal notes (not shown to the borrower)". |

Reason labels and the exact wording the borrower sees:

| `reasonCategory` | Staff label | Borrower sees |
|---|---|---|
| `REPAYMENT_CAPACITY` | Repayment capacity | Based on the income and expenses you shared, the repayment on the amount and period you asked for would take up too much of your monthly income. You are welcome to contact us to discuss a smaller amount or a different repayment period. |
| `CREDIT_HISTORY` | Credit history | Your credit bureau report shows a current default, a written-off loan, or a payment more than 90 days late. We can look at a new application once this is resolved. |
| `INCOME` | Income could not be confirmed | We could not confirm a regular source of income to repay this loan. You are welcome to contact us if you can share proof of regular income. |
| `SECURITY` | Collateral / guarantees insufficient | The collateral or guarantees offered do not cover the amount requested. You are welcome to contact us to discuss a smaller amount or additional security. |
| `INCOMPLETE_INFORMATION` | Incomplete information | We did not receive all the information needed to complete our assessment. You are welcome to apply again with the missing information. |
| `OTHER` | Other | The **message to the borrower** only. |

If a message is entered, the borrower sees the category wording followed by the message.

Suggested touch: if the term-suggestions panel shows options, put a short prompt above the decline button, e.g. "A smaller amount or longer term would pass — consider offering it."

### 2.3 Errors (in addition to the existing ones)

| Status | `code` | `message` contains | Cause |
|---|---|---|---|
| 400 | `INVALID_ARGUMENT` | `OTHER` | `reasonCategory: OTHER` without `borrowerMessage`. |
| 400 | `INVALID_ARGUMENT` | `reasonCategory` | `borrowerMessage` sent without `reasonCategory`. |
| 400 | validation error | `borrowerMessage` | More than 1000 characters. |

Validate these in the form too. Existing errors (committee evidence missing, loan not pending: `409`) are unchanged.

---

## 3. Declined loan (borrower app)

`LoanResponse` (borrower loan list and detail):

```ts
declineReason: string | null;          // CHANGED meaning: the plain-language reason staff chose, ready to show as is
declineReasonCategory: DeclineReasonCategory | null; // NEW: null on loans declined before this change
```

- On `status: CANCELLED` with `finalDecision: DECLINED`, show `declineReason` under a "Why was my application declined?" heading. Do not build the text from `declineReasonCategory`; the server already composes it.
- `declineReasonCategory` is for styling or analytics only (e.g. show a "Contact us" button for `REPAYMENT_CAPACITY` and `SECURITY`).
- Loans declined before this change have `declineReasonCategory: null`, and `declineReason` is the old staff note, as before.

The borrower also gets the same reason by email, SMS and in-app notification. Nothing to build for that.

---

## 4. Testing on staging

1. Pick a pending loan with saved RATIOS inputs and a requested amount that RATIOS denies or does not recommend. Open the decision screen: the panel shows options with installments, totals and differences.
2. "Offer this option" → approve form pre-filled → approve. The borrower's approval email says the offer differs from the request.
3. On another pending loan with a decline referral and committee evidence, decline with `REPAYMENT_CAPACITY` and a message. The response has `declineReasonCategory: "REPAYMENT_CAPACITY"`, and `declineReason` is the wording plus the message.
4. As the borrower, open that loan: the reason shows. The email arrives with the same reason.
5. Decline with `OTHER` and no message: `400 INVALID_ARGUMENT`.
