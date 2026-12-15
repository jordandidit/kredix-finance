# Codex brief: borrower portal usability fixes

Source: borrower-role usability audit of the live site (kredixfinance.com), 15 Dec 2026. Every finding was seen in production unless it is marked *(inferred)*.

The general rules in [README.md](README.md) apply here too. The ones that matter most:

- **Frontend only.** Don't change the API or work around it. If a fix needs a backend change, build the frontend part so it works today and starts working fully once the API adds the field. List each such dependency in your final report.
- **Make no write calls to the API.** Local dev talks to **production** (`src/api/config.js`). In the browser, never click Accept, Decline, Acknowledge, Upload, Save, Submit, Mark as read, Update progress check or Refresh status. Test write paths with unit tests and by reading the request payload in the code.
- **Put logic in plain `.js` modules** under `src/utils/` so `node --test tests` can test them. Keep the components thin.
- **Reuse what exists:** `src/utils/displayLabels.js` (`loanStatusLabel(status, 'borrower')`, `enumLabel`), `src/utils/money.js`, `src/utils/borrowerNextAction.js`, `src/utils/offerFacts.js`, `src/utils/kycDisplay.js`, `src/components/portal/ui.jsx`, `src/components/portal/ConfirmDialog.jsx`.
- **No new dependencies.** Use synthetic data in tests: no real names, IDs or phone numbers.
- **Baseline:** 249 tests pass today. All of them must still pass, plus the new ones.
- **Branch:** `feat/ux-audit-borrower`, cut from `feat/ux-audit`. Commit only when asked.

Work in priority order. P0 items are critical, because they involve money or identity.

---

## P0-1. Identity page contradicts itself (`src/pages/Kyc.jsx`, `src/utils/kycDisplay.js`)

**Seen:**
- The headline says **"Verified"** ("You can continue to a financing application").
- A yellow banner on the same page says "Verification is temporarily unavailable. Please try again."
- The status table shows `KYC VERIFIED: Yes` next to `STATUS: FAILED`.
- The verified name on the ID is a **different person** from the account holder.
- The verified date of birth doesn't match the date of birth pre-filled in Apply.
- Raw internals are shown to the borrower: `PROVIDER DIDIT`, `PRODUCT didit_session`, `PERSONA VERIFIED NAME`, and ISO timestamps with microseconds.

**Fix:**
1. Add a pure function `resolveKycView({ user, status, details, profile })` in `kycDisplay.js`. It returns **one** state: `verified | in_progress | failed | mismatch | not_started`. Each state comes with a title, a body, a tone and a primary action.
   - `mismatch`: the verified name doesn't match the profile name (normalise case, whitespace and diacritics, and ignore word order), **or** the verified date of birth doesn't match the profile date of birth. It wins over `verified`.
   - `FAILED` together with `kycVerified: true` is a conflict. Show it as "We need to recheck your identity", not as Verified.
2. Show the "temporarily unavailable" banner only after a failed start or a failed refresh made **in this session**. Never show it on page load when the account is already verified.
3. For `mismatch`, show: "The name on your ID doesn't match your account. Contact Kredix before applying." Remove the "Continue to apply" button. Don't block anything server-side, because that is a backend dependency (see the list at the end).
4. Remove provider names and the session product from the borrower view. Format the dates with `formatDate`. Label fields in plain words ("Name on ID", "Date of birth on ID") and mask everything except the first name.
5. **Tests:** verified, failed, verified+FAILED conflict, name mismatch, DOB mismatch, and name-order-insensitive match.

## P0-2. The borrower can accept the offer without acknowledging it or seeing the agreement (`src/pages/LoanAgreement.jsx`, `src/utils/offerFacts.js`)

**Seen:**
- "Accept agreement" is enabled while key facts still say "Ready to acknowledge". `canAccept` around line 118 doesn't check that the key facts were acknowledged.
- There's no way to open or download the agreement itself. The screen shows only the agreement number, version and "GENERATED".
- The offer shows the rate only as "5% per month".
- Missing from the offer: total interest, an annual equivalent, the first due date, late-payment or penalty terms, and the payout account.
- The borrower-facing copy reads "Do not recalculate interest, installments, fees, or total repayment."

**Fix:**
1. Add `acceptGate({ loan, keyFacts, agreement, agreementOpened })`, returning `{ canAccept, reason }`. Accept stays disabled until (a) the key facts are acknowledged and (b) the agreement has been opened in this session or was opened before. Show `reason` under the disabled button, for example "Acknowledge the key facts first".
2. Add "View agreement" (opens in a new tab), using `src/utils/openAuthenticatedFile.js` if the API exposes the agreement file. If there's no endpoint, render the agreement terms inline from the loan or agreement payload and record the backend dependency.
3. Extend `keyFactsView` with these derived figures. Each must be **computed from server values and labelled as derived**, never shown instead of a server figure:
   - `totalInterest = totalAmountToRepay − approvedPrincipal − totalFees`
   - `annualRateNominal = monthlyRate × 12`
   - first instalment date (from the schedule, if there is one)
   - payout account (from `payoutDetails`, masked)
   - late-payment terms if the payload has them. Otherwise show "See agreement, section …", or leave the line out. Don't invent numbers.
