# KREDIX-RATIOS-01 — RATIOS 5 Cs appraisal (staff pilot)

Frontend contract for the RATIOS loan-analysis pilot. Backend: `lending-service`, branch `feat/kredix-ratios-01-engine`. Design and decisions: `docs/implementation/KREDIX-RATIOS-01-PLAN.md`.

**Additive.** No existing endpoint, response field, or loan status changes.

## What it is

RATIOS is the Kredix 5 Cs scoring workbook built into the backend. A loan officer enters appraisal facts, and the backend returns:

- a score for each C (Character, Capital, Capacity, Conditions, Collateral)
- a total score and a risk grade (A-E)
- deny reasons and risk factors
- a recommendation: `DENY`, `INCOMPLETE`, `NOT_RECOMMENDED`, `REVIEW` or `RECOMMEND`

**Rules the UI must follow:**

1. **Advisory only.** The result never approves, declines, or changes the loan. Do not present it as a decision. Always show the last explanation line: "Advisory only: authorised Kredix staff make the final decision."
2. **Staff-only.** Never show RATIOS data in the borrower app, borrower notifications, or anywhere a borrower can see it. The inputs contain **spouse and guarantor finances** (third-party personal data).
3. **Pilot, off by default.** The server setting `LENDING_RATIOS_ENABLED` is `false` unless ops switch it on.
4. **Do not calculate anything on the client.** Scores, ratios, flags, the installment, and the collateral value all come from the server.

## Who can use it

Every RATIOS endpoint requires the permission **`APPRAISE_LOAN_SECURITY`**, reads included. In the seeded roles, `LOAN_OFFICER` has it and `ACCOUNTANT` does not. `VIEW_LOAN_FINANCIALS` alone is **not** enough.

Show the RATIOS tab or panel only when the current user has `APPRAISE_LOAN_SECURITY`. Treat a `403` as "not available to you".

## When it is available

| Condition | Read (GET view / results) | Prefill, save, evaluate |
|---|---|---|
| Pilot switched off | Allowed (shows stored data; `pilotEnabled: false`) | `409 RATIOS_DISABLED` |
| Loan status `PENDING` or `AWAITING_BORROWER_INFORMATION` | Allowed | Allowed |
| Any other loan status | Allowed | `409 RATIOS_LOAN_NOT_APPRAISABLE` |
| Product not in the pilot (`ASSET_FINANCING_LEASING`, `MORTGAGE_FINANCE`, `MONEY_LENDING`) | Allowed | `409 RATIOS_PRODUCT_NOT_IN_PILOT` |

Use `pilotEnabled` from `GET .../ratios` to decide whether to show the edit form and the **Save & analyse** / **Re-run analysis** actions. After a decision, show the stored history read-only.

## Officer flow

```text
Open loan (staff)
  → GET  .../ratios                 inputs (may include application suggestions) + latest result
  → GET  .../ratios/prefill         only if inputs is null: suggestions from the application
  → officer completes the form
  → PUT  .../ratios/inputs          save + auto-score (D10); response includes latestResult
  → show result + explanations
  → POST .../ratios/evaluate        re-score only when loan/collateral data changed without re-saving inputs
  → GET  .../ratios/results         history, newest first
```

Every successful save stores a new advisory result. `POST /evaluate` remains for re-scoring after loan data changes (for example accepted collateral). Earlier results are never rewritten.

## Endpoints

Base: API Gateway, `Authorization: Bearer <jwt>`. All paths are under `/api/lending/admin/loans/{loanId}`.

| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `/ratios` | — | `RatiosAppraisalResponse` |
| GET | `/ratios/prefill` | — | `RatiosPrefillResponse` (stores nothing) |
| GET | `/ratios/results` | — | `RatiosResultResponse[]`, newest first |
| PUT | `/ratios/inputs` | `SaveRatiosInputsRequest` | `RatiosAppraisalResponse` |
| POST | `/ratios/evaluate` | — | `RatiosResultResponse` |

All require `APPRAISE_LOAN_SECURITY`.

## Request: `PUT /ratios/inputs`

