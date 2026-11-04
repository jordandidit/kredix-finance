# Frontend changes: product catalogue and RATIOS scoring

As of 2026-10-30.

## Summary

The "only 2 products" in credit scoring (RATIOS) is a **backend deployment issue first**. The environment the frontend calls runs a build from before the product catalogue (KREDIX-PRODUCT-CATALOGUE-01). That build scores only legacy `ASSET_FINANCING_LEASING` loans, with "Asset Finance" or "Finance Lease" as the two choices.

The current backend (commit `04a92a4`, not yet pushed) scores all six offered products. Once it is deployed, the frontend needs the changes below. The "3 products" in the picker does not come from the backend (no backend version has 3), so it is a frontend list to replace.

## Backend first (not a frontend change)

These must be done before the frontend can see six products. Frontend work done before this cannot be tested.

- [ ] Push `feat/kredix-ratios-01-engine` (needs `--force-with-lease`: local and remote histories have diverged) and deploy a lending-service build from `04a92a4` or later.
- [ ] On that environment, unset `LENDING_RATIOS_PILOT_PRODUCTS`, or set it to `ASSET_FINANCE,FINANCE_LEASE,FACTORING,MORTGAGE_FINANCE,MONEY_LENDING,PAWNSHOP,ASSET_FINANCING_LEASING`. A value set there overrides the new default.
- [ ] Keep `LENDING_RATIOS_ENABLED=true` on that environment, or `GET /ratios` returns `pilotEnabled: false` and saves return `409 RATIOS_DISABLED`.

## 1. Product pickers: show exactly the six offered products

Apply, draft and guest pre-application pickers must offer these six and nothing else. Replace the current 3-item list.

| Code (send this) | Label |
| --- | --- |
| `ASSET_FINANCE` | Asset Finance |
| `FINANCE_LEASE` | Finance Lease |
| `FACTORING` | Factoring |
| `MORTGAGE_FINANCE` | Mortgage finance |
| `MONEY_LENDING` | Money Lending |
| `PAWNSHOP` | Pawnshop |

- [ ] Replace the picker options with the six codes above.
- [ ] Keep rendering legacy codes on existing loans, pre-applications and filters: `ASSET_FINANCING_LEASING`, `SALARY_LOAN`, `EMERGENCY_LOAN`, `BUSINESS_LOAN`, `OTHER`. Never offer them in a picker.
- [ ] Handle `400 INVALID_ARGUMENT` ("Product X is no longer offered...") on `POST /loans/apply`, draft submit and pre-application submit: show the message and ask for an offered product.
- [ ] Handle `PRODUCT_NOT_OFFERED` in draft `submitBlockers`: the draft holds a legacy product, so ask the borrower to change `loanRequest.productType`.
- [ ] Keep reading `requiredDocuments` from the API; the documents per product changed (for example `ASSET_QUOTATION` for Asset Finance and Finance Lease).

## 2. Credit scoring (RATIOS): the product field

`ratiosProduct` is not a free choice: it must match the loan's product. Do not hardcode a 2-option dropdown.

| Loan's `productType` | Allowed `ratiosProduct` |
| --- | --- |
| `ASSET_FINANCE` | Asset Finance |
| `FINANCE_LEASE` | Finance Lease |
| `FACTORING` | Factoring |
| `MORTGAGE_FINANCE` | Mortgage finance |
| `MONEY_LENDING` | Money Lending |
| `PAWNSHOP` | Pawnshop |
| `ASSET_FINANCING_LEASING` (legacy) | Asset Finance or Finance Lease |

- [ ] For the six offered products, `GET /ratios` (and `prefill`) already fills `ratiosProduct`. Show it read-only.
- [ ] Show a 2-option choice only when the loan is legacy `ASSET_FINANCING_LEASING`. Seeing 2 options on such a loan is correct.
- [ ] Show the RATIOS tab for every offered product, not only asset finance. On `409 RATIOS_PRODUCT_NOT_IN_PILOT`, hide the tab for that loan.
- [ ] On `400 RATIOS_INVALID_INPUT` about `ratiosProduct`, show the message; it names the allowed value.

## 3. Credit scoring (RATIOS-3): household and caps

The same deploy brings rule set `KREDIX-RATIOS-3`. Without the household input, every new result comes back `INCOMPLETE`.

- [ ] Add `householdComposition` to the RATIOS form: one `{ ageBand, sex }` per household member, **including the applicant**, at most 30. Suggested form: a row per age band with counts of men/boys and women/girls, sent as one entry per person.
    - `ageBand`: `UNDER_1`, `AGE_1`, `AGE_2_4`, `AGE_5_9`, `AGE_10_14`, `AGE_15_17`, `AGE_18_29`, `AGE_30_59`, `AGE_60_PLUS`
    - `sex`: `MALE`, `FEMALE`
- [ ] If you send `householdMembers`, set it to the list length; a mismatch returns `400 RATIOS_INVALID_INPUT`.
- [ ] Loans saved before 2026-10-28: re-open and add the household, or C3 stays `INCOMPLETE`.
- [ ] Show `explanations.caps[]` (`title`, `explanation`, `nextStep`) next to the recommendation and grade. When a grade cap applied, show the capped `result.grade` and note the score's own grade (`result.caps[].from`).
- [ ] Optionally show the new figures `declaredLivingCosts`, `adultEquivalents`, `minimumLivingCosts`.
- [ ] Treat `400 VALIDATION_FAILED` and `400 RATIOS_INVALID_INPUT` the same: show `message` and field errors.

Full contract: `docs/frontend/KREDIX-RATIOS-PILOT.md`.

## How to test

Test with **new** loans: existing loans keep their stored product, so an old `ASSET_FINANCING_LEASING` loan will still show 2 scoring choices.

- [ ] Apply once per offered product (6 loans); each submits without `400`.
- [ ] Submitting a legacy product (for example `SALARY_LOAN`) returns `400 INVALID_ARGUMENT`.
- [ ] On each new `PENDING` loan, `GET /api/lending/admin/loans/{loanId}/ratios` returns `pilotEnabled: true` and a filled `ratiosProduct`.
- [ ] Saving RATIOS inputs with a household returns `latestResult` that is not `INCOMPLETE` for C3 (given the other answers).
- [ ] A legacy `ASSET_FINANCING_LEASING` loan offers Asset Finance or Finance Lease, and saves with either.

Open question: which environment the frontend points at, and who deploys lending-service there.
