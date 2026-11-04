# KREDIX-RATIOS-01 — 5 Cs loan analysis scoring (Kredix RATIOS workbook)

## Status

`PLAN ONLY` (2026-10-21). No code, schema, or data changes. Scope is `lending-service` only.

**Rule set `KREDIX-RATIOS-3` approved** (2026-10-28): new weights, serious-arrears caps, and a household living-cost minimum at the NISR poverty line ([§8, KREDIX-RATIOS-3](#kredix-ratios-3-2026-10-28-approved-by-the-policy-owner)). Three details await the policy owner's confirmation.

**Approved to start as a pilot** (2026-10-23). The rule set is `PILOT` status and points to the approved workbook. Phase 2 is unblocked as a pilot ([§7](#7-proposed-architecture-and-phases), [§8](#8-decisions-required)).

**Phase 1 implemented** (2026-10-21) in `com.movasafe.loan_service.ratios`: `RatiosEngine`, `RatiosParameters`, `RatiosParametersLoader`, and the draft set `src/main/resources/ratios/KREDIX-RATIOS-1.json`. Nothing in the application calls it. Both workbook samples are reproduced exactly when the workbook's own product scope is used. Under the draft set's six products, Sample A gains `PRODUCT_OUT_OF_SCOPE` (8 factors) and Sample B loses it (5 factors). Both remain REVIEW.

The workbook is marked **DRAFT** on every sheet ("Proposed rules need stakeholder approval. Advisory only: final decisions by authorized Kredix staff."). Nothing in this plan treats its weights, bands, or cut-offs as approved Kredix policy. Phase 1 below can be built on the draft values because they are held as versioned data, not code. Phases 2 and 3 are blocked until the decisions in [§8](#8-decisions-required) are answered.

---

## 1. Sources

| Source | Path | Notes |
|---|---|---|
| Kredix RATIOS workbook | `Kredix-RATIOS-loan-analysis-v1.xlsx` (supplied by the user; **not in the repository**) | Read 2026-10-21. File time 2026-10-21 14:58. SHA-256 `5172ed2c58dae7d25dd1c46889d0a4091abe8f83952a958becda0bb2477fab47`. Sheets: Instructions, Repayment schedule, RATIOS, Business annex, Guarantors, Parameters, Original vs Kredix, Data. Adapted from the Umurenge SACCO RATIOS tool (`1.1 Igipimo gitanga amanota mu isesengurwa ry'inguzanyo.xlsx`, not supplied). |
| Credit Policy | `docs/Guidlinespolicy/Credit Policy.docx` | §8 *Credit Appraisal Framework* lists the 5 Cs and their factors. The *Credit Risk Rating Methodology* annex lists grades A–E. Cited by heading. No `P###` indexes are given, because the indexing used in KREDIX-PRODUCT-PRICING-01 could not be reproduced. |
| List of Products | `docs/Guidlinespolicy/20261006_List of Products.xlsx` | Source of the workbook's new product dropdown. |
| Loan Appraisal Checklist | `docs/Guidlinespolicy/Loan Appraisal Checklist.docx`, transcribed in `AppraisalChecklistTemplate` (`KREDIX-LAC-1`) | §4 "Debt servicing capacity calculated", "Risk rating assigned". |
| Stakeholder clarifications | `docs/business/KREDIX-STAKEHOLDER-CLARIFICATIONS.md` | CLAR-008, -009, -012, -016, -023 overlap with this work. |

**The workbook must be committed before implementation.** The approved version should be stored under `docs/Guidlinespolicy/` and its SHA-256 recorded in the parameter set, the same way `AppraisalChecklistTemplate.SOURCE_SHA256` records the checklist.

### What the policy says (document-supported)

- 5 Cs (Credit Policy §8 *Credit Appraisal Framework*): Character (repayment history, integrity, CRB behaviour), Capacity (income, affordability, cash flow), Capital (equity, net worth), Collateral (ownership, marketability, enforceability), Conditions (sector risk, macroeconomic environment).
- Risk grades (Credit Policy annex *Credit Risk Rating Methodology*): **A Low Risk, B Moderate, C Elevated, D High, E Loss.** No method or cut-offs are given.
- **No document gives weights, point bands, ratios, or cut-offs.** All of those come from the workbook only.

---

## 2. What the workbook does

The officer enters application, interview, CRB, statement, and site-visit facts. The workbook scores four Cs, rates collateral separately, and returns an **advisory** recommendation.

### Scoring model (Parameters sheet)

| C | Weight in total | Minimum | Inputs (sub-weights) |
|---|---|---|---|
| C1 Character | 25% | 60% | Months at address 10%; Work 25% (status 20% / months at **current** job 80%); Credit history 50% (worst days past due in 24 months 50% / current CRB status 30% / references 20%); Financial discipline (6-month bank or mobile-money statements) 15% |
| C2 Capital | 15% | 50% | Liabilities ÷ assets now 30%; with this loan 70% (business loans add the loan to both sides) |
| C3 Capacity | 50% | 50% | R4 instalment ÷ R3 net income 40%; R5 expenses ÷ income before the loan 20%; R5 (expenses + instalment) ÷ income with the loan 40%. R1 (months to clear debts) and R2 (basic spend per person vs 40,000 RWF basket) are warnings only |
| C4 Conditions | 10% | 65% | Income stability H/M/L. When the business section applies (business loan, or business profit > 30% of income): 50% stability + 50% business (sales 40% / cash flow 40% / market 20%) |
| C5 Collateral | **not in total** | 65% | Guarantor (free of other obligations 50% / net income ÷ instalment 50%, averaged over up to two guarantors) and collateral (ease of sale 30% / forced-sale value ÷ total repayable 70%). Both required: 40% guarantor / 60% collateral |

Each input maps to 0–10 points through a lookup table, for example R4 `<50%` = 10, `50–69%` = 5, `≥70%` = **DENY**.

### Result

1. **DENY** if any of: employment status "does not work"; CRB default / write-off / 90+ days now; no net income; R4 ≥ 70%.
2. **INCOMPLETE** if any C1–C4 input is missing.
3. Total = Σ (C score × weight). Grade: A ≥ 90%, B ≥ 80%, C ≥ 70%, D ≥ 60%, E below.
4. **NOT RECOMMENDED** if total < 60%.
5. **REVIEW** if total < 80% **or** any of 21 risk factors is present (for example job < 6 months, first-time borrower, a guarantor below 1.0×, any C below its minimum, product outside scope).
6. Otherwise **RECOMMEND**.

The officer then records Approve / Recommend / Deny / Further review, and the workbook has signature lines for officer, checker, and authorized approver.

### Repayment schedule sheet

Monthly rate, term 1–12 months, Annuity (default), Declining, or Flat. Upfront fee 1% shown as "net amount disbursed". The exposure check against a single-borrower limit returns "Limit not set" because policy gives no percentage.

### Reference results (golden cases)

| Case | Inputs | Result |
|---|---|---|
| Sample A (workbook read 2026-10-20) | 1,000,000 RWF, 5%/month, 6 months, Business loan, spouse income not verified | C1 73.5%, C2 100%, C3 40%, C4 81%, C5 53.4%. Total **61.475%, D**. 7 risk factors. **REVIEW** |
| Sample B (workbook read 2026-10-21) | 10,000,000 RWF, 5%/month, 12 months, Asset Finance, spouse income verified | C1 87.5%, C2 100%, C3 100%, C4 81%, C5 19%. Total **94.975%, A**. 6 risk factors. **REVIEW** |

The 2026-10-21 file appears to have been written by a tool other than Excel (numbers stored as `1.0E7`, no `docProps/app.xml`). Before these values are used as test oracles, the approved workbook should be recalculated and saved in Excel.

---

## 3. Discrepancies to surface (not to resolve silently)

1. **The product-scope check is broken in the 2026-10-21 workbook.** The Data sheet product list was replaced with the List of Products names, but RATIOS C18 still accepts only "Salary loan", "Business loan", and "Emergency loan". Every product now raises "Product outside the scope of this tool", so **RECOMMEND can never be returned**. The RATIOS E11 note still says the tool covers salary, business, and emergency loans.
2. **Product names do not match the code.** The workbook lists Asset Finance, Finance Lease, Factoring, Mortgage finance, Money Lending, Pawnshop, Performance Security. `KredixLoanProductType` has `MORTGAGE_FINANCE`, `SALARY_LOAN`, `BUSINESS_LOAN`, `EMERGENCY_LOAN`, `ASSET_FINANCING_LEASING`, `OTHER`. The catalogue is already an open decision in KREDIX-PRODUCT-PRICING-01 (D1–D3).
3. **Grade E wording.** The workbook says "E - Not recommended". The Credit Policy says "E Loss". The policy gives no cut-offs, so the A–E cut-offs are the workbook's own.
4. **Two "net income" figures.** `LoanAssessmentService` computes disposable income = income − expenses − obligations, with no margin. RATIOS R3 adds a 10% margin on living costs, and counts spouse income only when verified with consent. Both would be shown to staff.
5. **Affordability thresholds.** CLAR-009 (OPEN) records that no document states an affordability ratio. RATIOS R4 (50% / 70% DENY) and R5 (70%) would answer CLAR-009 **only if stakeholders approve them**.
6. **Collateral coverage.** RATIOS compares forced-sale value with the total repayable (principal + interest). CLAR-008 (LTV denominator and limit) is still OPEN, and the two must not contradict.
7. **Tenor.** The workbook schedule allows 1–12 months. The code enforces no product maximum (CLAR-011).
8. **Repository guidance.** `docs/KREDIX_POLICY_SYSTEM_ALIGNMENT.md` says: "Do **not** invent automated underwriting or risk models beyond existing score/assessment code." This work is allowed only as a transcription of a stakeholder-approved workbook. It is not a model the engineering team designs.
9. **RATIOS term field.** RATIOS "Term (months)" (C15) is blank and not linked to the schedule. It has no effect on the score.

---

## 4. Current backend state (confirmed in code)

| Concern | Implementation |
|---|---|
| Affordability assessment | `LoanAssessmentService.assess`: income (`monthlySalaryOrBusinessIncome` + `financialOtherMonthlyIncome`), six expense fields, existing obligations (`resolveExistingObligations`), disposable income, expected instalment from `RepaymentScheduleService.estimate`, document completeness, CRB status. Outcome `MORE_INFORMATION_REQUIRED` / `REVIEW_REQUIRED` / `READY_FOR_REVIEW`. **Never approves.** |
| 5 Cs coverage | `KREDIX_FUNCTIONAL_POLICY_MATRIX.md` §"5Cs vs assessment": Character weak, Capacity strong, Capital not scored, Collateral presence only, Conditions not scored. |
| Credit score | `CreditScoreService.computeScore` is a wallet/repayment-history score in [0, 1] with LOW / MEDIUM / HIGH tiers, used for rate defaults and limits. It is **unrelated** to RATIOS and must not be reused or renamed for it. |
| Rule storage | `CreditScoringRule` is a flat key → decimal table. It cannot hold banded lookup tables or versions. |
| Interest and rounding | `Loan.interestRate` is a monthly percentage. `REDUCING_BALANCE` equal instalments match the workbook's Annuity. `MoneyMath` rounds money to whole RWF (HALF_UP), and the workbook uses unrounded floats. |
| CRB | `CrbStatus` = `NOT_CHECKED`, `PENDING`, `CLEAR`, `FLAGGED`, plus staff reference and notes (`PATCH /loans/{loanId}/crb`, `APPRAISE_LOAN_SECURITY`). |
| Guarantors | `LoanGuarantor` (identity, contact, relationship). `GuarantorAssessment` holds only verified yes/no flags and a status. **No guarantor income or expenses.** |
| Collateral | `CollateralAssessment` has `marketValue`, `forcedSaleValue`, and `liquidity` / `adequacy` / `legalEnforceability` as `SecurityJudgement` (`NOT_ASSESSED`, `ACCEPTABLE`, `UNACCEPTABLE`). |
| Appraisal checklist | `AppraisalChecklistService.facts` supplies system facts for S4_01 (CRB), S4_07 (affordability), S5_02, S6_02 and document rows. S4_03 "Debt servicing capacity calculated" and S4_08 "Risk rating assigned" have no system fact. |
| Approval routing | `ApprovalAuthorityRule.riskCategory` exists (`create_approval_authority_tables.sql`) but **no code reads it**. No production rules are seeded, so approval fails closed. |
| Pattern for a versioned policy transcription | `AppraisalChecklistTemplate`: `VERSION`, `SOURCE_FILE`, `SOURCE_SHA256`, `TRANSCRIBED_ON`. |
| Pattern for a derived, unstored evaluation | `ProductUnderwritingService.evaluate`: computed from persisted inputs on each read, "not stored as a stale pass/fail flag", reads do not audit. |
| Migrations | Manual SQL in `lending-service/src/main/resources/migrations/`, ordered in its `README.md`. Runtime also has `ddl-auto=update`, which must not stand in for a migration. |

---

## 5. Workbook input → backend data

| Workbook input | Backend today | Gap |
|---|---|---|
| Months at current address | `yearsAtCurrentResidence` (years) | Bands are 0 / 6 / 12 **months**. Years cannot tell < 6 from 6–11 months. |
| Employment status E / S / N | `EmploymentStatus`: `EMPLOYED`, `SELF_EMPLOYED`, `BUSINESS_OWNER`, `CASUAL_WORKER`, `NOT_EMPLOYED` | Mapping needed. `CASUAL_WORKER` has no workbook equivalent. |
| Months at current job | `employmentOrBusinessDurationMonths` | Covered. Must mean the **current** job. |
| Borrowed before, worst DPD in 24 months, current CRB status (clear / arrears / default) | `CrbStatus` four values | New staff-entered fields, or a decision to extend `CrbStatus`. |
| References G / A / P; statement activity Y / P / N | Checklist S2_04 "Personal references obtained" (yes/no) | New staff inputs. |
| Balance sheet: cash, investments, land, housing, vehicles, shares | Not captured | New. |
| Liabilities outstanding | `LoanExistingLiability.outstandingBalance` | Covered (personal vs business split needed). |
| Business annex: stock, receivables, deposits, equipment, business loans, monthly sales, gross margin, business expenses | Not captured | New. Business profit currently sits inside `monthlySalaryOrBusinessIncome`. |
| Income lines (salary, commissions, fees, business profit, interest, rent, other) | Two fields: main income and other income | Either keep two lines (less detail) or add lines. |
| Spouse income, verified, consent | Not captured. Spousal-consent rules are open (CLAR-023) | New, plus a privacy decision. |
| Household expenses | Rent, utilities, school fees, food/household, transport, other | Workbook adds "Vehicle & transport". Map it to transport or other. |
| Household size | Not captured | New. |
| Conditions: stability, sales, cash flow, market | Not captured | New staff inputs. |
| Guarantor obligations Y/N, income and expenses for guarantor and spouse | Not captured | New. Attach to `LoanGuarantor` or `GuarantorAssessment`. |
| Collateral ease of sale E / M / D | `CollateralAssessment.liquidity` is two-valued | New three-valued field, or a mapping decision. |
| Collateral forced-sale value | `CollateralAssessment.forcedSaleValue` | Covered. The workbook takes one value; the backend can hold several items, so a rule is needed (sum of accepted items?). |
| Loan type C / B | Not captured | Derive from product (decision) or store. |
| Single-borrower limit, Kredix capital | Not captured. Policy gives no percentage | Out of scope until policy sets one. |

---

## 6. Invariants (must hold for any implementation)

- **Assessment is not approval.** The RATIOS result is advisory. It never changes `LoanStatus`, never approves or declines, and does not bypass `ApprovalReadinessService`, `CommitteeWorkflowService`, or `ApprovalAuthorityService`. Using DENY or REVIEW as a gate needs a separate decision (D3).
- Maker-checker, disbursement idempotency, and repayment idempotency are unchanged. No ledger effect, so no `transaction-service` change.
- `CreditScoreService`, its tiers, and rate defaults are untouched.
- Existing `LoanAssessment` fields and outcomes keep their meaning. RATIOS figures are stored and shown alongside them, not in place of them.
- Every RATIOS result records the parameter-set version it used. A later parameter change never rewrites a stored result.
- Only an `APPROVED` parameter set, or a `PILOT` set while the pilot setting is on, may produce results in production. A `DRAFT` set never does.
- Applicant-facing responses never expose RATIOS scores, staff ratings, guarantor finances, or spouse finances.

---

## 7. Proposed architecture and phases

### Phase 1 — Engine and golden tests (no schema, no API). Can start now.

- A `ratios` package in `lending-service`:
  - `RatiosParameters`: a versioned, immutable parameter set (weights, minimums, banded lookup tables, code tables, result bands, margin, basket). It carries `version` (for example `KREDIX-RATIOS-1`), `status` (`DRAFT` / `APPROVED`), `sourceFile`, and `sourceSha256`. It validates on load: C1–C4 weights sum to 1, each sub-weight group sums to 1, bands ascend.
  - `RatiosInput`: a plain record of everything §5 lists, with no JPA types.
  - `RatiosEngine`: a pure function `evaluate(RatiosInput, RatiosParameters) → RatiosResult`. No Spring, repositories, clock, or I/O.
  - `RatiosResult`: per-C score with each sub-item's raw value, band, and points; total; grade; deny reasons; risk-factor codes; recommendation (`DENY`, `INCOMPLETE`, `NOT_RECOMMENDED`, `REVIEW`, `RECOMMEND`); parameter version.
- `BigDecimal` throughout. Ratios use `MoneyMath.RATE_CONTEXT`. The instalment comes from `RepaymentScheduleService` (whole RWF), not a separate PMT.
- Risk factors and deny reasons are **codes** (enum) with message text, following `UnderwritingBlockerCode`.
- Golden tests from Samples A and B, plus a boundary test on each side of every band edge and the DENY / INCOMPLETE paths.

### Phase 2 — Pilot data capture and persistence (unblocked 2026-10-23)

**Implemented 2026-10-23** (`RatiosAppraisalService`, the five `LoanAdminController` endpoints, `RatiosProperties`, migration step 33). Differences from the design below:

- **Read permission.** All five endpoints, reads included, require `APPRAISE_LOAN_SECURITY` (decided 2026-10-23 after review finding M1). `VIEW_LOAN_FINANCIALS` alone, which the seeded `ACCOUNTANT` role has, reaches no RATIOS data. The seeded `LOAN_OFFICER` role has `APPRAISE_LOAN_SECURITY`, so it can read back what it saves. No role or authentication-service change was made.
- **Installment basis.** The installment is always computed as **monthly**, because the workbook's ratios are monthly. **Decision 2026-10-23: it uses 5% per month** (`lending.ratios.monthly-rate-percent`, the Credit Policy rate for credit services and leasing), not the loan's stored risk-tier `interestRate` (8 / 12 / 18%). This affects the advisory appraisal only. The rate offered at application and approved at approval is unchanged; product pricing stays open in KREDIX-PRODUCT-PRICING-01. If Money Lending joins the pilot, note that the policy's indicative rate for it is 10%, so the single pilot rate would need revisiting.
- **RATIOS product.** The officer's chosen workbook product must match the application product: `ASSET_FINANCING_LEASING` → Asset Finance or Finance Lease; `SALARY_LOAN` / `EMERGENCY_LOAN` → Money Lending (used only once those types are added to `pilot-products`).

**Explanation dictionary (2026-10-23, wording DRAFT; replaced by version 2 on 2026-10-26, see below).** First drafted as `KREDIX-RATIOS-EXPLANATIONS-1.json`, loaded as `RatiosExplanations`:

- **Keys:** the existing codes: 5 components, 5 recommendations, 4 `RatiosDenyReason`, and 20 `RatiosRiskFactor`.
- **Entries:** each has a title, an explanation, a next step, a category, and the workbook cells it was drafted from (for example `RATIOS!B136, E100; Instructions!B30`).
- **Validation:** loading refuses a missing or unknown code and any audience other than `STAFF`. It must name the rule set it was written for (`KREDIX-RATIOS-1`), or the service refuses to start.
- **Exposure:** staff-only, through the existing `RatiosResultResponse.explanations`. No new endpoint and no applicant text.
- **Built when read:** it is not stored, so approved wording also applies to earlier results. A result from another rule set gets none.
- **Wording scope:** it restates the workbook's own wording only. There is no severity scale, no credit advice such as "reduce the amount", and no positive notes, because the workbook has none. **Stakeholders must approve the wording** before the status changes from `DRAFT`.

**Explanations version 2 (2026-10-26, wording DRAFT, C1 Character slice).** Version 1 restated the rule (for example "C1 Character is below its 60% minimum") without saying which answers caused it. `KREDIX-RATIOS-EXPLANATIONS-2.json` replaces it (version 1 was never approved, and explanations are built when read, so stored results pick up the new wording):

- **Engine:** each C1 item carries a stable `code` and its `weight`, its share of C1 (block weight × share in the block, for example time in job = 25% × 80% = 20%). The weights add up to 1 and rebuild the C1 score from the item points (tested). Scores, flags and recommendations are unchanged.
- **Drivers:** an answer below full points costs `weight × (10 − points) / 10` of the C. Each C's explanation gets a `summary` with the score against the minimum and the (up to) three answers that cost the most, plus a ranked `drivers[]` list. A C below its minimum gets a next step built from those answers' checks. The matching `*_BELOW_MINIMUM` risk factor reuses that summary and next step.
- **Wording:** new `summaries` templates and an `inputs` section (label, how to show the value, how it is scored, what to check, and the source cells, checked against the workbook). Checks only verify answers; there is still no credit advice and no "what would raise the score".
- **Scope:** all five Cs (C2 to C5 added the same day, below). A result stored before the items were attributed gets a score summary with no drivers. The other risk factors still use fixed wording, and their figures are only in `result.explanation[]`.
- **Open:** stakeholders must approve the new wording. Existing version 1 entries cite `Parameters!D29`, `D47`, `D62` and `D86`, which are empty in the current workbook file (for example, first-time borrower points are at `Parameters!B29`). They need re-checking.
- **C3 Capacity slice (2026-10-26).** The three C3 items carry codes and their share of C3 from `Parameters!B83-B85`: R4 installment / net income 40% (`INSTALLMENT_TO_NET_INCOME`), R5 before the loan 20% (`EXPENSES_TO_INCOME_BEFORE_LOAN`) and R5 with the loan 40% (`EXPENSES_TO_INCOME_WITH_LOAN`). C3 is a single block in the workbook (`RATIOS!D52`), so no block weight applies. The no-net-income DENY line carries the R4 code and reads "no net income after expenses". Weights add up to 1 and rebuild the C3 score (tested). Workbook sample A now reads: "C3 Capacity to pay scored 40%, under its 50% minimum ... Most of the shortfall comes from expenses and installment as a share of income (87.2%) and installment as a share of net income (68.8%)." `CAPACITY_BELOW_MINIMUM` reuses that summary and next step. Checks only verify income, expenses and other-loan repayments; there is no advice to change the amount or term. Scores, flags and recommendations are unchanged. The `NO_NET_INCOME` deny reason cited the empty `Parameters!D86`; it now cites `RATIOS!B123, C83, C85, E85`. Stakeholders must approve the new wording.
- **C2 Capital slice (2026-10-26).** The two C2 indicators carry codes and their share of C2 from `Parameters!B68-B69`: debts / assets now 30% (`DEBTS_TO_ASSETS_NOW`) and with this loan 70% (`DEBTS_TO_ASSETS_WITH_LOAN`). C2 is a single block (`RATIOS!D33`). Weights add up to 1 and rebuild the C2 score (tested). Both indicators share one check (the balance sheet lists all assets and debts; debts confirmed against the CRB report), so the next step names it once. `CAPITAL_BELOW_MINIMUM` reuses the C2 summary and next step. Workbook sample A scores C2 at 100%, so it reads "Every answer scored full points." Scores, flags and recommendations are unchanged. Stakeholders must approve the new wording.
- **C4 Conditions slice (2026-10-26).** The share depends on whether the business section applies (`RATIOS!C89`, `D88`). Without it, income stability (`INCOME_STABILITY`) is all of C4. With it, stability is 50% (`Parameters!B96`) and the business half (`B97`) splits into sales 20% (`BUSINESS_SALES`), cash flow 20% (`BUSINESS_CASH_FLOW`) and market 10% (`BUSINESS_MARKET`) from `B98-B100`. Weights add up to 1 and rebuild the C4 score in both cases (tested). Workbook sample A reads: "C4 Conditions scored 81%, meeting its 65% minimum. Points were lost on business market (saturated), business sales (medium) and business cash flow (average)." `CONDITIONS_BELOW_MINIMUM` reuses the C4 summary and next step. The checks only confirm the ratings against records or observation. Scores, flags and recommendations are unchanged. Stakeholders must approve the new wording.
- **C5 Collateral slice (2026-10-26).** Six codes: each guarantor's other loans or guarantees and net income / installment (`GUARANTOR_{1,2}_OTHER_OBLIGATIONS`, `GUARANTOR_{1,2}_INCOME_COVERAGE`), and the collateral's ease of sale and forced-sale value / total repayable (`COLLATERAL_EASE_OF_SALE`, `COLLATERAL_VALUE_COVERAGE`). Shares follow the workbook (`RATIOS!D96`, `D98`, `D103`; `Parameters!B118-B123`): guarantors are all of C5 for Guarantor, 40% for Both, 0 otherwise; collateral is all of C5 for Collateral, 60% for Both, 0 otherwise; two complete guarantors count half each, otherwise only guarantor 1 counts; within a guarantor 50/50, within the collateral 30/70. The engine sets these weights after scoring, because they depend on which guarantors are complete. Parts that do not count weigh 0, so they are never named. Weights add up to 1 and rebuild the C5 score for Both, Guarantor, Collateral and an ignored second guarantor (tested). Workbook sample A reads: "C5 Collateral scored 53.4%, under its 65% minimum ... Most of the shortfall comes from collateral forced-sale value as a multiple of the total repayable (1.27x), guarantor 1's net income as a multiple of the installment (0.97x) and whether guarantor 2 has other loans or guarantees (yes)." `COLLATERAL_BELOW_MINIMUM` reuses the C5 summary and next step. Scores, flags and recommendations are unchanged. Stakeholders must approve the new wording.

**Security review (`security-review-gate`, 2026-10-23): APPROVE WITH FIXES.** No critical or high findings.

| Finding | Status |
|---|---|
| M1. Seeded `ACCOUNTANT` holds `VIEW_LOAN_FINANCIALS`, so reads expose spouse and guarantor finances to a repayment role, at any loan status | **Fixed (decision 2026-10-23):** every RATIOS endpoint requires `APPRAISE_LOAN_SECURITY` |
| M2. Input snapshots with third-party finances are kept indefinitely | **Open:** waits on the D8 retention period |
| L1. Concurrent saves surfaced as 500 | **Fixed:** optimistic-lock and unique-key failures return 409 `RATIOS_INPUTS_CHANGED` |
| L2. No upper bound on amounts | **Fixed:** every number is limited to 15 integer digits (as `MoneyMath`) and 6 decimals |
| L3. Unlocked status check before save / evaluate | Accepted: the data is advisory, so the impact is negligible |
| L4. `evaluate` is unbounded (append-only) | Accepted for the pilot |
| L5. Audit published inside the transaction | Accepted: same pattern as the existing assessment services |

Pilot rules: advisory only (D3), officer-started, behind a setting that is off by default, and limited to products the system already has.

- **Setting.** `RatiosProperties` (`lending.ratios`): `enabled` (default `false`) and `pilot-products` (default `ASSET_FINANCING_LEASING`). `SALARY_LOAN` and `EMERGENCY_LOAN` are added only once Money Lending is confirmed to map to them (KREDIX-PRODUCT-PRICING-01 D2). When off, every RATIOS endpoint refuses with a clear error code.
- **Rule set.** The pilot keeps the classpath set `KREDIX-RATIOS-1.json` (status `PILOT`). There is no parameter table for the pilot. Every stored result records the set's version, status, and workbook hash.
- **One manual migration**, `create_loan_ratios_appraisals.sql`, added as step 33 of the migrations `README.md`. Additive only. It creates:
  - `loan_ratios_appraisals`: one current row per loan. Officer-entered inputs as `jsonb`, plus `entered_by`, `entered_at`, and an optimistic-lock version.
  - `loan_ratios_results`: append-only. Input snapshot and result as `jsonb`, plus parameter version / status / hash, recommendation, total score, grade, `evaluated_by`, and `evaluated_at`.
- **Inputs.**
  - **Prefilled from the application, for the officer to confirm:** amount, installment and total repayable (`RepaymentScheduleService.estimate` on the requested terms, as `LoanAssessmentService` already does), residence months (years × 12), months in job, expense lines (rent → housing, utilities → basic services, school fees → education, food, transport, other), and existing-loan repayments and outstanding balances from the liability rows. Prefilled values are suggestions. What is stored and scored is what the officer saves.
  - **Entered by the officer (D5):** RATIOS product (one of the six) and loan type C/B, employment code, borrowed-before / worst DPD / CRB status (D6), references, statement activity, balance sheet, business annex, income lines, spouse income and verified/consent, household size, the Conditions ratings, security required, ease of sale, and the **full Guarantors-sheet breakdown** for up to two guarantors (D8).
  - **Computed, not editable:** collateral forced-sale value = **sum of `forcedSaleValue` over `ACCEPTED` collateral assessments** (D7).
- **`RatiosAppraisalService`:** saves inputs, assembles `RatiosInput`, runs `RatiosEngine`, stores the result snapshot, and publishes the audit event `LOAN_RATIOS_EVALUATED`. The event records recommendation, grade, and parameter version only, never figures or personal data. It refuses loans that are not `PENDING` or `AWAITING_BORROWER_INFORMATION`, so a result is never produced after approval.
- **Staff-only endpoints on `LoanAdminController`:**
  - `GET /loans/{loanId}/ratios` (latest result and saved inputs) with `APPRAISE_LOAN_SECURITY`, because it includes spouse and guarantor finances
  - `GET /loans/{loanId}/ratios/prefill` with `APPRAISE_LOAN_SECURITY`
  - `GET /loans/{loanId}/ratios/results` (history) with `APPRAISE_LOAN_SECURITY`
  - `PUT /loans/{loanId}/ratios/inputs` with `APPRAISE_LOAN_SECURITY`
  - `POST /loans/{loanId}/ratios/evaluate` with `APPRAISE_LOAN_SECURITY`
- **Not changed:** no applicant-facing endpoint; no change to `LoanAssessment`, loan status, approval readiness, committee, or checklist. Gateway routing for the new admin paths must be confirmed. The change goes through the `security-review-gate` before merge.
- **Tests:**
  - Service tests for prefill mapping, the D7 sum (accepted items only), status guard, setting off, product not in pilot, and snapshot contents.
  - Controller permission tests.
  - Audit payload has no personal data.
  - The full lending-service suite still passes.

### Phase 3 — Staff surfacing and optional routing (blocked on D3)

- `AppraisalChecklistService.facts`: supply S4_03 ("Debt servicing capacity calculated") and S4_08 ("Risk rating assigned") from the latest result. This only shows facts and never answers rows for the officer.
- Show the grade and recommendation in the staff loan view.
- Only after D3: read the grade in `ApprovalAuthorityRule.riskCategory` matching, or require committee referral for REVIEW / NOT_RECOMMENDED. Either one is a governance change and needs its own security review.

---

## 8. Decisions required

### Answers recorded (2026-10-21, from the requester in the planning session)

These are recorded as given. They are not yet confirmed in a signed workbook or policy document (D1 is still open).

| Decision | Answer | Effect on the plan / follow-up |
|---|---|---|
| D2 Products in scope | Asset Finance, Finance Lease, Factoring, Money Lending, Pawnshop, Performance Security | The workbook's C18 scope check must list exactly these six. **Mortgage and business loans are out of RATIOS scope.** Only Asset Finance and Finance Lease have a code (`ASSET_FINANCING_LEASING`, shared). Money Lending maps to `SALARY_LOAN` / `EMERGENCY_LOAN` only if KREDIX-PRODUCT-PRICING-01 D2 confirms it. Factoring, Pawnshop, and Performance Security have **no code**, so they cannot be scored in the system until product codes exist (KREDIX-PRODUCT-PRICING-01 D1). Performance Security is a guarantee with no instalment, so Capacity (R4, R5) cannot be computed for it as the workbook stands. The Consumer / Business split per product is still unanswered. |
| D3 Effect on approval | **Advisory only for now**, with a clear explanation of why the system suggests its result | Phase 3 approval routing is out of scope. `RatiosResult` must carry a human-readable explanation: which rule decided the recommendation (deny reason, grade band, or each risk factor) and each C's score against its minimum. |
| D4 Net income | **The RATIOS ratio** (R3 with the 10% margin) | R3 is the figure staff rely on for this appraisal. The existing `LoanAssessmentService` disposable income and its `READY_FOR_REVIEW` gate stay unchanged (invariant §6). Both are shown, labelled distinctly. |
| D5 Data collection split | Inputs not already in the system are **entered by the officer** for now | No applicant form or draft changes. Officer-entered values live on `loan_ratios_appraisals` with who entered them and when. |
| D6 Residence and CRB | Convert `yearsAtCurrentResidence` to months (× 12). **CRB details are recorded by the officer.** | Years × 12 can only produce 0, 12, 24… months. Anyone under one year scores as 0 months (3 points), even at 6–11 months (7 points). This is conservative. If an officer-entered months value is allowed to override it, that needs a decision. CRB worst DPD, current status, and borrowed-before become officer inputs. `CrbStatus` is not changed. |
| D7 Collateral and guarantor rules | **Left open** (2026-10-21). **Answered 2026-10-23:** use the **sum of the forced-sale values of accepted collateral items** | Taken from `CollateralAssessment` rows with status `ACCEPTED`, so it is not officer-entered. The officer chooses the RATIOS employment code (E / S / N) directly, so no `CASUAL_WORKER` mapping is needed. |
| D8 Personal data | **Left open** (2026-10-21). **Answered 2026-10-23:** **full breakdown** may be entered and stored for the pilot | Spouse income lines and every Guarantors-sheet line are officer-entered, staff-only, and readable only with `APPRAISE_LOAN_SECURITY`. They never appear in applicant responses, audit payloads, or logs. Retention follows the loan file. A retention period still needs confirming under the Data Privacy & Protection Policy. Spousal-consent rules (CLAR-023) are unchanged. |

### Pilot approval (2026-10-23, from the requester)

| Decision | Answer | Effect |
|---|---|---|
| D1 Approved workbook | **Approved to start as a pilot.** The approved version is the file saved 2026-10-23, committed as `docs/Guidlinespolicy/Kredix-RATIOS-loan-analysis-v1.xlsx` (SHA-256 `70cf39ece99c14e9b1fbb19e051f01cbbd2a8d1c4b4dbc0094746399751ed9b4`). | `KREDIX-RATIOS-1.json` now has status `PILOT` and that hash. Its rules are identical to the 2026-10-21 transcription; the file only changed the sample (months at address 19 → 1, giving 93.225%, 7 factors, REVIEW, now a golden test). **Corrected 2026-10-26 (requester asked for the fix):** C18 now accepts the six D2 products, the E11 note lists them, and the "DRAFT" banner reads "PILOT - approved for pilot use 2026-10-23". The cached sample values were updated (C18 Yes, B143 blank, C146 6 factors, C147 still REVIEW) and the file recalculates on open (`fullCalcOnLoad`). Only those XML parts changed. New SHA-256 `21183d6b80aa5d49da36dbd7e6bc65c4d1579b0cbb62244d6deb50a576026319`, recorded in both rule files. The system's rules are unchanged, so the version stays `KREDIX-RATIOS-1`; results stored before the fix keep the old hash. Mortgage finance stays in the C11 dropdown and is flagged out of scope. Still unset in the workbook: Kredix capital and the single-borrower limit (D11). |
| Pilot scope | **In-scope products, officer-started, off unless switched on** | See phase 2. |

### Mortgage added to scope (2026-10-27, dev-team pilot decision)

| Decision | Answer | Effect |
|---|---|---|
| D2 Products in scope (revised) | **Mortgage finance is added** to the RATIOS scope for the pilot. Decided by the dev team, 2026-10-27, from the requester's product list (KREDIX-PRODUCT-CATALOGUE-01). Not yet confirmed by the credit team. | The workbook was changed the same way as the 2026-10-26 fix: C18 also accepts "Mortgage finance", and the E11 note lists it. The workbook sample is Asset Finance, so no cached value changed. Only `xl/worksheets/sheet3.xml` and `xl/sharedStrings.xml` changed. New SHA-256 `bcf1ac03e36298ca780bc2fbe2c67895e969ec097554b2cc0e168664d59be201`. Because the system's scope changed, this is a new rule set **`KREDIX-RATIOS-2`** (`ratios/KREDIX-RATIOS-2.json`, status `PILOT`) with wording `KREDIX-RATIOS-EXPLANATIONS-3` (same text as `-2`). `KREDIX-RATIOS-1` and `-EXPLANATIONS-2` stay in the build so stored v1 results keep their version, hash and wording. |
| Money Lending mapping | Answered: a dedicated `MONEY_LENDING` product type (KREDIX-PRODUCT-CATALOGUE-01). `SALARY_LOAN` / `EMERGENCY_LOAN` are legacy and not in the pilot. | `RATIOS_PRODUCTS` is now one workbook product per offered type. |

Performance Security stays in the workbook scope but has no product type: it is a guarantee, not a loan, and Capacity cannot be computed without an instalment.

Still open: the Consumer / Business split per product (the officer chooses C / B per loan for the pilot, as the workbook does), the Money Lending → product-code mapping, and a retention period for D8 data.

### KREDIX-RATIOS-3 (2026-10-28, approved by the policy owner)

Proposed after a back-test of `KREDIX-RATIOS-2` on public loan data (LendingClub, Give Me Some Credit, Home Credit; `lending-service/tools/ratios-backtest/`), which found that credit history predicted default better than its weight allowed and that Capacity only worked when living costs were counted. The requester relayed the policy owner's approval on 2026-10-28 and answered the open details in the planning session.

| Decision | Answer | Effect |
|---|---|---|
| D13 Weights | C1 Character **35%** (was 25%), C2 15%, C3 Capacity **40%** (was 50%), C4 10%. Minimums and grade bands unchanged. | `weights` in `KREDIX-RATIOS-3.json`; workbook `Parameters!B6`, `B8`. |
| D14 Serious-arrears caps | CRB in arrears now → at best **NOT RECOMMENDED** until cleared. Worst arrears **90+ days** in 24 months (someone who has borrowed before) → at best **REVIEW**, grade at most **C**. The **total score is not changed**; the grade and recommendation are capped and the explanation says why. Caps apply only to a scored result (never to DENY or INCOMPLETE). Other risk factors keep their REVIEW effect. | New `arrearsCaps` section; `RatiosResult.caps[]`; workbook `RATIOS!C118`, `B119`, `C147`, `Parameters!A180-B184`. |
| D15 Living-cost minimum | Living costs (all seven lines) count at least **RWF 560,127 / 12 per adult equivalent per month** (NISR EICV7 total poverty line, January 2024 prices) × the household's adult equivalents. Adult equivalents follow NISR EICV7: ⅔ × sum of calorie weights (Table 3.1) + ⅓ × (adults + 0.3 × children)^0.8. | New `capacity.livingCostFloor`; workbook household grid `RATIOS!G64:I78`, `C72`, `C80`, `D52`, `Parameters!A162-D178`. |
| D16 Household input | Staff record **every household member, including the applicant, by age band and sex** (bands: under 1, 1, 2-4, 5-9, 10-14, 15-17, 18-29, 30-59, 60+). Each band's weight is the mean of Table 3.1's single-year weights. Without the household, C3 is **INCOMPLETE** (a DENY from the declared costs still wins). | New officer input `householdComposition` (stored in the existing JSONB `inputs`; no migration). |
| D17 Basket | The 40,000 RWF family basket is **replaced** by the poverty line. The `BASIC_EXPENSES_BELOW_BASKET` risk factor now fires when declared living costs are below the household minimum (the minimum is used). The workbook's guarantor check compares basic expenses per person with the poverty line per adult equivalent per month. | `capacity.basketPerPerson` is absent in v3; `Parameters!B82` = `pov_line/12`. |

**Needs confirmation by the policy owner** (built as stated, flagged in `KREDIX-RATIOS-3.json` `livingCostFloor.source` and `Parameters!A178`):

1. The non-food term `(adults + 0.3 × children)^0.8` was rebuilt from the text of the EICV7 Poverty Profile, page 19 (the equation itself is an image). The text names A (adults), C (children aged 16 or younger), the 0.3 coefficient and the 0.8 exponent.
2. Band weights are band averages (for example 5-9 boys = 0.558, the mean of 0.48 … 0.63), rounded to 4 decimals. The 15-17 band counts as children, although NISR's non-food scale counts only those aged 16 or younger.
3. The poverty line is at January 2024 prices and is not indexed to inflation.

Workbook edit (2026-10-28): only `sheet1` (Instructions B26), `sheet3` (RATIOS), `sheet5` (Guarantors C31/G31), `sheet6` (Parameters), `sheet7` (Original vs Kredix D7/E7/D20/E20, row 32), `sharedStrings` (banner, guarantor label), `styles` (one `0.00` style) and `workbook.xml` (13 defined names) changed. The sample household is a couple aged 30-59 and three children; its minimum (146,025 RWF) is below the declared 870,000 RWF, so the C scores are unchanged and the total moves from 93.225% to **91.275%** (grade A, REVIEW, 6 risk factors). Cached values were updated and the file recalculates on open. New SHA-256 `b4eb0d564196bce8882c93a02203ddb0fc85e846a06e02f86baf2ce667d0a6d0`, recorded in `KREDIX-RATIOS-3.json` and `KREDIX-RATIOS-EXPLANATIONS-4.json`. The edited workbook was recalculated by an independent spreadsheet engine for the sample and five variants (in arrears now, 95 and 89 days past due, low declared costs, no household); `RatiosEngineV3Test.WorkbookParity` checks the backend against those values.

Rule set `KREDIX-RATIOS-3` (status `PILOT`) with wording `KREDIX-RATIOS-EXPLANATIONS-4` (`DRAFT`) is the one in use. `KREDIX-RATIOS-1`/`-2` and their wording stay in the build so stored results keep their version, hash and wording; their scoring is unchanged (the new rules are off unless their parameter sections are present). Saved inputs without a household score C3 as INCOMPLETE under v3 until the officer adds it.

Blocking phase 2:

- **D1. Approved workbook.** Which version is approved, by whom, and on what date? Fix the product-scope check (§3 item 1) first. Commit the approved copy to `docs/Guidlinespolicy/`.
- **D2. Products in scope.** Which `KredixLoanProductType` values RATIOS covers, and how each maps to loan type Consumer / Business. This depends on KREDIX-PRODUCT-PRICING-01 D1–D3.
- **D4. Net income.** Which figure staff treat as authoritative: existing disposable income or RATIOS R3. Whether the 10% margin also applies to the existing assessment.
- **D5. Data collection split.** Which inputs the applicant provides on the form (and draft) and which the officer enters at appraisal.
- **D6. Residence and CRB fields.** Store months at address (new field) or convert years? Extend `CrbStatus`, or add separate DPD / arrears / default fields?
- **D7. Collateral and guarantor rules.** How multiple collateral items combine into one forced-sale value. How `CASUAL_WORKER` and two-valued `liquidity` map.
- **D8. Personal data.** Lawful basis, visibility, and retention for spouse and guarantor income under the Data Privacy & Protection Policy. When spouse consent is required (CLAR-023).

Blocking phase 3:

- **D3. Effect on approval.** Does RATIOS stay purely advisory? If not: does DENY block approval, does REVIEW or NOT_RECOMMENDED require committee, and does the grade feed `riskCategory`? Can an officer override, and must the reason be recorded (CLAR-016)?

Deferrable:

- **D9. Permission.** Reuse `APPRAISE_LOAN_SECURITY`, or add an `APPRAISE_LOAN_CREDIT` authority in `authentication-service`.
- **D10. Re-evaluation.** **Answered 2026-10-26 (requester): the workbook is the benchmark for every in-scope loan and the system calculates automatically.** `GET /ratios` returns application values before the first save, and every `PUT /ratios/inputs` scores and stores a result. `POST /evaluate` remains for re-scoring after loan data changes (for example accepted collateral). Officer-entered inputs (D5), advisory only (D3), and the six-product scope (D2) are unchanged. Still open: whether a parameter-set change requires re-evaluating open applications.
- **D11. Single-borrower limit.** Percentage and capital basis, if policy sets one.
- **D12. Grade wording.** Policy "E Loss" vs workbook "E Not recommended".

---

## 9. Risks

- **Policy:** shipping draft numbers as if approved would make undocumented thresholds into Kredix policy (CLAR-009). Mitigation: `DRAFT` sets refused in production; the result is advisory only.
- **Rounding:** whole-franc instalments vs workbook floats can move a ratio across a band edge (for example R4 at 69.99%). Golden tests must state their tolerance, and boundary tests must use the backend's own instalment.
- **Data quality:** many inputs are staff judgements (references, market, stability). The result is only as good as their evidence, and the audit trail must show who entered each value.
- **Privacy:** spouse and guarantor finances are third-party personal data. Leakage through applicant endpoints or logs is a reportable risk. Audit events record presence only, as `updateCrbStatus` already does.
- **Scope creep:** phase 3 routing touches the approval governance path. It needs a separate plan, the `security-review-gate`, and a full approval regression run.
- **Confusion with the existing score:** "credit score" (`CreditScoreService`) and the RATIOS grade must be named and labelled distinctly in API and UI.

---

## 10. Verification (for the later implementation)

- Phase 1 unit tests:
  - Sample A gives 61.475% / D / 7 factors / REVIEW. Sample B gives 94.975% / A / 6 factors / REVIEW (with the scope-check fix applied, Sample B's factor count must be re-derived from the corrected workbook).
  - Each band edge on both sides, for example R4 = 49.99% / 50% / 69.99% / 70%, guarantor coverage 0.99× / 1.0×, collateral 0.75× / 1.0× / 1.5×.
  - Each DENY path, INCOMPLETE for each missing C, first-time borrower (7 points plus a factor), business section on and off at the 30% share.
  - The parameter loader rejects weights that do not sum to 1 and bands that do not ascend.
- Phase 2:
  - Repository and service tests show that a stored result keeps its parameter version after the set changes, and that a `DRAFT` set is refused under the production profile.
  - Controller tests: staff permissions required; applicant endpoints return no RATIOS data.
  - The migration applies cleanly on a fresh database in README order.
- Phase 3: approval and committee regression suites (`LoanServiceReviewApprovalTest`, `CommitteeWorkflowServiceTest`) pass unchanged when routing is off.
- Run `.\mvnw.cmd test` in `lending-service`.

---

## 11. Not verified in this investigation

- No build or tests were run.
- The original SACCO workbook was not available. The "Original vs Kredix" sheet was taken at its word.
- The workbook's cached values were not recalculated in Excel (§2).
- The Credit Policy Summary, Data Privacy Policy, and Loan Application Form were not re-read for this plan.
- `LoanApplicationDraft` fields were not mapped against §5.

---

## Recommendation

Fix the product-scope check in the workbook and get it formally approved (D1). Meanwhile, build phase 1 only: a pure engine with versioned parameters and Excel-matched tests. It has no schema, API, or governance effect, and it turns the workbook into an executable specification that stakeholders can check. Hold data capture until D2 and D4–D8 are answered, and hold any approval routing until D3 has its own plan and security review.