```json
{
  "version": null,
  "inputs": {
    "ratiosProduct": "Asset Finance",
    "loanType": "BUSINESS",
    "residenceMonths": 24,
    "employment": "EMPLOYED",
    "currentJobMonths": 4,
    "borrowedBefore": true,
    "worstDaysPastDue24Months": 0,
    "bureauStatus": "CLEAR",
    "references": "GOOD",
    "statementActivity": "REGULAR",
    "assets": { "cashAndDeposits": 200000, "land": 5000000, "housing": null, "vehicles": null, "sharesAndOther": null },
    "liabilities": { "personalLoans": 2000000, "overdrafts": null, "otherDebts": null },
    "business": null,
    "income": {
      "salary": 700000, "commissions": null, "professionalFees": null, "investmentInterest": null,
      "rent": null, "other": 50000, "spouseIncome": 300000, "spouseIncomeVerifiedWithConsent": true
    },
    "expenses": {
      "food": 150000, "education": 50000, "basicServices": 25000, "transport": 10000,
      "housingRent": 30000, "vehicle": null, "other": 10000,
      "saccoMfiRepayments": null, "bankRepayments": null, "otherRepayments": 100000
    },
    "householdMembers": 4,
    "householdComposition": [
      { "ageBand": "AGE_30_59", "sex": "FEMALE" },
      { "ageBand": "AGE_30_59", "sex": "MALE" },
      { "ageBand": "AGE_5_9", "sex": "MALE" },
      { "ageBand": "AGE_2_4", "sex": "FEMALE" }
    ],
    "incomeStability": "HIGH",
    "sales": "MEDIUM",
    "cashFlow": "AVERAGE",
    "market": "NORMAL",
    "securityRequired": "BOTH",
    "guarantors": [
      {
        "hasOtherLoansOrGuarantees": false,
        "finances": {
          "salary": 250000, "businessProfit": null, "otherIncome": null,
          "spouseSalary": null, "spouseBusinessProfit": null, "spouseOtherIncome": null,
          "food": 60000, "education": null, "basicServices": null, "transport": null,
          "housingRent": null, "vehicle": null, "otherExpenses": null,
          "saccoMfiRepayments": null, "bankRepayments": null, "otherRepayments": null,
          "installmentsGuaranteedForOthers": null
        }
      }
    ],
    "collateralEaseOfSale": "MODERATE"
  }
}
```

**`version`:** send `null` on the first save, then the `version` from the last response. A stale version returns `409 RATIOS_INPUTS_CHANGED`. Reload with `GET .../ratios` and let the officer re-apply their edits.

**Every field is optional for saving.** Missing answers make the affected C `INCOMPLETE` at evaluation, and the result lists what is missing. `ratiosProduct` is the exception: it is required and must match the application's product:

| Application product | Allowed `ratiosProduct` |
|---|---|
| `ASSET_FINANCING_LEASING` | `Asset Finance` or `Finance Lease` |
| `MORTGAGE_FINANCE` | `Mortgage finance` |
| `MONEY_LENDING` | `Money Lending` |

**Household (KREDIX-RATIOS-3):** send `householdComposition` as an array of `{ ageBand, sex }` for every member including the applicant, and set `householdMembers` to that count. Age bands (API enum): `UNDER_1`, `AGE_1`, `AGE_2_4`, `AGE_5_9`, `AGE_10_14`, `AGE_15_17`, `AGE_18_29`, `AGE_30_59`, `AGE_60_PLUS`. Sex: `MALE` / `FEMALE`. Without a household, Capacity is `INCOMPLETE`.

**Do not send** `loanAmount`, `installment`, `totalRepayable` or `collateralForcedSaleValue`. The server computes them, and they are ignored if sent:

- the loan amount and tenure come from the application
- the installment is at the pilot rate, 5% per month, **not** the loan's offered rate
- the collateral value is the sum of forced-sale values on **accepted** collateral assessments

### Field rules

- **Money** is RWF per month, unless it is a balance (assets, liabilities, business loans). Send JSON numbers.
- **Rates are fractions:** `business.grossMarginRate` `0.5` = 50%. Maximum `1`.
- **No negative numbers.** At most 15 integer digits and 6 decimal places.
- **At most 2 guarantors.**
- **Spouse income** counts only when `spouseIncomeVerifiedWithConsent` is `true`.
- **`residenceMonths`:** prefill gives the application's years × 12, so anyone under one year shows `0`. The officer can correct it.
- **`business`** (business annex) feeds business profit, business assets and business loans. Leave it `null` for salaried applicants.