4. Rewrite the copy: "These are the approved terms. Your repayments are fixed at the amounts below."
5. Make the Offer tab header depend on state. Before an offer exists, don't say "Accepting confirms these terms…".
6. Show `AGREEMENT: GENERATED` through `enumLabel` (as "Ready to sign").
7. **Tests:** the gate stays closed before acknowledgement, stays closed before the agreement is opened, and opens when both are done. Check the derived figures against this synthetic case: 350,000 at 5% a month, declining balance, 12 months, gives a 39,489 instalment, a 473,866 total and 123,866 interest.

## P0-3. Balance and schedule shown before payout (`src/pages/LoanDetail.jsx`, `src/utils/loanSnapshot.js`)

**Seen:** an offered loan the borrower hasn't accepted shows `Outstanding RWF 473,866`, `Next payment 14 Jan 2027 · RWF 39,489` and `Paid 0 / 12`. On the same account, the dashboard says "No active loans yet".

**Fix:** in `loanSnapshot`, return outstanding, overdue, days past due, next payment and paid/remaining as empty until the status is disbursed or active. Use `isPostOfferLoan` in `borrowerNextAction.js`, or add an `isDisbursed` helper. Before payout, show "Projected first payment: … (after payout)" if a date exists. Add tests for each status. (The staff-side equivalent is backend dependency #5 in the README.)

## P0-4. Repayment instructions point to details that don't exist (`src/pages/LoanRepayments.jsx`)

**Seen:** the page says "Pay using the bank details Kredix shared with you" and "There is no pay button in the app". No bank details or payment reference appear anywhere in the borrower portal.

**Fix:**
- Add a "How to pay" card. It shows Kredix's collection account(s) from config (for example `src/constants/lending.js`; there's no hard-coded fallback for this yet), and **the borrower's payment reference** (the loan reference, `LN-…`) with a copy button.
- Show the card only once the loan has been paid out.
- If the account config is empty, say "Kredix will send payment details when your loan is paid out", not "the bank details Kredix shared with you".
- Record the collection-account source as a backend or config dependency.

---

## P1-5. "Progress check" exposes underwriting internals (`src/pages/LoanDetail.jsx` around lines 238–299)

**Seen:**
- Borrowers see "Disposable income is zero or negative", "Collateral: Not on file" (on Asset Finance), "Guarantor: Not on file", "Completion 100%" and "Outcome: Reviewed".
- The section subtitle says "while Kredix reviews it" even after the review is done.
- The "Update progress check" button isn't explained.

**Fix:**
- Replace the section with **"What we need from you"**. It lists only open borrower actions: information requests from `BorrowerInformationRequests.jsx`, missing documents and identity issues. If there are none, it says "Nothing needed from you right now."
- Move the income and expense figures under a collapsed "Your application details" section with neutral labels. Drop the scoring warnings from the borrower view.
- Remove the "Update progress check" button, or rename it to "Refresh" with a tooltip saying what it does. It must stay a read-only refresh.

## P1-6. Messages are dead ends (`src/pages/Notifications.jsx`)

**Seen:**
- No message links to its loan.
- "More information required" doesn't say what's needed, and it stays **New** after the later "Loan approved" message.
- There's no "Mark all as read", and six unread items each need their own click.
- The message time (17:30) differs by one hour from the agreement's "Generated 14 Dec 2026, 16:30". *(Inferred: a time-zone mismatch.)*

**Fix:**
- Add a pure function `notificationLink(notification)` that pulls `LN-…` from the payload or text and maps it to the loan route. It should go to `/agreement` for "agreement ready" and to `/documents` for "more information required".
- Show messages whose request has been overtaken by a later status as resolved (greyed out, without the New tag).
- Add "Mark all as read" if the API has a bulk endpoint. Otherwise, add it as a backend dependency, not a client-side loop.
- Make every date go through one formatter in Africa/Kigali time.
- **Tests:** link mapping, and detecting resolved messages.

## P1-7. Status words are inconsistent and raw codes leak through (all borrower pages)

**Seen:**
- The same loan reads "Under review" on Overview and "Pending review" on the Offer and Schedule tabs.
- Other variants: "Reviewed", "Offer ready" / "Your offer is ready".
- Raw codes shown to borrowers: `GENERATED`, `ACTIVE`, `USER`, `FAILED`.

**Fix:**
- Send every borrower-facing status through `loanStatusLabel(status, 'borrower')`, so there's one word per state.
- Make the tab header badge (in `LoanSubnav.jsx` or the page headers) use the same helper as the Overview.
- Add a test asserting that all borrower pages import the helper, or a snapshot test of the label map.

## P1-8. Pre-application looks like a duplicate (`src/components/portal/MyPreApplications.jsx`, `src/pages/Loans.jsx`)

