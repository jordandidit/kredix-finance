# Codex brief: application form data gaps (form → API → credit scoring)

**Question:** what does the borrower application collect, what is actually saved, and what does credit scoring (RATIOS, `docs/KREDIX-RATIOS-PILOT.md`) need that the form could have asked for?

**Sources read (15 Dec 2026):**
- form: `src/types/loanApplication.js`, `src/schemas/loanApplicationSchema.js`, `src/components/application/steps/*`
- submit: `src/services/applicationMapper.js` (used by both the draft path and the legacy apply path in `applicationService.js` and `draftMapper.js`)
- API contract: `docs/KREDIX-API-ENDPOINTS.md` (`ApplyLoanRequest` and its child types)
- scoring inputs: `docs/KREDIX-RATIOS-PILOT.md` (`PUT /ratios/inputs`) and `docs/KREDIX-RATIOS-01-PLAN.md` §5

The rules in [README.md](README.md) apply: frontend only, no write calls to the live API, logic in testable `.js` modules, synthetic test data. Anything that needs the API to accept a new field goes in **Backend dependencies**. Don't make it up on the client.

---

## A. Collected from the borrower, then lost or damaged on save (bugs, fix first)

| # | Form field | What happens | Evidence | Fix |
|---|---|---|---|---|
| A1 | `guarantor.declarationAck` (required checkbox) | The mapper reads `guarantor.declaration`, which doesn't exist, so **`declarationAccepted` is always sent as `false`**. The draft rehydration also writes `declaration`, so a reloaded draft loses the tick. | `applicationMapper.js:152`, `draftMapper.js:194`, `GuarantorStep.jsx:49`, default in `types/loanApplication.js` | Read and write `declarationAck` in both mappers. Add a round-trip test: form → request → draft → form. |
| A2 | `employment.duration` ("Employment Duration / Years in Business"), a free-text input | `yearsToMonths(Number(value))`: "3 years" or "6 months" becomes **`null`** with no error, and "1.5" becomes 18. Scoring uses it as `currentJobMonths` (C1, 20% of Character). | `applicationMapper.js:34-38`, `EmploymentStep.jsx:68` | Replace it with two number inputs, **years + months** in the current job or business, both required for every status except `notEmployed`. Send `years×12 + months`. |
| A3 | `residentialAddress.yearsAtResidence`, a required free-text input | "5 years" is sent as `null` (no error). "0.5" is sent as `0.5` to an **integer** API field. Scoring needs **months** (bands 0 / 6 / 12), but prefill computes years × 12, so anyone under a year scores 0. | `AddressFields.jsx:100`, `applicationMapper.js:179`, RATIOS pilot doc "residenceMonths" | Use years + months number inputs. Send whole years to the current API. Ask the backend for `monthsAtCurrentResidence` (B-dep 1). |
| A4 | Applicant declaration (`declaration.acknowledged`, `signedName`, `signedDate`): the text authorises **credit checks** and third-party verification | It's validated but **never sent**. Nothing on the server records the borrower's consent to a CRB check. | `ReviewDeclarationStep.jsx:185-193`; not in `mapApplicationToApplyRequest` or `ApplyLoanRequest` | Send it once the API has the fields (B-dep 2). Until then, record the gap in the final report. Don't drop the step. |
| A5 | `guarantor.gender`, `guarantor.dateOfBirth` (both **required** in the form) | Not mapped. `GuarantorRequest` has no field for them, so the borrower is made to type data that is thrown away. | `loanApplicationSchema.js` guarantor `needed[]`; `GuarantorRequest` | Make them optional and hide them until the API accepts them (B-dep 3). Don't keep collecting them. |
| A6 | `guarantor.employerName` alongside `occupation` | Sent only as a fallback: `occupation \|\| employerName`, so when both are filled the employer is lost. | `applicationMapper.js:146-147` | Send `"<occupation> at <employer>"` into `employmentOrBusiness` until a separate field exists. |
| A7 | `financing.otherProduct` | In the defaults and schema, never mapped. | `types/loanApplication.js`, mapper | Remove it, or append it to `purpose` the way `otherPurpose` is. |
| A8 | `documents.applicantType` (individual or business) | Shown on Review, never sent. | `ReviewDeclarationStep.jsx:175` | Derive it from the employment status and remove the field, or send it (B-dep 4). |
| A9 | Two income inputs: `employment.monthlyIncome` (step 2 top) and `financialPosition.salaryIncome` (step 2 bottom) | They're sent to two API fields that **must hold the same number** ("The client collects one salary input and sends it in both fields"). The mapper prefers `salaryIncome` and falls back to `monthlyIncome`, so the two can differ. The same happens with `otherIncome`. | `EmploymentInfoRequest.averageMonthlyIncome` note; `applicationMapper.js:208-209` | Keep one input for each. Show the read-only copy in the summary and send the same value to both fields. |
| A10 | "Same as residential address" for the work address | Copied only once, when ticked. If the residential address is edited later, the work address goes stale. | `EmploymentStep.jsx:18-26` | Copy on submit when the box is ticked (in the mapper), not in an effect. |