### Enums and labels

Show the label; send the value. The workbook letter is shown for officers who know the Excel.

| Field | Values (label, workbook letter) |
|---|---|
| `loanType` | `CONSUMER` (Consumer, C), `BUSINESS` (Business, B) |
| `employment` | `EMPLOYED` (E), `SELF_EMPLOYED` (S), `DOES_NOT_WORK` (N, **deny**) |
| `bureauStatus` | `CLEAR` (C), `IN_ARREARS` (A, 1-89 days now), `DEFAULT` (D, default / write-off / 90+ days, **deny**) |
| `references` | `GOOD` (G), `AVERAGE` (A), `POOR` (P) |
| `statementActivity` | `REGULAR` (Y), `PARTIAL` (P), `NONE` (N, none or not provided) |
| `incomeStability`, `sales` | `HIGH` (H), `MEDIUM` (M), `LOW` (L) |
| `cashFlow` | `EXCELLENT` (E), `AVERAGE` (A), `POOR` (P) |
| `market` | `GROWING` (G), `NORMAL` (N), `SATURATED` (S) |
| `securityRequired` | `NONE`, `GUARANTOR`, `COLLATERAL`, `BOTH` |
| `collateralEaseOfSale` | `EASY` (E), `MODERATE` (M), `DIFFICULT` (D) |

`sales`, `cashFlow` and `market` are needed only when the business section applies: a business loan, or business profit over 30% of income. The result says whether it applied: `figures.businessSectionApplies`.

`borrowedBefore: false` marks a first-time borrower. Then `worstDaysPastDue24Months` is not needed. Enter `0` if the applicant has borrowed and was never late.

## Response: `GET /ratios` and `PUT /ratios/inputs`

```json
{
  "loanId": "3f6c2a1e-8b7d-4c1a-9e2f-1a2b3c4d5e6f",
  "pilotEnabled": true,
  "inputs": { "...": "same shape as the request inputs; null before the first save" },
  "version": 0,
  "enteredBy": "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d",
  "enteredAt": "2026-10-23T18:09:14.871678+02:00",
  "latestResult": null
}
```

`latestResult` is a `RatiosResultResponse` (below) once evaluated.

## Response: `GET /ratios/prefill`

```json
{
  "inputs": {
    "ratiosProduct": null,
    "loanType": null,
    "residenceMonths": 24,
    "employment": "EMPLOYED",
    "currentJobMonths": 18,
    "liabilities": { "personalLoans": 2000000, "overdrafts": null, "otherDebts": null },
    "income": { "salary": 700000, "other": 50000, "...": "other fields null" },
    "expenses": {
      "food": 150000, "education": 50000, "basicServices": 25000, "transport": 10000,
      "housingRent": 30000, "other": 10000, "otherRepayments": 100000, "...": "other fields null"
    },
    "securityRequired": "BOTH",
    "...": "every other input null"
  },
  "loanAmount": 1000000,
  "monthlyRatePercent": 5,
  "installment": 197017,
  "totalRepayable": 1182105,
  "collateralForcedSaleValue": 1500000,
  "notes": [
    "Choose the RATIOS product: Asset Finance or Finance Lease.",
    "Months at address are the application's whole years x 12 (decision D6); anyone under one year shows 0 months.",
    "Prefilled values are suggestions from the application. Check them before saving.",
    "Installment and total repayable are the monthly estimate of the requested amount and tenure at the RATIOS pilot rate of 5% per month, not the loan's offered rate. They are recomputed at evaluation and cannot be edited.",
    "Collateral forced-sale value is the sum over 1 accepted collateral assessment(s) (decision D7)."
  ]
}
```

(The `"..."` keys mark trimmed fields. The real response lists every field.)

- Use prefill to fill the empty form. **Show the `notes`** to the officer.
- Show `loanAmount`, `monthlyRatePercent`, `installment`, `totalRepayable` and `collateralForcedSaleValue` as read-only information.
- Nothing is saved until `PUT /ratios/inputs`.

