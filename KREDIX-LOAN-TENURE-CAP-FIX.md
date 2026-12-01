# Loan application: remove the 12-month tenure cap

Date: 2026-12-01. No API change. Frontend-only fix.

## Problem

The borrower loan application form stops `requestedTenureMonths` at 12. The backend has no such limit, no approved policy sets 12 months, and credit scoring does not need it. The form is enforcing a business rule nobody agreed.

| Source | Tenure rule |
|---|---|
| Frontend application form (today) | 1–12 months (hard-coded) |
| `POST /api/lending/loans/apply`, draft and submit (`LoanRequestDetails`) | integer, ≥ 1, **no maximum** |
| Pre-application submit (`PreApplicationSubmitRequest`) | integer, 1–360 |
| Officer recommendation, approval | integer, ≥ 1, no maximum |
| RATIOS credit scoring | uses whatever tenure was requested; no maximum |
| Business documents | Open question, **CLAR-011**: the paper form says 1–6 months, the pricing table is "guiding", and no per-product maximum is approved |

The 12 most likely came from the RATIOS Excel workbook (its schedule covers 1–12 months) or from the `12` used in the example payloads in `KREDIX-FRONTEND-INTEGRATION.md`. Neither one is a limit.

`KREDIX-FRONTEND-INTEGRATION.md` already says: *"Do not hardcode … product limits."* This cap breaks that rule.

## Required changes

1. **Remove the hard-coded maximum of 12** from the tenure field on the loan application form (validation schema, input `max`, dropdown options, slider range — wherever it lives).
2. **Validate only what the API validates:** whole number, ≥ 1. Use a number input or a free-entry field, not a fixed 1–12 list.
3. **Show backend validation errors on the field.** If the API rejects the tenure, render its message:
   - `400 VALIDATION_FAILED`: the message names the invalid field.
   - `400 INVALID_ARGUMENT` on submit: tenure-related eligibility message.
   Do not replace these with a client-side message that states a maximum.
4. **Do not introduce a different hard-coded maximum** (6, 24, 36 …). Any number would be a guess until CLAR-011 is answered.
5. Check other places that might copy the same cap, and apply the same rule:
   - draft edit / resume screens for an application
   - the pre-application form (API limit is 360; do not cap lower on the client)
   - any estimate / calculator preview that sends `requestedTenureMonths`

Staff screens (officer recommendation, approval) should also accept any whole number ≥ 1 if they currently cap at 12.

## Why this is safe

- The requested tenure is only a request. The loan officer recommends the terms (`recommendedTenureMonths`), and approval sets the final `tenureMonths`. A long requested tenure does not approve anything on its own.
- Instalment, total repayable and the RATIOS figures are always worked out by the backend from the requested tenure. The frontend calculates none of them.

## UX note

A longer tenure lowers the monthly instalment but raises the total repayable a lot (rates are per month). Where the form shows an estimate, show both the instalment **and** the total repayable that the API returns, so borrowers see the full cost of a long term.

## Later: per-product maximum (not part of this fix)

When stakeholders answer CLAR-011, the backend will enforce a maximum tenure per product and expose it through the API. At that point the form should read the limit from the API response for the chosen product. Do not hard-code it. A separate changelog entry will announce the field.

## Acceptance checks

- [ ] Tenure of 13, 24 and 36 months can be entered and submitted. The API accepts them, and the application shows the requested tenure.
- [ ] Tenure of 0, a negative number, or a decimal (e.g. 6.5) is blocked by the client. (The API rejects 0 and negatives with `400`. Do not rely on it to reject decimals: send whole numbers only.)
- [ ] No other screen in the borrower or staff app still caps tenure at 12.
- [ ] Estimates shown for long tenures come from the API, not from a client-side formula.