## B. The API already accepts these, but the form never sends them

| # | API field | Why it matters | Fix |
|---|---|---|---|
| B1 | `financialPosition.incomeBasis` (`NET_SALARY` / `UNSPECIFIED`) | Without it, the server can't tell take-home pay from gross. | For `employed`, ask "Is this your take-home pay after deductions?" (Yes = `NET_SALARY`). Never infer it. |
| B2 | `existingLiabilities[].deductedFromReportedNetSalary`, `financialPosition.monthlyLoanRepaymentsAlreadyDeductedFromNetSalary` | An instalment already taken off the payslip is **counted twice** in affordability today: the net salary is lower, and the expense is added again. | For each liability row with `NET_SALARY`: "Is this repayment already deducted from your salary?" Send the flag. Use the summary field only when there are no liability rows. |
| B3 | `personal.street`, `personal.houseNumber` | Location for recovery and site visits. | Optional inputs under Village. |

## C. Credit scoring needs these, and the borrower could have given them in the form

Each item marked **INCOMPLETE** leaves that C without a score until an officer fills it in by hand. The "Weight" column uses rule set KREDIX-RATIOS-3.

| # | RATIOS input | Today | Impact if missing | Add to the form (step) |
|---|---|---|---|---|
| C1 | `householdMembers` + `householdComposition[]` (age band, sex per member) | **Not collected** | **Capacity is INCOMPLETE** without it (pilot doc: "Without a household, Capacity is INCOMPLETE"). Capacity is the largest weight. | Step 2: "Who lives in your household?" Show a count, then one row per person with the API age bands and sex. Include the applicant. |
| C2 | `assets.{cashAndDeposits, land, housing, vehicles, sharesAndOther}` | Not collected | **C2 Capital** can't be scored (debts ÷ assets). | Step 2: "What do you own?" Five optional amount fields with a "None" option. |
| C3 | `income.{commissions, professionalFees, investmentInterest, rent}` | All folded into one "Other income" | Lower detail. The income lines are scored separately. | Step 2: replace "Other income + source" with an income list (type + amount). |
| C4 | `income.spouseIncome` + `spouseIncomeVerifiedWithConsent` | Not collected (marital status is) | Spouse income counts only when it's verified with consent. Without it, married applicants are under-scored. | Step 2, only if `maritalStatus = married`: spouse's monthly income + a consent checkbox. See Decisions. |
| C5 | `borrowedBefore`, `worstDaysPastDue24Months` (self-declared, then checked against CRB) | Only *current* liabilities are asked for | First-time borrower is a risk factor. Officers ask again by phone. | Step 2: "Have you had a loan in the last 24 months?" and "Were you ever more than 30 days late?" Label them as self-declared; the officer confirms against CRB. |
| C6 | Liability type: `liabilities.{personalLoans, overdrafts, otherDebts}` and `expenses.{saccoMfiRepayments, bankRepayments, otherRepayments}` | Liability rows have a lender name only | The scoring split by lender type is done by hand. | Add a "Lender type" select to each liability row: Bank / SACCO or MFI / Mobile loan / Overdraft / Other. |
| C7 | `references` (staff rating), checklist S2_04 "Personal references obtained" | Not collected | The officer has to chase referees. | Step 1 or 3: two referees (name, phone, relationship). Needs a field: B-dep 5. |
| C8 | `business.*` annex (stock, receivables, deposits, equipment, business loans, monthly sales, gross margin, business expenses) | Not collected. Business profit is buried in "Salary / Business income". | For `selfEmployed` / `businessOwner`: Capital and Conditions are incomplete or guessed, and the business section applies when business profit is above 30%. | Step 2, only for business-like statuses: monthly sales, monthly business costs, stock value, money owed to you, equipment value, business loans. |
| C9 | `loanType` (`CONSUMER` / `BUSINESS`) | Not asked. The officer infers it. | It decides whether the business section applies. | Step 3: derived from `purpose`, asked only when ambiguous. See Decisions. |
| C10 | `expenses.vehicle` | Not collected | Small. | Optional line in expenses, or fold it into transport with a hint. |
| C11 | Guarantor finances: `hasOtherLoansOrGuarantees`, `salary`, `businessProfit`, `otherIncome`, expenses, `installmentsGuaranteedForOthers` | Only the guarantor's identity is collected | **C5 Collateral** guarantor half (net income ÷ instalment) can't be scored. | Guarantor section: monthly income, monthly obligations, "Already a guarantor for other loans?" The guarantor enters these through their own confirmation link. See Decisions. Needs B-dep 6. |