## Response: `POST /ratios/evaluate` (and each `GET /ratios/results` item)

Real response, trimmed: only C1 shows its `items`.

```json
{
  "id": "0c1d2e3f-4a5b-4c6d-8e7f-901a2b3c4d5e",
  "loanId": "3f6c2a1e-8b7d-4c1a-9e2f-1a2b3c4d5e6f",
  "parameterVersion": "KREDIX-RATIOS-1",
  "parameterStatus": "PILOT",
  "parameterSha256": "70cf39ece99c14e9b1fbb19e051f01cbbd2a8d1c4b4dbc0094746399751ed9b4",
  "evaluatedBy": "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d",
  "evaluatedAt": "2026-10-23T18:09:15.120249+02:00",
  "result": {
    "parameterVersion": "KREDIX-RATIOS-1",
    "parameterStatus": "PILOT",
    "character": {
      "name": "C1 Character", "status": "SCORED", "score": 0.86, "weight": 0.25, "minimum": 0.60, "meetsMinimum": true,
      "items": [
        { "input": "Months at current address", "value": "24", "points": 10, "deny": false },
        { "input": "Employment status", "value": "EMPLOYED", "points": 10, "deny": false },
        { "input": "Months at current job or business", "value": "4", "points": 3, "deny": false },
        { "input": "Worst days past due in the last 24 months", "value": "0", "points": 10, "deny": false },
        { "input": "Current CRB status", "value": "CLEAR", "points": 10, "deny": false },
        { "input": "References", "value": "GOOD", "points": 10, "deny": false },
        { "input": "Statement activity (6 months)", "value": "REGULAR", "points": 10, "deny": false }
      ],
      "missingInputs": []
    },
    "capital":    { "name": "C2 Capital", "status": "SCORED", "score": 0.5, "weight": 0.15, "minimum": 0.50, "meetsMinimum": true, "items": [], "missingInputs": [] },
    "capacity":   { "name": "C3 Capacity to pay", "status": "SCORED", "score": 1.0, "weight": 0.50, "minimum": 0.50, "meetsMinimum": true, "items": [], "missingInputs": [] },
    "conditions": { "name": "C4 Conditions", "status": "SCORED", "score": 0.85, "weight": 0.10, "minimum": 0.65, "meetsMinimum": true, "items": [], "missingInputs": [] },
    "collateral": { "name": "C5 Collateral", "status": "SCORED", "score": 0.584, "weight": null, "minimum": 0.65, "meetsMinimum": false, "items": [], "missingInputs": [] },
    "collateralEvaluation": "Not acceptable",
    "totalScore": 0.875,
    "grade": "B",
    "gradeLabel": "Moderate risk",
    "recommendation": "REVIEW",
    "denyReasons": [],
    "riskFactors": ["SHORT_TIME_IN_JOB", "HIGH_INDEBTEDNESS_WITH_LOAN", "GUARANTOR_DOES_NOT_QUALIFY", "COLLATERAL_BELOW_MINIMUM"],
    "figures": {
      "totalAssets": 5200000, "totalLiabilities": 2000000, "equity": 3200000,
      "currentIndebtedness": 0.3846, "indebtednessWithLoan": 0.4839,
      "totalEligibleIncome": 1050000, "totalExpenses": 402500.0, "netIncome": 647500.0,
      "installmentToNetIncome": 0.3043, "expensesToIncomeBeforeLoan": 0.3833, "expensesToIncomeWithLoan": 0.5710,
      "businessSectionApplies": true, "guarantorCoverage": [0.9339], "collateralValueCoverage": 1.2689,
      "productInScope": true, "exposure": "LIMIT_NOT_SET",
      "...": "also businessProfit, livingCosts, unexpectedExpenseMargin, basicExpensesPerPerson, monthsToRepayCurrentDebts"
    },
    "explanation": [
      "REVIEW: 4 risk factors need to be considered (listed below).",
      "C1 Character: 86% (minimum 60%) - meets the minimum.",
      "C2 Capital: 50% (minimum 50%) - meets the minimum.",
      "C3 Capacity to pay: 100% (minimum 50%) - meets the minimum.",
      "C4 Conditions: 85% (minimum 65%) - meets the minimum.",
      "C5 Collateral: 58.4% (minimum 65%) - below the minimum.",
      "Risk factor: Applicant has been in the current job or business for 4 months (under 6).",
      "Risk factor: Debts would be 48.4% of assets with this loan (40% or more).",
      "Risk factor: Guarantor 1's net income covers only 0.93x of the installment (under 1.00x).",
      "Risk factor: C5 Collateral is 58.4%, below the 65% minimum.",
      "Rules: KREDIX-RATIOS-1 (approved for the pilot).",
      "Advisory only: authorised Kredix staff make the final decision."
    ]
  },
  "explanations": {
    "dictionaryVersion": "KREDIX-RATIOS-EXPLANATIONS-1",
    "dictionaryStatus": "DRAFT",
    "ruleSetVersion": "KREDIX-RATIOS-1",
    "recommendation": {
      "code": "REVIEW", "category": null, "effect": "REVIEW", "title": "Review",
      "explanation": "The total score is grade C or D, or at least one risk factor applies. Each risk factor sends the file to review.",
      "nextStep": "Consider each risk factor, write one observation per C, record your decision within your authority, sign, and pass to the checker and the authorized approver.",
      "source": "Instructions!B34-B35; RATIOS!B124"
    },
    "components": [
      { "code": "CHARACTER", "status": "SCORED", "title": "C1 Character", "measures": "Residence (months at the current address; ...) ... Weight 25%, minimum 60%.", "nextStep": null, "source": "Instructions!B14-B18; Parameters!B6, B13" },
      { "code": "COLLATERAL", "status": "SCORED", "title": "C5 Collateral", "measures": "Guarantors (...) and collateral (...). Rated separately and not part of the total score; minimum 65%.", "nextStep": "Describe the security held in the C5 observation.", "source": "Instructions!B29-B31; Parameters!B17" }
    ],
    "denyReasons": [],
    "riskFactors": [
      {
        "code": "GUARANTOR_DOES_NOT_QUALIFY", "category": "COLLATERAL", "effect": "REVIEW",
        "title": "Guarantor does not qualify",
        "explanation": "A guarantor does not qualify: net income is below the installment. Net income must cover the installment at least once; under 1.0x is not qualified.",
        "nextStep": "Check the guarantor's income and obligations on the Guarantors sheet.",
        "source": "RATIOS!B136, E100; Instructions!B30"
      }
    ]
  }
}
```

