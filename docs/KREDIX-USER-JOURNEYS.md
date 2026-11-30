# Kredix user journeys: borrower and staff

What each kind of user should be able to do and see in the Kredix apps, from first contact to a closed loan. Written for frontend planning. Last updated **2026-10-27**.

**Source of truth.** Permissions and rules below were checked against the code on `feat/kredix-ratios-01-engine` (role seed in `AuthenticationServiceApplication`, lending controllers and services). For request and response bodies, use:

- `KREDIX-BACKEND-REFERENCE.md`: endpoint tables, enums, errors
- `KREDIX-FRONTEND-INTEGRATION.md`: offer/KFS, acceptance, readiness and disbursement payloads, TypeScript shapes
- `KREDIX-RATIOS-PILOT.md`: RATIOS appraisal screens
- `KREDIX-STAFF-ACCOUNTS.md`: staff provisioning and invite activation

If this doc and the code disagree, the code wins. Tell the backend team.

## Contents

1. [Ground rules for every screen](#1-ground-rules-for-every-screen)
2. [Who the users are](#2-who-the-users-are)
3. [The loan lifecycle at a glance](#3-the-loan-lifecycle-at-a-glance)
4. [Borrower journey](#4-borrower-journey)
5. [Loan officer journey](#5-loan-officer-journey)
6. [Managing director journey](#6-managing-director-journey)
7. [Credit committee journey](#7-credit-committee-journey)
8. [Accountant journey](#8-accountant-journey)
9. [Trust admin journey](#9-trust-admin-journey)
10. [Support agent and platform admin](#10-support-agent-and-platform-admin)
11. [End-to-end hand-offs](#11-end-to-end-hand-offs)
12. [What each role sees on a loan](#12-what-each-role-sees-on-a-loan)
13. [Gaps and questions for the business](#13-gaps-and-questions-for-the-business)

---

## 1. Ground rules for every screen

1. **Gate on permissions, not role names.** Sign-in returns `authorities`. Show a button only if the user has the permission it needs. Admins can change role grants, and one person can hold several roles.
2. **The server decides readiness.** Approval and disbursement return `409` with `blockers[]` when something is missing. Show the blockers as a checklist. Don't reimplement the rules.
3. **Don't calculate money.** Interest, installments, fees, totals, outstanding balances and settlement quotes come from the API.
4. **Rates are per month.** `3.0` means 3% per month.
5. **Approval is not money.** Approval puts the loan in `OFFERED`. Borrower acceptance puts it in `READY_TO_DISBURSE`. Money has moved only at `DISBURSED`, and that is a staff record of a payout made outside Kredix.
6. **Staff and borrower apps are separate surfaces.** Staff routes are under `/api/lending/admin/**`. Never show staff-only data (RATIOS, CRB, assessments, committee records, staff notes) to borrowers.

---

## 2. Who the users are

| User | How they get an account | Main job |
|---|---|---|
| **Borrower** (`USER`) | Registers in the app | Applies, answers requests, accepts the offer, repays |
| **Loan officer** (`LOAN_OFFICER`) | Invited by a trust admin | Reviews the application, verifies documents, appraises, recommends |
| **Managing director** (`MANAGING_DIRECTOR`) | Invited | Refers to committee, confirms guarantees, confirms disbursement |
| **Credit committee** (`CREDIT_COMMITTEE`) | Invited | Records the committee decision, approves or rejects, manages conditions |
| **Accountant** (`ACCOUNTANT`) | Invited | Records bank repayments, views loan financials |
| **Trust admin** (`TRUST_ADMIN`) | First one created at startup, then invited | Staff accounts, users, roles, audit, fraud, freezes |
| **Support agent** (`SUPPORT_AGENT`) | Invited | Read-only support views, tickets |
| **Platform admin** (`PLATFORM_ADMIN`) | Invited | Marketplace / partner integration |

### Seeded lending permissions

| Permission | Borrower | Loan officer | MD | Committee | Accountant |
|---|:-:|:-:|:-:|:-:|:-:|
| `APPLY_LOAN`, `VIEW_OWN_LOANS`, `UPLOAD_LOAN_DOCUMENT`, `ACCEPT_LOAN`, `DECLINE_LOAN`, `REPAY_LOAN` | ✓ | | | | |
| `VIEW_ALL_LOANS` | | ✓ | ✓ | ✓ | |
| `VERIFY_LOAN_DOCUMENT` | | ✓ | | | |
| `APPRAISE_LOAN_SECURITY` (CRB, collateral, guarantors, RATIOS) | | ✓ | | | |
| `RECOMMEND_LOAN` (recommendation, appraisal checklist) | | ✓ | | | |
| `DEFER_LOAN` (information requests, pre-application follow-up and close) | | ✓ | ✓ | | |
| `UPLOAD_STAFF_LOAN_DOCUMENT` (upload for the borrower) | | ✓ | ✓ | ✓ | |
| `REFER_LOAN_TO_COMMITTEE` | | | ✓ | | |
| `CONFIRM_GUARANTEE_EXECUTION` | | | ✓ | | |
| `DISBURSE_LOAN` | | | ✓ | | |
| `RECORD_BANK_REPAYMENT` | | | ✓ | | ✓ |
| `RECORD_COMMITTEE_EVIDENCE`, `APPROVE_LOAN`, `REJECT_LOAN` | | | | ✓ | |
| `VIEW_LOAN_FINANCIALS` | | | | | ✓ |

---

## 3. The loan lifecycle at a glance

```text
 Guest pre-application (optional)
        │ claim after sign-up
        ▼
 Application draft ──submit──► PENDING ◄────────────────┐
                                  │  officer asks        │ borrower (or officer) responds
                                  ▼                      │
                     AWAITING_BORROWER_INFORMATION ──────┘
                                  │
   officer recommends → MD refers → committee records decision
                                  │
              ┌───── approve ─────┴───── reject ─────┐
              ▼                                      ▼
           OFFERED ──decline──► CANCELLED      CANCELLED (finalDecision = DECLINED)
              │  └──no answer in time──► EXPIRED
              │ borrower accepts
              ▼
       READY_TO_DISBURSE   (conditions cleared, MD confirms external payout)
              │
              ▼
          DISBURSED ──► ACTIVE ⇄ OVERDUE ──► DEFAULTED
                           │
                           ▼
                          PAID
```

| Status | Borrower label idea | Who acts next |
|---|---|---|
| `PENDING` | Under review | Loan officer |
| `AWAITING_BORROWER_INFORMATION` | Action needed: we need more information | Borrower (or officer on their behalf) |
| `OFFERED` | Your offer is ready | Borrower |
| `READY_TO_DISBURSE` | Accepted. Waiting for payout | Committee (conditions), MD (payout) |
| `EXPIRED` | Offer expired | Nobody |
| `DISBURSED` / `ACTIVE` | Repaying | Borrower, accountant |
| `OVERDUE` | Payment overdue | Borrower, accountant |
| `DEFAULTED` | Defaulted | Borrower, accountant |
| `PAID` | Paid off | Nobody |
| `CANCELLED` | Declined or cancelled | Nobody |

Take labels and order from `GET /api/lending/loan-statuses`. `APPROVED` exists in the enum but the approval flow never sets it. The offer expires after `offer_expiry_hours` (default 48 hours; configurable).

---

## 4. Borrower journey

Borrower app (mobile and/or web). Every lending call is scoped to the borrower's own loans.

### 4.1 Before an account: guest pre-application (optional)

| Step | What they do | What they see | Call |
|---|---|---|---|
| 1 | Fill a short interest form without an account | Always a neutral "Thanks, check your email" message, whatever was entered | `POST /api/lending/open/pre-applications` (public, rate limited) |
| 2 | Open the emailed claim link | Prompt to sign up or sign in | — |

### 4.2 Account and identity

| Step | What they do | What they see | Call |
|---|---|---|---|
| 1 | Register | Form: first/last name, phone, country, email, password, marketing opt-in | `POST /api/auth/open/register` |
| 2 | Enter the SMS code | Account activated | `POST /api/auth/users/verify-otp`, resend `POST /api/auth/open/resend-activation-otp` |
| 3 | Sign in | MFA or captcha prompt if `requiresAdditionalVerification` is `true` | `POST /api/auth/open/signin` |
| 4 | Verify identity (KYC) | KYC status and a "Verify my ID" action | `GET /api/auth/kyc/status`, `POST /api/auth/kyc/start` (Didit — no body, returns `verificationUrl`) |
| 5 | Claim the guest pre-application, if they made one | Their earlier answers are pre-filled in a new draft | `POST /api/lending/pre-applications/claim` |

Also available: forgot/reset password, transaction PIN set/change/reset, preferences, account deletion. See the backend reference, section 5.

KYC may be required before payout when enforcement is on (`KYC_NOT_VERIFIED` disbursement blocker). Encourage it early.

### 4.3 Apply (resumable draft)

| Step | What they do | What they see | Call |
|---|---|---|---|
| 1 | Start or resume an application | The draft, with `nextStep` | `POST /api/lending/application-drafts`, `GET .../current` |
| 2 | Fill the sections in order | Steps: Personal, Employment, Loan request, Financial position, Liabilities, Collateral and guarantors, Documents, Review and submit | `PATCH /api/lending/application-drafts/{draftId}` (send `version`; on `409 DRAFT_VERSION_CONFLICT` reload) |
| 3 | Attach documents | File list, including files their officer added ("Added by your loan officer (WhatsApp)"). They can remove any draft file | `POST/GET/DELETE .../{draftId}/documents` |
| 4 | Submit | Confirmation and the new loan reference. Submit is safe to retry | `POST .../{draftId}/submit` |
| — | Or discard the draft | — | `DELETE .../{draftId}` |

Product types: `MORTGAGE_FINANCE`, `SALARY_LOAN`, `BUSINESS_LOAN`, `EMERGENCY_LOAN`, `ASSET_FINANCING_LEASING`, `OTHER`. Documents are optional at submit, but missing or unverified required documents block approval later, so show which documents the product normally needs.

Avoid the legacy `POST /api/lending/loans/apply`: a retry creates a second application.

### 4.4 While under review (`PENDING`)

**Can see:** loan status, reference, requested terms, uploaded documents and their status (`UPLOADED` / `VERIFIED` / `REJECTED`), their own assessment, credit score and limit.

**Can do:** upload more documents, download their own documents.

| Call | Purpose |
|---|---|
| `GET /api/lending/loans`, `GET /api/lending/loans/{id}` | My loans, loan detail |
| `POST/GET /api/lending/loans/{loanId}/documents`, `GET .../{documentId}/content` | Documents |
| `GET /api/lending/loans/{loanId}/assessment` | Assessment |
| `GET /api/lending/credit/score`, `GET /api/lending/limits/me` | Score and limit |

**Must not see:** CRB results, collateral/guarantor assessments, RATIOS, officer recommendations, committee records, approval authority.

### 4.5 Information request (`AWAITING_BORROWER_INFORMATION`)

| Step | What they do | What they see | Call |
|---|---|---|---|
| 1 | Open the request | What's asked: items of type `DOCUMENT` or `INFORMATION`, plus the staff message | `GET /api/lending/loans/{loanId}/information-requests` |
| 2 | Upload the requested files | — | `POST /api/lending/loans/{loanId}/documents` |
| 3 | Respond, linking the files and/or writing a message | Loan returns to "Under review" | `POST .../information-requests/{requestId}/response` |

If the officer **returns** the response as insufficient, the request reopens and the borrower is notified again. If the officer responded for them, history shows a `RESPONDED` event with `actorKind: "STAFF"`: "Your loan officer submitted this for you."

### 4.6 Offer (`OFFERED`)

| Step | What they do | What they see | Call |
|---|---|---|---|
| 1 | Open the offer **by choice** | Approved amount, rate per month, tenure, frequency, fees, total payable, Key Facts Statement, expiry time | `GET /api/lending/loans/{loanId}/offer`. **Only when they open it**: this marks the KFS as presented |
| 2 | Read the agreement | Agreement text and version | `GET .../agreement` |
| 3 | Optionally acknowledge the KFS | — | `POST .../key-facts/acknowledge` |
| 4a | Accept | Status becomes "Accepted, waiting for payout" | `POST .../accept` with `agreementVersion` and `termsHash` **copied from the offer** |
| 4b | Or decline | Status becomes Cancelled | `POST .../decline` |

On `409 AGREEMENT_VERSION_MISMATCH`, stop and reload the offer so they review the new terms. Don't auto-retry. Don't prefetch the offer or KFS.

### 4.7 Waiting for payout (`READY_TO_DISBURSE`)

Show "You've accepted. Kredix will send the money to you and let you know." No borrower action. No money has moved.

### 4.8 Repaying (`DISBURSED`, `ACTIVE`, `OVERDUE`, `DEFAULTED`)

**Can see:** repayment schedule, next payment date and amount, outstanding balance, overdue amount and days past due, installments paid/remaining, repayment history, early settlement quote.

**Can do:** pay an installment or settle early.

| Call | Purpose |
|---|---|
| `GET /api/lending/loans/{id}/schedule` | Schedule |
| `GET /api/lending/loans/{id}/repayment-history` | History |
| `GET /api/lending/loans/{loanId}/settlement-quote` | Early settlement amount |
| `POST /api/lending/loans/{id}/repay` | Pay `{ amount, idempotencyKey, settleEarly }`. Generate one `idempotencyKey` per payment attempt and reuse it on retry |

Disbursement does **not** increase the wallet balance. Payments made at a bank are recorded by staff and appear in history.

### 4.9 Closed (`PAID`, `CANCELLED`, `EXPIRED`)

Read-only. On `CANCELLED`, show `declineReason` when present.

### 4.10 Notifications they receive

SMS plus in-app (list: `GET /api/notifications/by-user/{userId}`, mark read: `PATCH /api/notifications/{id}/viewed`): application submitted, more information required (also email), documents added by your loan officer, approved, declined, agreement ready/accepted, disbursed, repayment received/reminder/overdue, paid, defaulted. The frontend never sends notifications.

---

## 5. Loan officer journey

Staff portal. The officer owns the credit work up to the recommendation. They **cannot** approve, reject, refer, disburse or record repayments.

### 5.1 What they see

- **Queue:** all loans (`GET /api/lending/admin/loans`, filters: status, product, assessment outcome, due dates, overdue, defaulted; `informationResponseReceived=true` for responses to review), pre-applications (`GET /api/lending/admin/pre-applications`), portfolio summary (`GET /api/lending/admin/portfolio/summary`).
- **Loan file:** application, documents, assessment, CRB, underwriting, collateral and guarantor assessments, appraisal checklist, RATIOS, reviews, information requests, approval authority, committee referral and decisions, conditions, offer/KFS/agreement (staff reads don't mark KFS presented), schedule, repayment history, disbursement readiness.

### 5.2 What they do

| Stage | Action | Permission | Call |
|---|---|---|---|
| Pre-application | Email the applicant a follow-up (resends the claim link) | `DEFER_LOAN` | `POST /api/lending/admin/pre-applications/{id}/follow-ups` |
| | Attach documents the applicant handed over (`CLAIMED` only) | `UPLOAD_STAFF_LOAN_DOCUMENT` | `POST .../pre-applications/{id}/documents` with `receivedVia` |
| | Close it | `DEFER_LOAN` | `POST .../pre-applications/{id}/close` |
| Documents | Upload for the borrower (scans, WhatsApp, email) | `UPLOAD_STAFF_LOAN_DOCUMENT` | `POST /api/lending/admin/loans/{loanId}/documents` |
| | Verify or reject each document | `VERIFY_LOAN_DOCUMENT` | `PATCH .../documents/{documentId}/status` |
| Credit checks | Record CRB result (`CLEAR`, `FLAGGED`, ...). Entered by staff, not fetched from a bureau | `APPRAISE_LOAN_SECURITY` | `PATCH .../crb` |
| | Check product underwriting (read-only) | `VIEW_ALL_LOANS` | `GET .../underwriting` |
| | Assess each collateral item and guarantor (`ACCEPTED` / `REJECTED`) | `APPRAISE_LOAN_SECURITY` | `PUT .../collateral/{id}/assessment`, `PUT .../guarantors/{id}/assessment` |
| | RATIOS 5 Cs appraisal (pilot, advisory only, `ASSET_FINANCING_LEASING`) | `APPRAISE_LOAN_SECURITY` | `GET .../ratios`, `PUT .../ratios/inputs` |
| | Answer the appraisal checklist (sections 1-7) | `RECOMMEND_LOAN` | `PUT .../appraisal-checklist` |
| More info | Open an information request (loan → `AWAITING_BORROWER_INFORMATION`) | `DEFER_LOAN` | `POST .../information-requests` |
| | Respond for the borrower | `UPLOAD_STAFF_LOAN_DOCUMENT` | `POST .../information-requests/{id}/staff-response` |
| | Resolve, return or cancel the request | `DEFER_LOAN` | `POST .../{id}/resolve` \| `return` \| `cancel` |
| Recommend | `RECOMMEND_APPROVAL` (with amount, rate, tenure, frequency) or `RECOMMEND_DECLINE` | `RECOMMEND_LOAN` | `POST .../recommend` |

### 5.3 Rules the UI should reflect

- A recommendation is **not** a decision. The loan stays `PENDING`.
- After an information request closes, the earlier recommendation is stale (`CREDIT_RECOMMENDATION_STALE`). The officer must recommend again.
- RATIOS output is labelled "System recommendation (advisory)". It never changes the loan.
- The officer may resolve a response they submitted for the borrower. There is no four-eyes rule on that step (deliberate).
- Hand-off: once the officer has recommended, the loan waits for the MD's committee referral.

---

## 6. Managing director journey

The MD moves the file to the committee and owns payout. In the seed the MD **cannot** approve or reject a loan.

### 6.1 What they see

Same loan queue and loan file as the officer (`VIEW_ALL_LOANS`), including disbursement readiness. They can't open the RATIOS tab (needs `APPRAISE_LOAN_SECURITY`).

### 6.2 What they do

| Stage | Action | Permission | Call |
|---|---|---|---|
| Review | Open information requests, follow up or close pre-applications | `DEFER_LOAN` | as for the officer |
| | Upload documents for the borrower | `UPLOAD_STAFF_LOAN_DOCUMENT` | as for the officer |
| Referral | Refer the officer's latest recommendation to the committee. `reviewId` = latest `CREDIT_REVIEW` | `REFER_LOAN_TO_COMMITTEE` | `POST /api/lending/admin/loans/{loanId}/committee-referral` |
| After acceptance | Confirm guarantee execution on a `GUARANTEE_EXECUTION` condition | `CONFIRM_GUARANTEE_EXECUTION` | `POST .../conditions/{conditionId}/confirm-guarantee` |
| Payout | Check readiness | `DISBURSE_LOAN` | `GET .../disbursement-readiness` |
| | **Confirm disbursement** (record a payout already made by bank transfer or mobile money: method, bank, reference, paid-at time, masked account) | `DISBURSE_LOAN` | `POST .../disburse` |
| Servicing | Record a repayment the borrower made at a bank | `RECORD_BANK_REPAYMENT` | `POST .../repay` |

### 6.3 Rules the UI should reflect

- Label the button **Confirm disbursement** or **Record external payout**, never "Send money". Kredix doesn't move the money.
- Enable it only when `readyForCurrentActor` is `true`. If `ready` is `true` but `readyForCurrentActor` is `false`, show "Another staff member must confirm": the person who approved can't disburse (maker-checker, `SEPARATION_OF_DUTIES_VIOLATION`).
- Disbursement can be recorded only once per loan (`DISBURSEMENT_RECORD_EXISTS`).
- A new referral is needed if the officer re-recommends or an information request is opened afterwards (the old referral goes stale).

---

## 7. Credit committee journey

The committee decides offline (in a meeting). In Kredix, a committee user **records** that decision with evidence and then executes it. There is no in-app voting.

### 7.1 What they see

Loan queue and file (`VIEW_ALL_LOANS`): the officer's recommendation, the MD's referral and proposed terms, approval authority, governance decisions, conditions.

### 7.2 What they do

| Stage | Action | Permission | Call |
|---|---|---|---|
| Check | Required authority for this loan | `VIEW_ALL_LOANS` | `GET .../approval-authority` |
| Record | Record the committee decision: `APPROVED` / `APPROVED_WITH_CONDITIONS` / `DECLINED`, decision reference, meeting reference, date, notes, uploaded minutes (`evidenceDocumentId`) | `RECORD_COMMITTEE_EVIDENCE` | `POST .../governance-decisions` |
| Approve | Approve at the referred terms, with conditions if any. Loan → `OFFERED`; schedule, KFS and agreement are generated | `APPROVE_LOAN` | `POST .../approve` |
| Reject | Reject with a required reason. Loan → `CANCELLED`, `finalDecision = DECLINED` | `REJECT_LOAN` | `POST .../reject` |
| Conditions | Add a condition, mark it satisfied, waive it (reason required), or reopen it (`OFFERED` / `READY_TO_DISBURSE` only) | `APPROVE_LOAN` | `POST .../conditions`, `PATCH .../conditions/{id}` |
| Documents | Upload documents (e.g. the minutes used as evidence) | `UPLOAD_STAFF_LOAN_DOCUMENT` | `POST .../documents` |

### 7.3 Rules the UI should reflect

- Order is fixed: officer recommendation → MD referral → committee evidence → approve or reject. Both approve **and reject** need matching committee evidence on the current referral.
- Approval terms must equal the referred terms (`TERMS_MISMATCH` otherwise). Changing terms means a new referral and new evidence. Pre-fill the approve form from the referral and make the terms read-only.
- A decline referral accepts only `DECLINED` evidence (`POSITIVE_RECOMMENDATION_REQUIRED`).
- While an information request is open, approval is blocked but rejection is still allowed.
- Show approval `409` `blockers[]` as a checklist (missing documents, CRB, assessments, recommendation, ...).
- Handle `403 INSUFFICIENT_APPROVAL_AUTHORITY` / `GOVERNANCE_DECISION_REQUIRED` (show `requiredAuthority`) and `409 APPROVAL_AUTHORITY_NOT_CONFIGURED` (a configuration gap, not a UI bug). Don't hardcode amount bands.
- Whoever approves can't later confirm disbursement on that loan.

---

## 8. Accountant journey

The accountant works from financial views. In the seed they **don't** have `VIEW_ALL_LOANS`, so they can't open the loan queue, loan file or documents.

### 8.1 What they see

| View | Call |
|---|---|
| Loan financial summaries (list and per loan) | `GET /api/lending/admin/financials/loans`, `GET .../financials/loans/{loanId}` |
| Upcoming unpaid installments | `GET /api/lending/admin/monitoring/upcoming` |
| Schedule and repayment history of a loan | `GET /api/lending/admin/loans/{id}/schedule`, `GET .../repayment-history` |
| Bank list | `GET /api/lending/banks` |

### 8.2 What they do

| Action | Permission | Call |
|---|---|---|
| Record a repayment made at a bank or by mobile money: amount, method, bank, reference, paid-at time, notes, optional `settleEarly` (amount must equal the quote) | `RECORD_BANK_REPAYMENT` | `POST /api/lending/admin/loans/{loanId}/repay` |

The same bank reference can't be applied twice to a loan. The entry does not debit the borrower's wallet.

---

## 9. Trust admin journey

Platform administration. Not part of the credit decision.

| Area | What they do | Where |
|---|---|---|
| Staff accounts | Invite staff with a role, add roles, resend invites, revoke a role (with reason), see the staff list and activity | `KREDIX-STAFF-ACCOUNTS.md` |
| Users | List and look up users, update or delete users | `/api/auth/users/**` (`VIEW_USERS`, `UPDATE_USER`, `DELETE_USER`) |
| Roles and permissions | Create, edit and delete roles; add or remove permissions | `/api/auth/roles/**` |
| Audit | View audit logs | `GET /api/audit-logs/all` (`VIEW_LOGS`) |
| Money controls | Freeze/unfreeze wallets, restrictions, transaction reversal, debt write-off, disputes, escrow release/refund | `/api/admin/**` (transaction-service) |
| Fraud | Fraud review queue and configuration | `FRAUD_DETECTION_ADMIN_PORTAL.md` |
| Contracts | Publish and activate contract versions | `/api/admin/contracts/**` |

Rules: an admin can't provision their own email, can't turn an existing borrower account into staff (use a work email), and there's a cap on concurrent trust admins (default 5). `update-user-role` rejects staff roles; use provision/revoke.

New lending roles are not granted to `TRUST_ADMIN`. Older databases may still carry legacy lending grants on that role, which is one more reason to gate on `authorities`.

---

## 10. Support agent and platform admin

| Role | Can see | Can do |
|---|---|---|
| `SUPPORT_AGENT` | Users, transactions, escrows, wallets, debts, restrictions, notifications, disputes, logs | Support tickets, apply refund rules, pause escrow timers |
| `PLATFORM_ADMIN` | Transactions, escrows, users, notifications, logs, platform analytics, disputes | Initiate on behalf, escrow rules, refund rules, fraud review |

Neither has lending permissions in the seed. Support can't see loan files. If support should help borrowers with loans, that needs a business decision (section 13).

---

## 11. End-to-end hand-offs

| # | Who | Does | Loan status after | Next |
|---|---|---|---|---|
| 1 | Borrower | Submits the application | `PENDING` | Officer |
| 2 | Officer | Verifies documents, CRB, assessments, checklist, RATIOS (pilot) | `PENDING` | Officer |
| 2a | Officer / MD | Asks for more information (optional, repeatable) | `AWAITING_BORROWER_INFORMATION` | Borrower |
| 2b | Borrower (or officer for them) | Responds | `PENDING` | Officer resolves or returns |
| 3 | Officer | Recommends approval or decline | `PENDING` | MD |
| 4 | MD | Refers to committee | `PENDING` | Committee |
| 5 | Committee | Meets offline, records evidence | `PENDING` | Committee |
| 6a | Committee | Approves (with or without conditions) | `OFFERED` | Borrower |
| 6b | Committee | Rejects | `CANCELLED` | — |
| 7 | Borrower | Opens offer, accepts (or declines / lets it expire) | `READY_TO_DISBURSE` | Committee / MD |
| 8 | Committee / MD | Clears mandatory pre-payout conditions (MD: guarantee execution) | `READY_TO_DISBURSE` | MD |
| 9 | MD (not the approver) | Pays out externally, then confirms disbursement | `DISBURSED` | Borrower |
| 10 | Borrower / accountant / MD | Repayments (app or recorded bank payments) | `ACTIVE` / `OVERDUE` / `DEFAULTED` | — |
| 11 | — | Schedule cleared | `PAID` | — |

### Staff dashboard "my work" queues

Build each from `GET /api/lending/admin/loans` filters plus the user's permissions:

| Role | Queue |
|---|---|
| Officer | `PENDING` without a current recommendation; responses awaiting review (`informationResponseReceived=true`); new pre-applications |
| MD | `PENDING` with a recommendation and no current referral; `READY_TO_DISBURSE` with `readyForCurrentActor` |
| Committee | `PENDING` with a current referral; `OFFERED` / `READY_TO_DISBURSE` with pending conditions |
| Accountant | Upcoming installments; overdue loans (from financials) |

The list endpoint doesn't expose every one of these flags directly (e.g. "has a current referral"). Confirm with the backend team which filters exist before building queues that need extra calls per loan.

---

## 12. What each role sees on a loan

✓ = can view, ✎ = can change, — = hidden.

| Section | Borrower | Officer | MD | Committee | Accountant |
|---|:-:|:-:|:-:|:-:|:-:|
| Application details | ✓ (own) | ✓ | ✓ | ✓ | — |
| Documents | ✓ ✎ upload (own) | ✓ ✎ upload, verify | ✓ ✎ upload | ✓ ✎ upload | — |
| Assessment | ✓ (own) | ✓ | ✓ | ✓ | — |
| CRB | — | ✓ ✎ | ✓ | ✓ | — |
| Underwriting | — | ✓ | ✓ | ✓ | — |
| Collateral / guarantor assessments | — | ✓ ✎ | ✓ | ✓ | — |
| RATIOS appraisal | — | ✓ ✎ | — | — | — |
| Appraisal checklist | — | ✓ ✎ | ✓ | ✓ | — |
| Information requests | ✓ ✎ respond | ✓ ✎ | ✓ ✎ | ✓ ✎ respond for borrower | — |
| Reviews / recommendation | — | ✓ ✎ | ✓ | ✓ | — |
| Committee referral | — | ✓ | ✓ ✎ | ✓ | — |
| Approval authority, governance decisions | — | ✓ | ✓ | ✓ ✎ | — |
| Approve / reject | — | — | — | ✎ | — |
| Offer, KFS, agreement | ✓ ✎ accept/decline | ✓ | ✓ | ✓ | — |
| Conditions | — | ✓ | ✓ ✎ guarantee only | ✓ ✎ | — |
| Disbursement readiness / confirm | — | ✓ | ✓ ✎ | ✓ | — |
| Schedule, repayment history | ✓ (own) | ✓ | ✓ | ✓ | ✓ |
| Record bank repayment | — | — | ✎ | — | ✎ |
| Financial summary | — | — | — | — | ✓ |

Borrowers see their own loan through borrower routes only. Whether borrowers should see their own conditions is not specified; they're hidden today.

---

## 13. Gaps and questions for the business

These are differences between the seeded roles and what a lending team would likely expect. **They are not decided.** Raise them before building around them.

1. **Who clears ordinary conditions?** Satisfying or waiving a condition needs `APPROVE_LOAN`, which only the committee has. The MD can only confirm `GUARANTEE_EXECUTION`. So insurance, registration and similar conditions must be cleared by a committee user. Confirm that's intended.
2. **Accountant can't open loans.** Without `VIEW_ALL_LOANS` the accountant can't see the loan list, file or documents, only financials, schedules and history. Confirm whether they need read access.
3. **MD has no approval route.** The authority model has a `MANAGING_DIRECTOR` level, but in the seed the MD lacks `APPROVE_LOAN`, and approval always needs committee evidence. Confirm that small loans also go to committee.
4. **Support can't see loans.** Support agents have no lending permissions. Decide whether they should get read-only loan access for borrower calls.
5. **Borrower view of conditions.** No borrower endpoint lists conditions. Decide whether borrowers should see what's holding up payout.
6. **No payout or bank rail.** Disbursement and bank repayments are manual records of transfers done outside Kredix. CRB is entered by staff.
7. **Approval authority bands may be unset** in production (`APPROVAL_AUTHORITY_NOT_CONFIGURED`).
8. **Broad access on some non-lending routes** (notifications, home banners, roles by id). Keep them out of borrower UIs. See backend reference section 9.
