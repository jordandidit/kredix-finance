# Agent C: navigation, queues and list screens

Read [README.md](README.md) first. Its rules apply, especially **no write actions against the API**.

## Goal

Each role can find its own work from the dashboard and lists. List screens don't mislead, and access limits are explained instead of silently redirecting.

## Files you own

- `src/pages/staff/StaffMonitoring.jsx` (dashboard), `StaffApplications.jsx`, `StaffCreditScoring.jsx`, `StaffCreditScoringDetail.jsx` (route guard only), `StaffPreApplications.jsx`, `StaffDisbursements.jsx`
- `src/components/staff/ApplicationQueueCard.jsx`
- `src/components/portal/PortalShell.jsx` (sidebar and global search)
- `src/components/staff/review/StaffRepaymentPanel.jsx`, `src/components/portal/AmortizationSchedule.jsx` (labels only)
- `src/components/staff/review/InformationRequestsPanel.jsx`
- `src/pages/Login.jsx` (copy only)
- `src/utils/documentLabels.js`
- New: `src/utils/staffQueues.js`, `src/utils/portfolioSummary.js`, plus tests

You use Agent B's formatters (`src/lib/format.js`, `src/utils/displayLabels.js`) but don't edit them; ask B. You don't edit `StaffApplicationDetail.jsx`; send A a handoff patch.

## Steps

### C1. Role queues

**Today:** every role lands on the same company-wide dashboard, and there's no "Awaiting your referral" or "Awaiting committee" view.

`src/utils/staffQueues.js` (pure, tested) → `queueFor(user, loan, { referral })`, following `docs/KREDIX-USER-JOURNEYS.md:404-405`:
- **MD:** PENDING with a recommendation and no current referral, plus READY_TO_DISBURSE.
- **Committee:** PENDING with a current referral.
- **Officer:** PENDING without a recommendation, or with a stale one.

Use permission helpers from `roles.js`, not role names, where possible.

**Data:** the list endpoint may not expose "has current referral" (line 408). Check what the list response includes. If it's missing:
- Fetch `GET …/committee-referral` only for PENDING loans that have a recommendation.
- Cap the number of requests and show "Queue may be incomplete" past the cap.
- List backend dependency 7 in your report.

**UI:**
- A "Your work" card row at the top of the dashboard: count, oldest item age, and a link to a filtered list.
- A matching "My queue" filter on Applications.

### C2. Applications list

- Add columns for received date and age ("3 days").
- Allow sorting by age and amount.
- Merge Status and Assessment into one status with a secondary detail. Production showed "Pending review" next to "Under review".
- Keep the filters, export, and the `?q=` deep link.

### C3. Outstanding figure

The dashboard showed Outstanding RWF 473,866 with Loan book 0 and Active 0. It comes from `summary.totalOutstanding` (`StaffMonitoring.jsx:367`) and appears to include an offer that hasn't been disbursed.

- Check how it's calculated. If it can't be fixed with frontend data, relabel the card "Outstanding (incl. offers not yet disbursed)" and list backend dependency 5.
- If the loan list is already loaded, `src/utils/portfolioSummary.js` can calculate disbursed-only outstanding. **Tests** for that.

### C4. Explain scoring access instead of redirecting

`StaffCreditScoring.jsx:84` and `StaffCreditScoringDetail.jsx:14` silently redirect users without `APPRAISE_LOAN_SECURITY` to the Dashboard. Show an inline "You don't have access to credit scoring. Scores appear in the Decision tab when available to your role." with a link back.

In the scoring list, split into "Needs scoring" and "Scored". Production listed a file that was already scored and recommended as "ready for a score".

### C5. Search and pre-apps

- **Global search** (`PortalShell.jsx:138`) only searches Applications. Add a results dropdown grouped into Applications, Pre-apps and Loan book, using existing list endpoints with the query. Enter still opens Applications.
- **Pre-app to application link.** Production showed the same request as a pre-app (all documents "Missing") and as an application (all "Verified"). Where a pre-app matches an application (same reference link if the API provides one, otherwise same borrower, product and amount), show "Application submitted: open LN-…", and grey out "Send request" with an explanation. Matching logic goes in a pure, tested function.
- **Document checklist for each product.** The Asset Finance pre-app checklist leaves out Asset quotation. Check where the required list comes from. If it's frontend, align it with the application list; if it's backend data, report it.
- **Document-type dropdown** (`documentLabels.js` and the upload selects): merge or hide overlapping entries ("National ID / Passport" vs Front/Back vs "Passport"; "Bank or mobile money statements" vs "Bank statements"). Keep the enum values the API needs, and change only the labels, grouping and order.

### C6. Remove the old information-request panel

`StaffApplicationDetail.jsx:772` renders "Legacy request information" next to the structured requests panel, with developer wording ("create / return / resolve / cancel", "legacy notes-only deferral").
- Rewrite the copy in `InformationRequestsPanel.jsx`.
- Send Agent A a handoff patch removing the old panel.

### C7. Repayments before disbursement

On an OFFERED loan the Repayments tab shows a live-looking schedule and a "Record repayment" panel with "Ask a trust admin…".
- Before disbursement, title the schedule "Projected schedule (not yet disbursed)" and hide the record panel.
- Replace "trust admin" with "an administrator".

### C8. Small fixes

- **Disbursements:** limit the status filter to disbursement-relevant statuses, and make the empty state explain what appears here.
- **Login:** add a line saying staff sign in here too.
- **Search URL:** don't put free-text search terms into the URL when they look like a phone number or ID. Keep reference-number deep links.

## Out of scope

Backend changes, new routes beyond what's listed, and redesigning the dashboard charts.

## Done when

- The MD and committee each see their own queue on the dashboard.
- The Outstanding card is fixed or clearly labelled.
- Scoring access is explained, not redirected.
- Search covers all three record types.
- The old information-request panel removal is handed to A.
- `npm test` and `npm run build` pass.
- Read-only browser check done for officer, MD and committee.