The real response always has all **5** `components` and one `riskFactors` entry per code in `result.riskFactors`, in the same order. The example shows two components and one risk factor.

## How to render a result

| Area | Field(s) | Notes |
|---|---|---|
| Recommendation badge | `result.recommendation` + `explanations.recommendation.title` | `DENY`, `INCOMPLETE`, `NOT_RECOMMENDED`, `REVIEW` or `RECOMMEND`. Label it "System recommendation (advisory)". |
| Score and grade | `result.totalScore`, `result.grade`, `result.gradeLabel` | `totalScore` is a fraction (0.875 = 87.5%). It is `null` when DENY or INCOMPLETE; hide the score then. |
| 5 C cards | `result.character` … `result.collateral` | For each: `status`, `score` (fraction), `minimum`, `meetsMinimum`, `items[]` (input, value, points 0-10, deny), `missingInputs[]`. Pair each card with `explanations.components[]` by order (CHARACTER … COLLATERAL) for `summary`, ranked `drivers[]`, `measures` and `nextStep`. Prefer `summary`/`drivers` when present (explanations v2+). C5 has `weight: null`: it is not part of the total. |
| Arrears caps | `result.caps[]` | When present, the total score is unchanged but grade and/or recommendation were capped (serious CRB arrears). Show each cap’s title and explanation. |
| C status | `status` | `SCORED`; `DENY`; `INCOMPLETE` (show `missingInputs`); `NOT_REQUIRED` (C5 only, when `securityRequired` is `NONE`) |
| Deny reasons | `explanations.denyReasons[]` | Show `title`, `explanation` and `nextStep`. The raw codes are in `result.denyReasons`. |
| Risk factors | `explanations.riskFactors[]` | Show `title`, `explanation` and `nextStep`, grouped by `category` if useful. Each one sends the file to review. |
| Numbers behind the flags | `result.explanation[]` | Plain-language lines with the actual figures. Show them as a list, in order. |
| Collateral rating | `result.collateralEvaluation` | `Very good`, `Acceptable`, `Medium security`, `Low security`, `Not acceptable`, `Not required`, or `null` |
| Figures | `result.figures` | Optional detail panel. Ratios are fractions. |
| Rule set | `parameterVersion`, `parameterStatus` | `PILOT` = approved for the pilot only. |
| Draft wording | `explanations.dictionaryStatus` | While `DRAFT`, show a small "Explanation wording pending approval" note. |
| History | `GET /ratios/results` | List `evaluatedAt`, `evaluatedBy`, `recommendation`, `grade`. |