**Seen:** "Sent before you signed up · PA-ABF7237226 · Asset Finance · RWF 500,000" appears next to LN-B84146A2, which has the same product and amount. Nothing explains how the two relate.

**Fix:**
- If a pre-application has turned into a loan, use `src/utils/preAppMatch.js` to hide it, or show "Became LN-…" with a link.
- Otherwise, explain what to do next: "Continue this request" or "Kredix will contact you".

## P1-9. The apply form asks for the same things twice (`src/pages/Apply.jsx`, `src/components/application/steps/EmploymentStep.jsx`, `src/utils/applicationPrefill.js`, `src/schemas/loanApplicationSchema.js`, `src/i18n/application.*.js`)

**Seen:**
- Step 1 asks again for the name, date of birth and ID number that identity verification already holds.
- Step 2 asks for income twice ("Average Monthly Income" and "Salary / Business Income"), other income twice, and existing loans twice (an expense line plus a Yes/No question).
- The form mixes **FRW** and **RWF**.
- Step 2 isn't pre-filled from earlier applications, although step 1 is.
- Nothing warns the borrower that an offer is already waiting.

**Fix:**
1. Pre-fill name, date of birth and ID number from the verified identity details. Show them read-only, with a "Not right? Contact Kredix" note.
2. Bind "Salary / Business Income" to "Average Monthly Income" and "Other Income" to "Other Monthly Income", so each is entered once and shown in the summary.
3. When "Existing Loan Repayments" is above 0, set the Yes/No question to Yes, and the other way round.
4. Use one currency label, RWF, everywhere, including in the Kinyarwanda strings.
5. Pre-fill step 2 from the most recent application (`applicationPrefill.js`).
6. At the top of Apply, if any loan is offered or in progress, show a notice: "You have an offer waiting for LN-…. Review it before starting a new application."
7. **Tests:** the prefill mapping, the income binding, and keeping the existing-loans fields in sync.

## P2-10. Document upload picker (`src/pages/LoanDocuments.jsx`, `src/utils/documentLabels.js`)

**Seen:**
- The picker lists 19 document types and defaults to "National ID / Passport" even when the page says "No missing required documents".
- Some types overlap: "National ID / Passport" vs "National ID — Front/Back", and two kinds of bank statement.
- *(Inferred, for operations, not the frontend:)* one image file is marked **Verified** under six different document types. Pass this to `documentIntegrity.js` and the staff flow. Don't fix it here.

**Fix:**
- Start the picker on "Choose a document type".
- List the missing types first under an optgroup labelled "Requested". Put everything else under "Other".
- Hide the legacy combined ID type when the front and back types are supported.

## P2-11. Profile (`src/pages/Profile.jsx`)

**Seen:**
- The profile shows User ID (a UUID), `Roles: USER`, `Account status: ACTIVE`, and a Username that is just the phone number.
- Address, TIN and gender appear only in edit mode, and the profile address is empty, while Apply pre-fills an address from somewhere else.
- There's a "Refresh" button with no clear purpose.
- The subtitle says "…when editing is available".

**Fix:**
- Hide the User ID, roles and username. Show the account status through `enumLabel`.
- Show every personal field in view mode.
- Pre-fill the edit form's address from the latest application when the profile address is empty, but don't save it automatically.
- Remove "Refresh" and fix the subtitle.

## P2-12. Accessibility

- The employment radio buttons expose camelCase names (`selfEmployed`, `businessOwner`) as their accessible names. Use the visible label instead.
- On My loans, some loan cards open when clicked but show no arrow or link styling. Give every card the same affordance, with a `→` or "View details".

---

## Things to keep (don't regress them)

- The dashboard's single next-action banner, and the "Where you are" stepper.
- The line "Accepting… does not send the money yet".
- Inline validation that scrolls to the first error.
- The leave-page warning when a form has unsaved changes.
- The Kinyarwanda language switch.
- The 404 page and its recovery links.
- The offer arithmetic, which is correct today.

## Backend dependencies (record them, don't work around them)

| # | Needed | Used by |
|---|---|---|
| 1 | Server-side block on applications when the verified identity doesn't match the account; clean up the stored `kycVerified=true` with `FAILED` | P0-1 |
| 2 | An agreement document endpoint (PDF or full text), plus a record of when the borrower opened it | P0-2 |
| 3 | Key-facts payload with the late-payment or penalty terms, first due date and payout account | P0-2 |
| 4 | No outstanding or next-payment values on loans that haven't been paid out | P0-3 |
| 5 | Source for the collection account and payment reference | P0-4 |
| 6 | Notifications carrying `loanId` and an action type; bulk mark-as-read; timestamps in one time zone | P1-6 |
| 7 | Information requests closed automatically when the loan moves past review | P1-6 |

## Final report

List what changed and which files, the tests you added, how you verified each item (read-only browser check: the user signs in, you never type credentials), what you couldn't verify, and which backend dependencies you ran into.