**Staff-only inputs: don't put these in the borrower form.** `bureauStatus` (CRB result), `statementActivity` (from statements), `references` rating, `incomeStability`, `sales`/`cashFlow`/`market` ratings, `securityRequired`, `collateralEaseOfSale`, collateral forced-sale value. The form should only collect the **raw facts** the officer rates.

**Guarantor consent note:** today the applicant ticks "I agree to act as guarantor…" on the guarantor's behalf. That isn't the guarantor's consent. Collecting guarantor income makes this worse. The guarantor now confirms by email, or a loan officer records it (see Decisions). Until it exists, label the guarantor finances as "as declared by the applicant".

## Decisions (confirmed 15 Dec 2026)

| Question | Decision |
|---|---|
| Collect spouse income? | **Yes.** Ask only when `maritalStatus = married`. Collect the amount, the source and a separate consent checkbox: "My spouse agrees to share this income and to have it verified." Spouse income counts only when it is verified with consent, so the officer sets `spouseIncomeVerifiedWithConsent` after checking; the applicant's tick is a declaration, not verification. Keep it staff-only and out of borrower notifications and logs (pilot doc, Data handling). |
| Should the guarantor confirm for themselves? | **Yes, by email, never SMS.** The applicant enters the guarantor's details, with an email address when they have one. Kredix emails a one-time link (72 hours to start with; staff can resend), and the guarantor proves it's them with a code sent to the same email. They see the loan amount, term, instalment and the applicant's name (not the applicant's income), confirm their details, enter their own finances and accept or decline themselves. **When the guarantor has no email or doesn't respond, a loan officer records the confirmation and finances** (outcome, how it was confirmed, evidence notes, and that the guarantor accepted the declaration themselves). Confirmation is needed **before the approval decision**; the guarantor confirms again if the approved amount, term or instalment is higher than what they agreed to. The applicant sees the status only. Frontend: `GUARANTOR_SELF_CONFIRM` (email page) and `GUARANTOR_OFFICER_RECORD` (staff form), both off. |
| Business or personal loan (`loanType`)? | **Derive it from the purpose, and ask only when the purpose is ambiguous.** The borrower can always see and change the answer. See the mapping below. |

**`loanType` mapping** (new pure function `loanTypeFromPurpose(purpose)` in `src/utils/applicationConfig.js`, tested):

| Purpose | `loanType` | Borrower sees |
|---|---|---|
| `personalConsumption`, `health`, `education`, `housePurchase` | `CONSUMER` | Pre-set to "Personal". They can change it. |
| `retailTrade`, `manufacturingHandicraft`, `services`, `workingCapital` | `BUSINESS` | Pre-set to "For my business". They can change it. |
| `transport`, `equipment`, `vehicle`, `constructionRenovation`, `land`, `other` | none | Required question: "Will you use this for your business?" (Yes/No) |

Why this option: asking everyone adds a question most people answer from the purpose anyway, and deriving it silently gets vehicles, equipment and land wrong, because they can be either personal or business. Send the value and how it was set (`DERIVED` or `ANSWERED`) so the officer knows how much to trust it; the officer still confirms it in RATIOS. When `loanType = BUSINESS`, or the employment status is self-employed or business owner, show the business-figures section (C8).