Formatting:

- Show fractions as percentages, with one decimal at most: `0.584` → `58.4%`.
- Show coverage as a multiple with two decimals: `0.9339` → `0.93x`.
- Money values are numbers and may have a decimal part (`402500.0`). Show whole RWF.
- `explanations` can be `null` when a stored result came from a different rule set. Fall back to `result.explanation[]`.

## Errors

Error body (same as other lending errors):

```json
{
  "success": false,
  "message": "RATIOS inputs were changed by someone else (version 0). Reload them before saving.",
  "code": "RATIOS_INPUTS_CHANGED",
  "status": 409,
  "blockers": null,
  "pendingMandatoryConditionIds": null,
  "requiredAuthority": null,
  "currentVersion": null
}
```

| HTTP | `code` | When | UI action |
|---|---|---|---|
| 409 | `RATIOS_DISABLED` | Pilot switched off | Hide editing; show stored data only |
| 409 | `RATIOS_RULES_NOT_APPROVED` | Server rule set is a draft | Show "RATIOS unavailable"; contact support |
| 409 | `RATIOS_LOAN_NOT_APPRAISABLE` | Loan is past `PENDING` / `AWAITING_BORROWER_INFORMATION` | Read-only history |
| 409 | `RATIOS_PRODUCT_NOT_IN_PILOT` | Product not in the pilot | Hide the RATIOS tab for this loan |
| 409 | `RATIOS_INPUTS_CHANGED` | Stale or wrong `version`, or two officers saved at once | Reload `GET .../ratios`, keep the officer's unsaved edits visible, and ask them to re-apply |
| 409 | `RATIOS_INPUTS_MISSING` | Evaluate before any save | Save first |
| 400 | `RATIOS_INVALID_INPUT` or `VALIDATION_FAILED` | Product missing or not matching the application, more than 2 guarantors, a negative or too-large number, too many decimals, a gross margin above 1, or `ratiosProduct` over 64 characters. Some of these are caught by request validation (`VALIDATION_FAILED`) before the service check (`RATIOS_INVALID_INPUT`), so **handle both codes the same way**. | Show `message` and any field errors; the service message names the field (for example `expenses.food cannot be negative`) |
| 400 | `VALIDATION_FAILED` | Malformed JSON or an unknown enum value | Fix the request |
| 403 | — | No `APPRAISE_LOAN_SECURITY` | Not available to this user |
| 404 | `NOT_FOUND` | Unknown loan | — |

None of these change the loan.

## Data handling

- Never show RATIOS data to borrowers or send it in borrower-facing notifications.
- Do not store inputs or results in `localStorage` / `sessionStorage`, analytics, error-tracking payloads, or logs. They include spouse and guarantor income.
- Do not prefetch RATIOS endpoints for users without `APPRAISE_LOAN_SECURITY`.

## Not in this pilot

- No approval or committee gating from RATIOS: approval flows are unchanged.
- No borrower-facing explanations.
- Factoring, Pawnshop, and Performance Security (no product codes yet).
- The explanation wording may still be `DRAFT` until stakeholders approve it. Text may change; codes will not.
- Active rule set in production pilot: `KREDIX-RATIOS-3` (weights Character 35% / Capacity 40%, household living-cost floor, arrears caps). Older stored results keep their parameter version.
