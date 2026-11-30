# Kredix system overview — borrower and operations journeys

What Kredix does end to end: marketing → application → credit work → offer → payout → repayment, for **borrowers** and for **staff (operations / admin)**. Written from the current frontend (`src/`) and aligned with product rules in `KREDIX-USER-JOURNEYS.md` and the backend reference docs.

**Last updated:** 2026-10-29

**Related docs**

| Doc | Use for |
|---|---|
| `KREDIX-USER-JOURNEYS.md` | Role permissions, API-oriented journey notes |
| `docs/KREDIX-BACKEND-REFERENCE.md` | Endpoint contracts and enums |
| `docs/KREDIX-RATIOS-PILOT.md` | Advisory 5 Cs credit scoring pilot |
| `docs/KREDIX-STAFF-ACCOUNTS.md` | Staff invite and privileged accounts |

If this overview and the running code disagree, **the code wins**.

---

## Contents

1. [What Kredix is](#1-what-kredix-is)
2. [Ground rules](#2-ground-rules)
3. [Who uses the system](#3-who-uses-the-system)
4. [Surfaces and routes](#4-surfaces-and-routes)
5. [Loan lifecycle](#5-loan-lifecycle)
6. [Borrower journey](#6-borrower-journey)
7. [Staff / operations journey](#7-staff--operations-journey)
8. [Credit scoring (RATIOS pilot)](#8-credit-scoring-ratios-pilot)
9. [End-to-end hand-offs](#9-end-to-end-hand-offs)
10. [What each side must never see](#10-what-each-side-must-never-see)

---

## 1. What Kredix is

Kredix is a **lending operations platform** for Rwanda (RWF). It covers:

- A **public marketing site** that funnels people into “Get started” / apply.
- A **borrower portal** to register, verify identity (KYC), apply for credit, answer information requests, accept or decline offers, and view repayment schedules.
- An **operations console** for staff to review applications, appraise security and credit (including advisory RATIOS scoring), recommend and approve/decline, confirm external bank disbursements, and record bank repayments.
- A **trust-admin area** to invite and manage staff accounts and roles.

Kredix records and governs the credit decision. **It does not move money by itself.** Disbursement and bank repayments are confirmed in the system after they happen outside (bank transfer).

**Products** borrowers can select in the apply UI (mapped to API product types):

| UI product | API `productType` |
|---|---|
| Asset finance / Finance lease | `ASSET_FINANCING_LEASING` |
| Factoring | `BUSINESS_LOAN` |
| Mortgage finance | `MORTGAGE_FINANCE` |
| Money lending | `MONEY_LENDING` |
| Pawnshop / Performance security | `OTHER` |

Other product enums may exist on the server (e.g. salary / emergency); the apply wizard exposes the set above.

---

## 2. Ground rules

1. **Gate UI on permissions (`authorities`), not hard-coded role names.** Roles can be reconfigured; one person can hold several roles.
2. **The server decides readiness.** Approval and disbursement can return `409` with `blockers[]`. Show blockers; do not invent local readiness rules.
3. **Do not calculate money on the client.** Interest, installments, fees, totals, outstanding balances and settlement quotes come from the API. Rates are **per month** (`3.0` = 3% per month).
4. **Approval is not money.** Approval puts the loan in `OFFERED`. Borrower acceptance → `READY_TO_DISBURSE`. Money has moved only when staff confirm disbursement → `DISBURSED` / `ACTIVE`.
5. **Staff and borrower are separate surfaces.** Staff-only data (RATIOS scores, CRB, collateral/guarantor assessments, committee evidence, internal notes) never appears on borrower screens.
6. **Credit scoring is advisory.** RATIOS never approves, declines, or changes loan status by itself.

---

## 3. Who uses the system

| User | How they get an account | Main job in Kredix |
|---|---|---|
| **Borrower** (`USER`) | Self-registers | Apply, KYC, answer requests, accept/decline offer, view schedule |
| **Loan officer** (`LOAN_OFFICER` / legacy `CREDIT_OFFICER`) | Invited by trust admin | Review file, verify docs, appraise security/CRB/RATIOS, recommend, ask for info |
| **Managing director** (`MANAGING_DIRECTOR`) | Invited | Refer to committee, confirm guarantees, confirm disbursement, may record repayments |
| **Credit committee** (`CREDIT_COMMITTEE`) | Invited | Record governance evidence, approve or reject (final decision), manage conditions |
| **Accountant** (`ACCOUNTANT`) | Invited | View loan financials, record bank repayments |
| **Trust admin** (`TRUST_ADMIN` / `ADMIN`) | Seeded / invited | Staff accounts, invites, roles |
| **Support / platform admin** | Invited | Provisioned in staff accounts UI; limited lending console use unless granted lending permissions |

### Permissions that drive the lending UI

| Permission | Typical holder | What it unlocks in the UI |
|---|---|---|
| `APPLY_LOAN`, `VIEW_OWN_LOANS`, `UPLOAD_LOAN_DOCUMENT`, `ACCEPT_LOAN`, `DECLINE_LOAN` | Borrower | Apply, loans portal, docs, offer |
| `VIEW_ALL_LOANS` | Officer, MD, committee | Applications, pre-apps, loan book, application detail |
| `VERIFY_LOAN_DOCUMENT` | Officer | Verify / reject documents |
| `APPRAISE_LOAN_SECURITY` | Officer | CRB, collateral/guarantor appraisal, **Credit scoring** |
| `RECOMMEND_LOAN` | Officer | Credit recommendation |
| `DEFER_LOAN` | Officer, MD | Information requests, pre-app follow-up / close |
| `UPLOAD_STAFF_LOAN_DOCUMENT` | Officer, MD, committee | Upload docs for the borrower / pre-app |
| `REFER_LOAN_TO_COMMITTEE` | MD | Committee referral |
| `CONFIRM_GUARANTEE_EXECUTION` | MD | Confirm guarantee conditions |
| `RECORD_COMMITTEE_EVIDENCE` | Committee | Governance evidence |
| `APPROVE_LOAN`, `REJECT_LOAN` | Committee | Final approve / decline, conditions |
| `DISBURSE_LOAN` | MD | Disbursements queue + confirm payout |
| `VIEW_LOAN_FINANCIALS` | Accountant | Financials pages |
| `RECORD_BANK_REPAYMENT` | MD, accountant | Record repayments |

Staff access to `/staff/**` is gated by `isStaffUser` (lending permissions and/or staff roles). Borrowers land on `/loans` after login; staff land on `/staff/dashboard`.

---

## 4. Surfaces and routes

### Public

| Route | Purpose |
|---|---|
| `/` | Marketing home (hero, solutions, calculator, FAQ, CTAs → `/apply`) |
| `/login`, `/register`, `/verify-otp` | Sign-in, register, activate with OTP |
| `/reset-password` (`/forgot-password` redirects) | Request / complete password reset |
| `/apply` | Guest “Get started” **or** signed-in borrower wizard |
| `/apply/claim?token=…`, `/claim?token=…` | Claim guest pre-application |
| `/staff/activate?token=…` | Accept invite + set password in one call (`activate-privileged-invite` with password) |

### Borrower portal (authenticated borrower)

| Route | Purpose |
|---|---|
| `/loans` | My loans |
| `/loans/:loanId` | Loan overview |
| `/loans/:loanId/documents` | Documents + information requests |
| `/loans/:loanId/agreement` | Offer / KFS / accept / decline |
| `/loans/:loanId/repayments` | Schedule and history (**view-only**) |
| `/kyc` | Didit identity verification (hosted camera / document flow) |
| `/profile` | Profile and address |

Nav: My loans · Apply · Profile · Identity.

### Operations console (authenticated staff)

| Route | Purpose | Typical permission |
|---|---|---|
| `/staff/dashboard` | Portfolio overview and work queues | Any staff |
| `/staff/applications` | Application queue | `VIEW_ALL_LOANS` |
| `/staff/applications/:loanId` | Full loan review file | `VIEW_ALL_LOANS` |
| `/staff/credit-scoring` | RATIOS scoring queue | `APPRAISE_LOAN_SECURITY` |
| `/staff/credit-scoring/:loanId` | Scoring studio | `APPRAISE_LOAN_SECURITY` |
| `/staff/pre-applications` | Guest Get started leads | `VIEW_ALL_LOANS` |
| `/staff/disbursements` | Ready-to-disburse queue | `DISBURSE_LOAN` |
| `/staff/loans` | Loan book / portfolio table | `VIEW_ALL_LOANS` |
| `/staff/financials`, `/staff/financials/:loanId` | Balances, schedule, record repayment | `VIEW_LOAN_FINANCIALS` |
| `/staff/accounts` | Invite and manage staff | Trust admin |
| `/staff/profile` | Staff profile | Any staff |

Header search opens applications (or credit scoring when already on scoring routes) by application ID, phone, or customer name.

Accounts that are both staff and borrower can switch between **Staff console** and **Borrower portal**.

---

## 5. Loan lifecycle

```text
 Guest pre-application (optional)
        │ claim after sign-up / sign-in
        ▼
 Application draft ──submit──► PENDING ◄────────────────┐
                                  │  officer asks        │ borrower (or officer) responds
                                  ▼                      │
                     AWAITING_BORROWER_INFORMATION ──────┘
                                  │
   officer recommends → MD may refer → committee records evidence
                                  │
              ┌───── approve ─────┴───── reject ─────┐
              ▼                                      ▼
           OFFERED ──decline──► CANCELLED      CANCELLED
              │  └──no answer in time──► EXPIRED
              │ borrower accepts
              ▼
       READY_TO_DISBURSE   (conditions cleared; MD confirms bank payout already done)
              │
              ▼
          DISBURSED ──► ACTIVE ⇄ OVERDUE ──► DEFAULTED
                           │
                           ▼
                          PAID
```

| Status | Borrower sees | Who acts next |
|---|---|---|
| `PENDING` | Under review | Loan officer |
| `AWAITING_BORROWER_INFORMATION` | Action needed: more information | Borrower (or officer on their behalf) |
| `OFFERED` | Your offer is ready | Borrower |
| `READY_TO_DISBURSE` | Accepted. Waiting for payout | Committee (conditions), MD (confirm payout) |
| `DISBURSED` / `ACTIVE` | Repaying | Borrower views schedule; staff record bank payments |
| `OVERDUE` / `DEFAULTED` | Payment overdue / Defaulted | Same |
| `PAID` | Paid off | — |
| `CANCELLED` / `EXPIRED` | Declined or cancelled / Offer expired | — |

There is **no lasting `APPROVED` lifecycle status** in the happy path: final approval creates an **offer** (`OFFERED`). Credit decision / recommendation are shown separately from lifecycle status on the staff file.

---

## 6. Borrower journey

### 6.1 Discover Kredix

On `/`, the visitor reads the product story (solutions, how it works, benefits, calculator, FAQ) and uses **Get started** / **Start an application** → `/apply`. Contact CTA uses `mailto:hello@kredix.rw`.

### 6.2 Optional guest “Get started” (pre-application)

If the visitor is **not** signed in, `/apply` shows a short interest form (amount, tenure 1–12 months, product, purpose, employment, income, name, phone, email, consent).

- Kredix creates a **pre-application** (public, rate-limited).
- The UI always shows a neutral “check your email” outcome.
- An email claim link opens `/apply/claim?token=…` (also `/claim`).
- Claiming: create account or sign in, activate with OTP if needed, then claim → continue into the full application with earlier answers available as draft seed.

Staff can later follow up, attach documents (once claimed), or close these leads under **Pre-apps**.

### 6.3 Register, activate, sign in

| Step | What happens |
|---|---|
| Register (`/register`) | Name, phone (E.164), email, password, marketing opt-in → activation OTP path |
| Verify OTP (`/verify-otp`) | Activates the account; often continues to `/apply` or a claim URL |
| Login (`/login`) | Email or phone + password; honors `?next=`; unfinished activation redirects to OTP |
| Reset password | Request code/link → set new password (12–128 characters) |

After login, borrowers go to `/loans` (unless `next` points at a borrower path).

### 6.4 KYC (identity)

`/kyc` starts Didit verification: the app calls `POST /api/auth/kyc/start` (no body), opens Didit's hosted flow, then polls `GET /api/auth/kyc/status`. The browser never uploads ID images to Kredix. Submit of a full application can redirect here when the server requires KYC (`/kyc?next=/apply&reason=kyc-required`). KYC status is also visible to staff on the application **Overview** tab (“Borrower identity”). `UNDER_REVIEW` is not verified.

### 6.5 Full application (signed-in borrower)

Four wizard steps (English / Kinyarwanda):

| Step | Label | Content |
|---|---|---|
| 01 | About you | Personal details and residential address |
| 02 | Work & money | Employment/business, income, expenses, liabilities |
| 03 | Loan & security | Financing request, collateral, guarantor |
| 04 | Docs & review | Required documents, review summary, applicant declaration |

**Persistence**

- Local draft in `localStorage` (24h; files stripped).
- Server application draft (create / patch with version / delete).
- Submit uploads draft documents then submits the draft → loan enters **`PENDING`** with a reference.

**Documents at apply:** personal pack (ID, income proof, bank/mobile-money statement, residence, passport photo); business pack when needed; collateral/guarantor docs when those options are yes. Max 10 MB; PDF/JPG/PNG/GIF.

Disbursement method in the UI is **bank transfer** only.

### 6.6 While under review (`PENDING`)

Borrower can:

- See status, requested terms, assessment summary, document list.
- Upload more documents.
- Open the loan overview and refresh assessment.

They **cannot** see staff CRB, RATIOS, recommendations, or committee material. The offer screen stays empty until staff approval creates an offer.

### 6.7 Information request (`AWAITING_BORROWER_INFORMATION`)

On **Documents**, structured information requests appear when the loan is awaiting info (or requests exist).

1. Read what staff asked for (documents and/or information).
2. Upload files.
3. Submit a response (optional message + selected document IDs).

If the officer returns the response as insufficient, the request reopens. If staff answered for the borrower, history shows that the loan officer submitted on their behalf.

### 6.8 Offer (`OFFERED`)

On **Offer** (`/loans/:loanId/agreement`):

1. Opening the offer loads it from the server (this presents the Key Facts Statement when status is `OFFERED`).
2. Borrower may acknowledge the KFS, then **Accept** (sending `agreementVersion` + `termsHash` from the offer) or **Decline**.
3. On version mismatch, reload and review again — no silent retry.
4. Accept → `READY_TO_DISBURSE`. Decline → `CANCELLED`. No answer in time → `EXPIRED`.

### 6.9 Waiting for payout (`READY_TO_DISBURSE`)

Borrower sees that they have accepted and are waiting for payout. No money has moved in Kredix yet. Staff confirm the external bank transfer later.

### 6.10 Repaying (`DISBURSED`, `ACTIVE`, `OVERDUE`, …)

**Schedule** shows installments and repayment history **read-only**. The borrower UI does **not** take card/wallet payments in-app; bank payments are recorded by staff (accountant / MD) and then appear in history.

### 6.11 Profile

Borrowers maintain name, contact details, TIN, gender, and Rwanda administrative address on `/profile`.

---

## 7. Staff / operations journey

### 7.1 Getting staff access

1. Trust admin opens **Staff accounts** (`/staff/accounts`).
2. Sends an invite: work email, role, reason (`NEW_HIRE`, `ROLE_CHANGE`, `COVER`, or custom), optional details / ticket / access end date.
3. Invitee opens `/staff/activate?token=…` → `activate-privileged-invite` with token + password → signs in to `/staff/dashboard`.
4. Admin can resend pending invites, add/remove roles (with reason), and see recent provisioning activity. Self cannot strip their own roles from the UI.

### 7.2 Dashboard (portfolio overview)

`/staff/dashboard` shows portfolio summary KPIs/charts, upcoming repayments, overdue lists, export, and **role-aware work queues** (links into the right lists), for example:

- Pending reviews / information responses / pre-applications (recommend / defer work).
- Refer to committee.
- Confirm payout → disbursements.
- Committee decisions / open conditions.
- Upcoming installments → financials.

### 7.3 Pre-applications

`/staff/pre-applications` lists guest Get started leads (`RECEIVED` / `CLAIMED` / `CLOSED`).

- **Send follow-up** / **Close** (`DEFER_LOAN`).
- **Attach document** when claimed and a draft exists (`UPLOAD_STAFF_LOAN_DOCUMENT`).

### 7.4 Applications queue

`/staff/applications` — scan by stage:

| Tab | Status focus |
|---|---|
| Inbox | `PENDING` |
| Needs info | `AWAITING_BORROWER_INFORMATION` |
| Offers | `OFFERED` |
| Disburse | `READY_TO_DISBURSE` |
| Live | `ACTIVE` |
| All | — |

Cards/table, search, Excel/PDF export, open file → `/staff/applications/:loanId`.

### 7.5 Application detail (the loan file)

Hero shows customer, product, amounts, assessment/docs summary, and (when permitted) **Open credit scoring**.

Review tabs:

| Tab | What staff do there |
|---|---|
| **Overview** | Snapshot, applicant, financing, employment; borrower KYC status |
| **Financial** | Declared income/expenses/liabilities; system assessment; **manual CRB**; product underwriting (read rules/blockers) |
| **Security** | Declared collateral and guarantors; staff **assessments** (accept/reject) when appraising |
| **Documents** | List, verify/reject, staff upload (WhatsApp/email/in person, etc.) |
| **Review** | Readiness (while pending); **information requests**; credit **recommendation**; decision history; **refer to committee** |
| **Decision** | Conditions; approval authority; governance evidence; **Approve and offer** / **Decline**; offer evidence; schedule |
| **Disbursement** | Shown when ready to disburse or already disbursed — checklist + confirm payout |
| **Repayments** | When the loan is live / paid — schedule and record bank repayment (if permitted) |

#### Typical officer path (pending file)

1. Read Overview + Financial + Security.
2. Verify documents; upload any received offline.
3. Record CRB; appraise collateral/guarantors.
4. Optionally open **Credit scoring**, enter appraisal facts, Save & analyse (advisory).
5. If incomplete → open information request (loan → awaiting borrower info).
6. When ready → **Submit recommendation** (approve or decline recommendation, optional proposed terms).

#### Typical MD / committee path

1. MD may **Refer to committee** after a recommendation exists.
2. Committee records **governance evidence** and manages **conditions**.
3. Committee **Approve and offer** (approved / approved with conditions) or **Decline application**.
4. MD **confirms guarantee** conditions when required.
5. After borrower accepts → MD uses **Disbursements** / Disbursement tab to confirm bank transfer already completed (maker-checker / separation of duties enforced by the server).

#### Disbursement confirmation

Staff enter method (`BANK_TRANSFER`), bank, transaction reference, paid-at, optional notes. Copy in the UI is explicit: **Kredix does not send the money**; staff confirm an external payout. Checklist covers final approval, KFS acknowledged, agreement accepted, schedule available, documents, evidence fields, and separation of duties.

### 7.6 Loan book

`/staff/loans` — portfolio table (often outstanding-focused) with filters; opens the same application detail.

### 7.7 Financials and repayments (staff)

`/staff/financials` lists loan financial summaries and upcoming installments. Detail page shows balances, schedule, history. Users with `RECORD_BANK_REPAYMENT` can **record a bank repayment** (does not debit a Kredix wallet).

Borrowers see the same schedule as view-only; staff are the ones who post bank receipts into the system.

### 7.8 Role snapshots

| Role | Day-to-day in this frontend |
|---|---|
| **Loan officer** | Queues, full review file, docs, CRB, security appraisal, RATIOS, recommend, information requests, pre-apps |
| **Managing director** | Refer to committee, confirm guarantees, disbursements queue, may record repayments |
| **Credit committee** | Decision tab: evidence, conditions, final approve/decline |
| **Accountant** | Financials + record bank repayments |
| **Trust admin** | Staff accounts; may also hold lending roles |

---

## 8. Credit scoring (RATIOS pilot)

Separate operations area: `/staff/credit-scoring` and `/staff/credit-scoring/:loanId`.

| Rule | Detail |
|---|---|
| Who | Staff with `APPRAISE_LOAN_SECURITY` |
| Pilot products | Asset financing/leasing (`Asset Finance`, `Finance Lease`); Mortgage finance; Money Lending |
| When editable | Pilot on **and** loan `PENDING` or `AWAITING_BORROWER_INFORMATION` |
| What officers enter | Appraisal facts across the 5 Cs (character, capital, capacity incl. household composition, conditions, collateral/guarantors) |
| What the server returns | Total score, grade, component scores, recommendation (`RECOMMEND` / `REVIEW` / `INCOMPLETE` / `NOT_RECOMMENDED` / `DENY`), figures, caps, drivers |
| Save & analyse | Saves inputs (PUT); auto-scores when the API returns `latestResult`; optional Re-run via POST evaluate |
| Nature | **Advisory only** — does not change loan status or replace human decision |

After a successful Save & analyse in the studio, appraisal facts are hidden and the UI returns focus to the score board. Failed validation scrolls to the first highlighted field.

Full contract: `docs/KREDIX-RATIOS-PILOT.md`.

---

## 9. End-to-end hand-offs

```text
Visitor
  → Get started / Register / Claim
  → KYC (as required)
  → Full application submit
        ↓
Loan officer
  → Docs, CRB, security, RATIOS (advisory)
  → Information requests ↔ Borrower
  → Recommendation
        ↓
Managing director (optional)
  → Refer to committee
        ↓
Credit committee
  → Evidence, conditions, Approve → OFFERED  or  Decline → CANCELLED
        ↓
Borrower
  → Accept → READY_TO_DISBURSE  or  Decline → CANCELLED
        ↓
Managing director
  → Confirm external bank disbursement → DISBURSED / ACTIVE
        ↓
Accountant / MD
  → Record bank repayments → schedule advances → PAID (or OVERDUE / DEFAULTED)
```

**Important distinctions**

| Concept | Meaning |
|---|---|
| System assessment | Completeness / readiness snapshot (e.g. more info required, ready for review) — **not** approval |
| Officer recommendation | Credit opinion with optional proposed terms |
| Committee / final approval | Creates the **offer** |
| RATIOS recommendation | Advisory grade/risk signal for officers |
| Disbursement confirm | Records that money already left the bank |

---

## 10. What each side must never see

### Borrowers must not see

- RATIOS scores, drivers, caps, or appraisal inputs
- CRB results
- Collateral / guarantor **staff assessments**
- Officer recommendations, committee evidence, approval authority internals
- Staff notes and internal readiness blockers phrased for officers

### Staff must treat as sensitive

- Full KYC payloads and identity images (status/summary only where the UI shows them)
- Offer acceptance hashes and agreement versions (staff reads of offer must not mark KFS as presented to the borrower)
- Separation of duties on disbursement (approver ≠ disbursing actor when the server requires it)

---

## Appendix — primary frontend map

| Area | Main paths |
|---|---|
| Routes | `src/App.jsx` |
| Roles / gates | `src/auth/roles.js`, `BorrowerRoute`, `StaffRoute`, `PortalShell` |
| Status / product labels | `src/constants/lending.js` |
| Apply | `src/pages/Apply.jsx`, `src/components/application/**` |
| Borrower loans | `src/pages/Loan*.jsx`, `BorrowerInformationRequests` |
| Staff review | `src/pages/staff/StaffApplicationDetail.jsx`, `src/components/staff/review/**` |
| Credit scoring | `CreditScoringStudio`, `RatiosAppraisalPanel`, `ratiosForm.js`, `ratiosService.js` |
| Admin lending API | `src/services/adminLendingService.js` |
| Borrower lending API | `src/services/lendingService.js` |
| Auth / KYC / staff invites | `authService.js`, `kycService.js`, `staffAccountsService.js` |

---

*This document describes the product as implemented in the Kredix frontend. Backend-only capabilities (e.g. borrower in-app repay endpoints, notifications APIs) may exist without a full UI yet; where the UI differs, the UI behavior above is authoritative for what users experience today.*