**More decisions (15 Dec 2026, after Codex's review):**

- **Existing loans are always listed one by one.** The "report a total instead" option is removed. The monthly repayment total is calculated from the rows and shown read-only, and `monthlyLoanRepaymentsAlreadyDeductedFromNetSalary` is never sent; payroll deductions are recorded per loan. An old draft that used the total comes back with "Yes" ticked and asks for the loans.
- **Three separate consent ticks** (accuracy, third-party verification, credit bureau) replace the single declaration tick. The borrower no longer types a date; the server records the time.
- **Keep three sources apart everywhere:** declared by the applicant, confirmed by a third party (the guarantor), and verified by staff. RATIOS prefill should show officers which one each figure came from.

## D. Order of work

1. **A1–A3, A9, A10:** bug fixes in the mapper and inputs, with tests. No API change.
2. **B1–B3:** send fields the API already accepts.
3. **C1, C2, C5, C6, C9, C3, C8, C10:** new borrower questions. Until the apply API accepts them (B-dep 7), store them in the draft only if the draft accepts unknown sections; otherwise **build them behind a flag that stays off** and list the dependency. Don't send unknown fields to `POST /loans/apply`.
4. Make RATIOS prefill use the new fields once the backend maps them (B-dep 8). No client-side scoring (pilot doc rule 4).
5. Keep the form short:
   - the new sections are conditional (spouse only if married, business only for business statuses, household as a stepper)
   - every amount uses `CurrencyInput` with an **RWF** label
   - each new step shows how many more questions are left.

**Tests to add** (`tests/applicationMapper.test.js` or new):
- the guarantor declaration round-trip
- duration and residence conversion (years + months → months; never `null` for valid input)
- the same value sent to both income fields
- `incomeBasis` only for employed applicants
- the per-liability "already deducted from salary" flag
- the work address copied at submit
- conditional sections excluded when not applicable.

## Backend dependencies

| # | Needed |
|---|---|
| 1 | `monthsAtCurrentResidence` (or a residence start date) on `PersonalInfoRequest` |
| 2 | Consent records on submit (not on draft saves): `declarations.{applicationAccuracy, thirdPartyVerification, creditBureauConsent}` each `{ accepted, version }`, plus `signedName` and `language`. The server adds the applicant ID, application ID and version, the exact wording shown, and the acceptance time in UTC; keep earlier records when wording changes and ask again for material changes. **Compliance approves the wording first.** Frontend: `DECLARATION_RECORDS`, off |
| 3 | Guarantor `gender`, `dateOfBirth`, `employerName` on `GuarantorRequest`, or confirm they aren't needed |
| 4 | `applicantType` is derived by the server from the account's legal identity: `INDIVIDUAL` for personal accounts now, `LEGAL_ENTITY` later. The frontend shows "Individual" and never infers it from employment status |
| 5 | `references[]` (name, phone, relationship) on the application |
| 6 | Guarantor confirmation by **email** (no SMS): invitation email with an expiring one-time link and resend; email code check; a page for the guarantor to confirm or decline and give their finances; an **officer-recorded** confirmation endpoint (`outcome`, `source: OFFICER_RECORDED`, `method` IN_PERSON / FIELD_VISIT / PHONE_CALL / EMAIL_REPLY, `evidenceNotes`, optional `evidenceDocumentId`, `declarationAcceptedByGuarantor`, `finances`); statuses `PENDING`, `VERIFIED`, `CONFIRMED`, `DECLINED`, `EXPIRED`, `CANCELLED`, `RECONFIRMATION_REQUIRED` with `confirmationSource` (`GUARANTOR_EMAIL` / `OFFICER_RECORDED`) on each guarantor; confirmation required before approval |
| 7 | An `additionalInformation` section on apply and draft: `household { members, composition[] }`, `assets`, `incomeLines[]`, `spouseIncome { amount, source, consentDeclared }`, `creditHistory { borrowedBefore, lateOver30Days24Months, worstDaysPastDue24Months }`, `business`, `expenses { vehicle }`, `references[]`. `loanType` + `loanTypeSource` stay in `loanRequest`; `lenderType` stays on each liability |
| 8 | RATIOS prefill reads the fields in 7 (today it fills only employment, job months, liabilities, income, expenses and security) |
