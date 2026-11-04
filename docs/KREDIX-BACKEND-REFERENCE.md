# Kredix backend reference for the frontend

What the backend exposes to web and mobile clients today, and how to use it. Last updated **2026-10-21**.

**How this was built.** The endpoint tables in section 5 were generated from the controllers and the API Gateway routing in this repository, so they match the code. Where older docs disagree with the code, this document follows the code. The main known disagreement is the roles table in `docs/frontend/KREDIX-FRONTEND-INTEGRATION.md`; see section 3.

**Related docs.** `docs/frontend/KREDIX-FRONTEND-INTEGRATION.md` remains the detailed guide to lending screens: offer/KFS rules, acceptance hashing, TypeScript shapes. Read it alongside this one, except where section 3 says it is out of date.

## Contents

1. [What's new: officers can submit documents for borrowers](#1-whats-new-officers-can-submit-documents-for-borrowers)
2. [How to call the backend](#2-how-to-call-the-backend)
3. [Roles and permissions](#3-roles-and-permissions)
4. [Lending flows](#4-lending-flows)
5. [Endpoint reference](#5-endpoint-reference)
6. [Statuses and enums](#6-statuses-and-enums)
7. [Errors](#7-errors)
8. [Notifications the borrower receives](#8-notifications-the-borrower-receives)
9. [Known gaps and things to confirm](#9-known-gaps-and-things-to-confirm)

---

## 1. What's new: officers can submit documents for borrowers

**Why.** Some borrowers can't upload files or use the response screens themselves. They hand their papers to their loan officer in person, or send them by WhatsApp, email or phone. The officer can now put those files into the system **for** the borrower, and the backend records that the officer did it and how the files arrived.

This works in two places:

| Where the borrower is | What the officer does | Endpoint |
|---|---|---|
| Has a loan with an **open information request** (status `AWAITING_BORROWER_INFORMATION`) | Upload the files, then submit the response for the borrower | `POST /api/lending/admin/loans/{loanId}/information-requests/{requestId}/staff-response` |
| Has a **claimed pre-application** with an application draft | Attach the files to the borrower's draft | `POST /api/lending/admin/pre-applications/{id}/documents` |

Both need the permission **`UPLOAD_STAFF_LOAN_DOCUMENT`**, which loan officers, the managing director and the credit committee have in the seed. Borrower permissions never authorize these routes.

### 1.1 New enum: `DocumentReceivedVia`

How the officer received the material:

```text
IN_PERSON, WHATSAPP, EMAIL, PHONE, OTHER
```

Show it as a required select ("How did you receive this?") on the staff screens below.

### 1.2 Staff flow A: answering an information request for the borrower

**Step 1. Upload each file** (existing route, with one new optional field):

```http
POST /api/lending/admin/loans/{loanId}/documents
Content-Type: multipart/form-data

documentType = PROOF_OF_INCOME        (LoanDocumentType, required)
receivedVia  = WHATSAPP               (DocumentReceivedVia, optional; NEW)
file         = <binary>               (PDF, JPEG, PNG, GIF; max 10 MB)
```

Response: `LoanDocumentResponse` with `origin: "STAFF_EXTERNAL"`, `status: "UPLOADED"`, `uploadedBy: <officer id>`, and the new `receivedVia` field.

**Step 2. Submit the response for the borrower** (NEW):

```http
POST /api/lending/admin/loans/{loanId}/information-requests/{requestId}/staff-response
Content-Type: application/json

{
  "receivedVia": "WHATSAPP",
  "message": "Borrower sent the payslip on WhatsApp",
  "documentIds": ["<id from step 1>", "<another id>"]
}
```

| Field | Rule |
|---|---|
| `receivedVia` | Required |
| `message` | Optional, max 4000 characters |
| `documentIds` | Optional, max 20. Each id must be on this loan, uploaded **after the current request round started**, and not already linked to this request. Allowed: staff uploads (`STAFF_EXTERNAL`) and the borrower's own uploads (`BORROWER_UPLOAD`) |
| Message or documents | At least one is required |

Linking the borrower's own uploads covers a common case: the borrower uploaded files but never pressed "Respond". The officer can finish the response for them. Build the picker from `GET /api/lending/admin/loans/{loanId}/documents`, filtered to files with `uploadedAt` after the request's `roundStartedAt`.

**What happens** (the same as when the borrower responds):

- The request moves `OPEN → RESPONDED`, and the loan moves `AWAITING_BORROWER_INFORMATION → PENDING`.
- The response is an `InformationRequestResponse`. Its newest event has `eventType: "RESPONDED"`, `actorKind: "STAFF"`, `actorId: <officer>`, `receivedVia`, and `documentIds`.
- Documents are **not** verified. They stay `UPLOADED` until someone with `VERIFY_LOAN_DOCUMENT` reviews them.
- The usual review continues: `resolve` or `return`. **The same officer may resolve or return it.** This was a deliberate decision; there is no four-eyes rule on this step.
- The borrower gets an SMS and an in-app notification (section 8).

**Then refetch:** the loan, `GET .../information-requests`, and `GET .../documents`.

**Show the button only when** the loan is `AWAITING_BORROWER_INFORMATION`, the request is `OPEN`, and the user has `UPLOAD_STAFF_LOAN_DOCUMENT`.

### 1.3 Staff flow B: attaching documents to a claimed pre-application

```http
POST /api/lending/admin/pre-applications/{id}/documents
Content-Type: multipart/form-data

documentType = NATIONAL_ID_OR_PASSPORT   (required)
receivedVia  = IN_PERSON                 (required)
file         = <binary>                  (same type and size rules)
```

Response: `LoanApplicationDraftDocumentResponse` (now includes `origin` and `receivedVia`).

| Pre-application state | Result |
|---|---|
| `CLAIMED`, draft not yet submitted | File attached to the applicant's draft as `STAFF_EXTERNAL` |
| `RECEIVED` (applicant hasn't claimed it or created an account yet) | `409 INVALID_STATE`. Ask the applicant to claim first: send a follow-up, which emails a fresh claim link |
| `CLOSED` | `409 INVALID_STATE` |
| Draft already submitted or discarded | `409 DRAFT_NOT_EDITABLE`. Once submitted, upload to the **loan** instead (flow A, step 1) |
| Draft at its document limit | `400 INVALID_ARGUMENT` |

Unclaimed pre-applications deliberately store no files: they have no verified owner. Show the upload control only when `status === "CLAIMED"` and `draftId` is present.

**When the applicant submits the draft**, officer-attached files stay `STAFF_EXTERNAL` on the loan, with the officer as `uploadedBy` and `receivedVia` kept. Earlier builds wrongly labelled every draft file as a borrower upload.

### 1.4 What the borrower sees

- **Draft documents** (`GET /api/lending/application-drafts/{draftId}/documents`, and `documents[]` on the draft) now carry `origin` and `receivedVia`. Label `STAFF_EXTERNAL` files, e.g. "Added by your loan officer (WhatsApp)".
- **The borrower can remove an officer-added draft file** with the normal `DELETE /api/lending/application-drafts/{draftId}/documents/{documentId}`, as with their own uploads. This was a deliberate decision.
- **Loan documents** (`GET /api/lending/loans/{loanId}/documents`) already returned `origin`; they now also return `receivedVia`.
- **Information request history** (`GET /api/lending/loans/{loanId}/information-requests`): a staff-recorded response appears as a `RESPONDED` event with `actorKind: "STAFF"` and `receivedVia`. `actorId` is hidden from borrowers. Show something like "Your loan officer submitted this for you."
- **Notification:** "Documents added by your loan officer", with the loan or pre-application reference and the line "If you did not provide this, please contact Kredix."

### 1.5 Field changes (all additive, nothing removed)

| Type | New field | Values |
|---|---|---|
| `LoanDocumentResponse` | `receivedVia` | `DocumentReceivedVia` or `null` |
| `LoanApplicationDraftDocumentResponse` | `origin` | `BORROWER_UPLOAD` or `STAFF_EXTERNAL` (never null) |
| `LoanApplicationDraftDocumentResponse` | `receivedVia` | `DocumentReceivedVia` or `null` |
| `InformationRequestResponse.events[]` | `receivedVia` | Set only on staff-recorded `RESPONDED` events |

`receivedVia` is `null` on borrower uploads and on files uploaded before this change. A loan document's `origin` can still be `null` on very old rows. Treat that as "unknown", not as either value.

### 1.6 Errors specific to these routes

| HTTP | Code | When |
|---|---|---|
| 400 | `INVALID_ARGUMENT` | `receivedVia` missing on staff-response; empty response; a document from another loan, from before this round, already linked, or of a disallowed origin; draft document limit reached |
| 400 | (Spring default body) | Missing or invalid `receivedVia` / `documentType` **form field** on the multipart routes. This body does not have the usual Kredix shape; show a generic validation message |
| 403 | — | Caller lacks `UPLOAD_STAFF_LOAN_DOCUMENT` |
| 404 | `NOT_FOUND` | Loan, request or pre-application not found |
| 409 | `INFORMATION_REQUEST_INVALID_STATE` | Request is not `OPEN` (e.g. the borrower already responded), or the loan has a final decision |
| 409 | `INFORMATION_REQUEST_CONFLICT` | Another change happened at the same moment. Reload and retry |
| 409 | `INVALID_STATE` | Pre-application not claimed, or closed |
| 409 | `DRAFT_NOT_EDITABLE` | Draft already submitted or discarded |
| 413 | `PAYLOAD_TOO_LARGE` | File over 10 MB |

---

## 2. How to call the backend

### 2.1 Only through the API Gateway

The browser and mobile apps talk **only** to the API Gateway. The gateway forwards each path prefix to one service:

| Path prefix | Service |
|---|---|
| `/api/auth/**`, `/api/marketing/**`, `/api/contracts/**`, `/api/admin/contracts/**` | authentication-service |
| `/api/lending/**` | lending-service |
| `/api/transactions/**`, `/api/escrows/**`, `/api/evidence/**`, `/api/debts/**`, `/api/credits/**`, `/api/wallet/restrictions` (exact), `/api/admin/**` (except `/api/admin/contracts`) | transaction-service |
| `/api/notifications/**` | notification-service |
| `/api/audit-logs/**` | audit-service |

Swagger for authentication, lending and transaction is at `/swagger-ui.html` on the gateway, if it is enabled in that environment.

**Never call these from the frontend.** The gateway blocks them, and any call returns an error:

- anything under `/api/transactions/internal/**` or `/api/auth/internal/**`
- `/api/notifications/send-user-registered`, `send-money-sent`, `send-otp-notification`, `send-forgot-password-message`, `send-forgot-pin-message`, and `/api/notifications/admin/in-app/internal`
- `POST /api/audit-logs/create` (service-to-service only)
- the KYC provider webhooks `/api/auth/webhooks/persona` and `/api/auth/kyc/smile-id/callback`

The frontend never holds internal API keys or provider credentials.

### 2.2 Authentication

Send `Authorization: Bearer <jwtToken>` on every call except the public routes marked **Public** in section 5.

| Step | Call | Notes |
|---|---|---|
| Register | `POST /api/auth/open/register` | `firstname`, `lastname`, `phoneNumber`, `countryCode` (ISO alpha-2, e.g. `RW`), `email`, `password`, `optedIn` |
| Activate | `POST /api/auth/users/verify-otp` | OTP from SMS. Resend: `POST /api/auth/open/resend-activation-otp` |
| Sign in | `POST /api/auth/open/signin` | `{ "emailOrPhoneNumber", "password", "mfaCode"?, "captchaToken"? }` |
| Refresh | `POST /api/auth/open/refresh-token?refreshToken=<token>` | **Query parameter**, not JSON body |
| Who am I | `GET /api/auth/users/current-user` | |

The sign-in response is wrapped (see 2.3). Its `data` contains `jwtToken`, `refreshToken`, `userId`, `roles`, `accountStatus`, `authorities` (permission names) and `requiresAdditionalVerification`. When `requiresAdditionalVerification` is `true`, ask for the extra step (MFA code or captcha) and sign in again.

**Gate the UI on `authorities` (permissions), not role names.** Roles are bundles of permissions and staff can be reconfigured.

The gateway has routes for `/api/auth/open/login`, `/api/auth/open/send-otp` and `/api/auth/open/confirm-account`, but no controller implements them. Don't use them: sign in with `/signin` and activate with `/users/verify-otp`.

**Rate limits.** Sign-in, OTP send/verify, refresh, PIN validation, password/PIN reset, and the guest pre-application form are rate limited at the gateway. Expect `429` and show "Too many attempts, try again shortly".

### 2.3 Response shapes differ by service

| Service | Success body |
|---|---|
| authentication-service | Usually wrapped: `{ "success": true, "message": "...", "data": { ... } }` |
| lending-service | **Not wrapped**: the DTO itself, e.g. `LoanResponse`, `List<LoanDocumentResponse>`, or a Spring `Page` for paged lists |
| transaction-service, notification-service | Check the endpoint; both shapes exist |

Lending errors use one shape (section 7).

### 2.4 Conventions

- Ids are UUID strings. Timestamps are ISO-8601 with offset (`OffsetDateTime`).
- Money is a JSON number in RWF. **Do not recompute** interest, installments, fees, outstanding balances, readiness, authority or `termsHash`. Display what the API returns.
- Paged lending lists take `page` (0-based) and `limit`, and return a Spring `Page` (`content`, `totalElements`, `totalPages`, `number`, `size`). `GET /api/lending/admin/loans` also takes `sortBy`, `order`, `status`, `userId`, `assessmentOutcome`, `productType`, `dueBefore`, `dueAfter`, `overdueOnly` and `defaultedOnly`.
- File uploads are `multipart/form-data` with a `file` part; downloads are authenticated `GET .../content` calls. `downloadUrl` is always `null`; there are no S3 URLs.

---

## 3. Roles and permissions

These are the role → permission sets the backend seeds (`AuthenticationServiceApplication`). Administrators can change role grants at runtime, so always check `authorities` on the token.

### 3.1 Lending roles

| Permission | `USER` (borrower) | `LOAN_OFFICER` | `MANAGING_DIRECTOR` | `CREDIT_COMMITTEE` | `ACCOUNTANT` |
|---|:-:|:-:|:-:|:-:|:-:|
| `APPLY_LOAN`, `VIEW_OWN_LOANS`, `UPLOAD_LOAN_DOCUMENT`, `ACCEPT_LOAN`, `DECLINE_LOAN`, `REPAY_LOAN` | ✓ | | | | |
| `VIEW_ALL_LOANS` | | ✓ | ✓ | ✓ | |
| `VERIFY_LOAN_DOCUMENT` | | ✓ | | | |
| `APPRAISE_LOAN_SECURITY` (CRB, collateral, guarantor) | | ✓ | | | |
| `RECOMMEND_LOAN` (recommend, appraisal checklist) | | ✓ | | | |
| `DEFER_LOAN` (information requests, pre-application follow-up/close) | | ✓ | ✓ | | |
| **`UPLOAD_STAFF_LOAN_DOCUMENT`** (staff uploads, **acting for the borrower**) | | ✓ | ✓ | ✓ | |
| `REFER_LOAN_TO_COMMITTEE` | | | ✓ | | |
| `CONFIRM_GUARANTEE_EXECUTION` | | | ✓ | | |
| `DISBURSE_LOAN` | | | ✓ | | |
| `RECORD_BANK_REPAYMENT` | | | ✓ | | ✓ |
| `RECORD_COMMITTEE_EVIDENCE`, `APPROVE_LOAN`, `REJECT_LOAN` | | | | ✓ | |
| `VIEW_LOAN_FINANCIALS` | | | | | ✓ |

The lending roles are seeded with no users assigned.

**Out of date in the integration guide.** `KREDIX-FRONTEND-INTEGRATION.md` ("Roles and permissions") says document verification needs `APPROVE_LOAN`, and that `CREDIT_OFFICER` holds the lending staff permissions. In code, verification needs `VERIFY_LOAN_DOCUMENT`; CRB, collateral and guarantor need `APPRAISE_LOAN_SECURITY`; and the seeded `CREDIT_OFFICER` role now has only `VIEW_USERS`. Use the table above. `TRUST_ADMIN` may still hold older lending grants on existing databases, but new lending permissions are not added to it.

### 3.2 Other roles (summary)

| Role | What it covers |
|---|---|
| `TRUST_ADMIN` | Users, roles and permissions, API keys, escrow release/refund, dispute resolution, transaction reversal, debt write-off, wallet freeze/unfreeze, restrictions, audit trail, fraud review/config |
| `SUPPORT_AGENT` | Read access to transactions, escrows, wallets, debts, notifications, users and logs; support tickets; dispute view; refund rules; pausing escrow timers |
| `PLATFORM_ADMIN` | Marketplace integration: view transactions, escrows, users and logs; initiate on behalf; escrow rules; analytics; fraud review |

---

## 4. Lending flows

### 4.1 Loan lifecycle

```text
PENDING ──(staff asks for info)──► AWAITING_BORROWER_INFORMATION
   ▲                                   │ borrower responds  OR  officer responds for them (NEW)
   └───────────────────────────────────┘
PENDING ──approve──► OFFERED ──borrower accepts──► READY_TO_DISBURSE ──staff confirms payout──► DISBURSED
                        │                                                                     │
                        └─ decline / expiry → CANCELLED / EXPIRED          ACTIVE ⇄ OVERDUE → DEFAULTED / PAID
PENDING or AWAITING_BORROWER_INFORMATION ──reject──► CANCELLED (finalDecision = DECLINED)
```

Approval sets **`OFFERED`**, not `APPROVED`. `READY_TO_DISBURSE` means the borrower accepted, but no money has moved. Payout is a manual confirmation of a transfer made outside Kredix.

### 4.2 Borrower journey

1. **Optional guest start.** `POST /api/lending/open/pre-applications` (no account). The response is always `202` with a generic message, and an email carries a claim link.
2. **Sign up or sign in**, then `POST /api/lending/pre-applications/claim` with `{ "token": "<from the link>" }`. This seeds the borrower's application draft (`draftSeededSections` says which sections were filled).
3. **Draft.** `POST /api/lending/application-drafts` (create or resume), `GET .../current`, `PATCH .../{draftId}` sections, upload draft documents, follow `nextStep`, then `POST .../{draftId}/submit`. Submit is safe to retry. The legacy `POST /api/lending/loans/apply` is **not** idempotent.
4. **Track** with `GET /api/lending/loans/{id}`. Upload extra files with `POST /api/lending/loans/{loanId}/documents`.
5. **Information requests.** When status is `AWAITING_BORROWER_INFORMATION`, call `GET .../information-requests`. Upload files first, then `POST .../information-requests/{requestId}/response` with `documentIds` and/or a `message`. An officer may instead respond for the borrower (section 1).
6. **Offer.** When `OFFERED`, call `GET .../offer` **only when the borrower opens the offer**; that call marks the KFS as presented. Accept with `POST .../accept`, sending the `agreementVersion` and `termsHash` from the offer, or decline with `POST .../decline`.
7. **Repay.** `GET .../schedule`, `GET .../settlement-quote`, `POST .../repay`, `GET .../repayment-history`.

### 4.3 Staff journey

1. **Queue:** `GET /api/lending/admin/loans`, `GET /api/lending/admin/pre-applications`.
2. **Pre-applications:** send a follow-up email (`POST .../follow-ups`), **attach documents the applicant handed over (NEW)**, or close.
3. **Review:** documents (verify/reject), assessment, CRB, underwriting, collateral/guarantor assessments, appraisal checklist.
4. **Information requests:** open, then return, resolve or cancel. **Record the borrower's response for them (NEW).**
5. **Recommend → committee referral → governance decision → approve or reject.** On `409`, show the `blockers[]` array; don't reimplement the rules.
6. **After acceptance:** conditions, disbursement readiness, confirm disbursement.
7. **Servicing:** record bank repayments, monitoring, financials.

The integration guide's "Staff sequence", "Screen map" and "What to refetch" sections still apply.

---

## 5. Endpoint reference

All paths are gateway paths. In the **Access** column:

- **Public**: no token needed.
- **Signed in**: any valid token. The service may still restrict the result to your own data.
- **Send token; `…`**: the gateway lets the call through without a token, but the service still checks the permission shown. Send the token.
- Otherwise: the exact Spring Security rule. `hasAuthority('X')` means the token's `authorities` must include `X`. A bare permission name such as `REVERSE_TRANSACTION` is checked by transaction-service's `@CheckAuthority`; the token must include it.

### Authentication, users, KYC, roles (`authentication-service`)

**Authentication**

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/open/register` | Public |  |
| GET | `/api/auth/open/account-status/{phoneNumber}` | Signed in |  |
| POST | `/api/auth/open/signin` | Public |  |
| POST | `/api/auth/open/refresh-token` | Public |  |
| POST | `/api/auth/open/resend-activation-otp` | Public |  |
| POST | `/api/auth/open/confirm-delete-account` | Public |  |
| GET | `/api/auth/open/confirm-delete-account` | Public |  |
| POST | `/api/auth/open/activate-privileged-invite` | Public |  |
| GET | `/api/auth/open/activate-privileged-mfa-setup` | Public |  |

**DeletionConfirmPage**

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/auth/open/confirm-delete-account` | Public |  |

**Mfa**

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/mfa/enroll` | Signed in |  |
| POST | `/api/auth/mfa/confirm` | Signed in |  |

**ResetPasswordView**

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/auth/open/reset-password` | Public |  |
| GET | `/api/auth/open/reset-pin` | Public |  |
| GET | `/api/auth/open/activate-privileged` | Signed in |  |

**Beneficiary**

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/auth/users/beneficiaries` | Signed in |  |
| GET | `/api/auth/users/beneficiaries/all` | Signed in |  |
| GET | `/api/auth/users/beneficiaries/{beneficiaryId}` | Signed in |  |
| POST | `/api/auth/users/beneficiaries` | Signed in |  |
| PUT | `/api/auth/users/beneficiaries/{beneficiaryId}` | Signed in |  |
| DELETE | `/api/auth/users/beneficiaries/{beneficiaryId}` | Signed in |  |

**ContractAdmin**

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/admin/contracts` | `hasRole('ADMIN') or hasRole('TRUST_ADMIN')` |  |
| POST | `/api/admin/contracts/{id}/activate` | `hasRole('ADMIN') or hasRole('TRUST_ADMIN')` |  |
| GET | `/api/admin/contracts/types/{type}/versions` | `hasRole('ADMIN') or hasRole('TRUST_ADMIN')` |  |

**UserContract**

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/contracts/user/wallet/active` | Signed in |  |
| POST | `/api/contracts/user/wallet/accept` | Signed in |  |

**Kyc**

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/auth/kyc/details` | Signed in | Get detailed KYC info for the current user |
| GET | `/api/auth/kyc/status` | Signed in | Get current Smile ID / KYC verification status for the authenticated borrower |
| GET | `/api/auth/kyc/status/{userId}` | Signed in | Get KYC status for a user (own record, or staff with VIEW_USERS) |
| POST | `/api/auth/kyc/start` | Signed in | Start Smile ID Document Verification for the authenticated borrower (Rwanda) |
| GET | `/api/auth/kyc/persona-config` | Signed in | Get Persona configuration for client-side SDK (legacy) |

**HomeBanner**

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/marketing/home-banner` | Signed in | Get current home banner |
| POST | `/api/marketing/home-banners` | Signed in | Create a new home banner |

**Permission**

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/auth/permissions/all` | Signed in |  |

**UserPreferences**

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/auth/users/preferences` | Signed in |  |
| PUT | `/api/auth/users/preferences` | Signed in |  |

**PrivilegedAccess**

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/users/portal/privileged/provision` | Signed in |  |
| POST | `/api/auth/users/portal/privileged/requests/{requestId}/approve` | Signed in |  |
| POST | `/api/auth/users/portal/privileged/requests/{requestId}/reject` | Signed in |  |
| POST | `/api/auth/users/portal/privileged/revoke/{userId}/{roleType}` | Signed in |  |
| POST | `/api/auth/users/portal/privileged/invites/resend/{userId}` | Signed in |  |
| GET | `/api/auth/users/portal/privileged/dashboard` | Signed in |  |

**Role**

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/roles/add-new` | Send token; `hasAnyAuthority('CREATE_ROLE')` |  |
| GET | `/api/auth/roles/all` | Send token; `hasAnyAuthority('VIEW_ROLES')` |  |
| GET | `/api/auth/roles/by-id/{id}` | Public |  |
| POST | `/api/auth/roles/add-permissions` | Send token; `hasAnyAuthority('CAN_ADD_PERMISSION_TO_ROLE')` |  |
| POST | `/api/auth/roles/remove-permissions` | Send token; `hasAnyAuthority('CAN_REMOVE_PERMISSION_FROM_ROLE')` |  |
| DELETE | `/api/auth/roles/delete/{id}` | Send token; `hasAnyAuthority('DELETE_ROLE')` |  |
| PUT | `/api/auth/roles/update/{id}` | Send token; `hasAnyAuthority('CREATE_ROLE')` |  |

**ServiceCategory**

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/auth/services` | Signed in |  |

**User**

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/users/forgot-password` | Public |  |
| POST | `/api/auth/users/reset-password` | Public |  |
| POST | `/api/auth/users/reset-password-by-token` | Public |  |
| PUT | `/api/auth/users/change-password` | Signed in |  |
| POST | `/api/auth/users/verify-password` | Signed in |  |
| POST | `/api/auth/users/change-current-password` | Signed in |  |
| POST | `/api/auth/users/forgot-transaction-pin` | Public |  |
| POST | `/api/auth/users/reset-transaction-pin` | Public |  |
| POST | `/api/auth/users/reset-pin-by-token` | Public |  |
| GET | `/api/auth/users/user-info/{phoneNumber}` | Signed in |  |
| GET | `/api/auth/users/user-info/by-id/{userId}` | Signed in |  |
| GET | `/api/auth/users/user-info/by-name/{name}` | Signed in |  |
| GET | `/api/auth/users/user-info/by-email/{email}` | Signed in |  |
| GET | `/api/auth/users/{userId}` | `hasAnyAuthority('VIEW_USERS') or principal.id == #userId` |  |
| GET | `/api/auth/users/current-user` | Signed in |  |
| GET | `/api/auth/users/me/account-closure-eligibility` | Signed in |  |
| GET | `/api/auth/users/check-user-exists/{phoneNumber}` | Signed in |  |
| PUT | `/api/auth/users/update/{userId}` | `hasAnyAuthority('UPDATE_USER') or principal.id == #userId` |  |
| POST | `/api/auth/users/verify-otp` | Public |  |
| GET | `/api/auth/users/all` | `hasAnyAuthority('VIEW_USERS')` |  |
| GET | `/api/auth/users/portal/clients` | `hasAnyAuthority('VIEW_USERS')` |  |
| GET | `/api/auth/users/by-ids` | `hasAnyAuthority('VIEW_USERS')` |  |
| GET | `/api/auth/users/by-phone-numbers` | `hasAnyAuthority('VIEW_USERS')` |  |
| GET | `/api/auth/users/by-permission` | `hasAnyAuthority('VIEW_USERS')` |  |
| POST | `/api/auth/users/set-user-password/{passwordAccessToken}` | Signed in |  |
| POST | `/api/auth/users/create-user-apikey/{phoneNumber}` | `hasAnyAuthority('CAN_CREATE_API_KEY')` |  |
| DELETE | `/api/auth/users/delete-apikey/{apiKey}` | `hasAnyAuthority('CAN_DELETE_API_KEY')` |  |
| GET | `/api/auth/users/get-token-for-apikey/{encodedApiKey}` | Signed in |  |
| GET | `/api/auth/users/{userId}/api-keys` | `hasAnyAuthority('CAN_CREATE_API_KEY','CAN_DELETE_API_KEY') or principal.id == #userId` |  |
| DELETE | `/api/auth/users/{phoneNumber}` | `hasAnyAuthority('DELETE_USER')` |  |
| POST | `/api/auth/users/request-delete-by-email` | Signed in |  |
| DELETE | `/api/auth/users/me` | Signed in |  |
| POST | `/api/auth/users/portal/update-user-role/{userId}` | `hasAnyAuthority('ASSIGN_ROLE_TO_USER')` |  |
| GET | `/api/auth/users/total-users` | `hasAnyAuthority('VIEW_USERS')` |  |
| POST | `/api/auth/users/set-transaction-pin-by-contact` | `hasAnyAuthority('UPDATE_USER')` |  |
| POST | `/api/auth/users/validate-transaction-pin` | Signed in |  |
| POST | `/api/auth/users/set-transaction-pin` | Signed in |  |
| POST | `/api/auth/users/change-transaction-pin` | Signed in |  |

### Lending (`lending-service`)

**BankCatalogue**

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/lending/banks` | `hasAnyAuthority('VIEW_OWN_LOANS', 'VIEW_ALL_LOANS', 'VIEW_LOAN_FINANCIALS')` | List bank options |

**Credit**

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/lending/credit/score` | `hasAuthority('VIEW_OWN_LOANS')` |  |

**LoanAdmin**

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/lending/admin/loans` | `hasAuthority('VIEW_ALL_LOANS')` | List all loans / Kredix application queue (admin) |
| GET | `/api/lending/admin/portfolio/summary` | `hasAuthority('VIEW_ALL_LOANS')` | Portfolio operational summary (DB aggregates) |
| GET | `/api/lending/admin/financials/loans` | `hasAuthority('VIEW_LOAN_FINANCIALS')` | List loan financial summaries |
| GET | `/api/lending/admin/financials/loans/{loanId}` | `hasAuthority('VIEW_LOAN_FINANCIALS')` | Loan financial summary |
| GET | `/api/lending/admin/monitoring/upcoming` | `hasAnyAuthority('VIEW_ALL_LOANS', 'VIEW_LOAN_FINANCIALS')` | Upcoming unpaid installments (today .. today+days) |
| GET | `/api/lending/admin/loans/{id}` | `hasAuthority('VIEW_ALL_LOANS')` | Get loan by ID for staff review (admin) |
| GET | `/api/lending/admin/loans/{loanId}/documents` | `hasAuthority('VIEW_ALL_LOANS')` | List loan documents (admin) |
| POST | `/api/lending/admin/loans/{loanId}/documents` | `hasAuthority('UPLOAD_STAFF_LOAN_DOCUMENT')` | **Changed:** optional `receivedVia`. Upload an externally supplied or scanned loan document (staff) |
| GET | `/api/lending/admin/loans/{loanId}/documents/{documentId}/content` | `hasAuthority('VIEW_ALL_LOANS')` | Download loan document content (admin) |
| PATCH | `/api/lending/admin/loans/{loanId}/documents/{documentId}/status` | `hasAuthority('VERIFY_LOAN_DOCUMENT')` | Update document status (admin) |
| GET | `/api/lending/admin/loans/{loanId}/assessment` | `hasAuthority('VIEW_ALL_LOANS')` | Get loan assessment (admin) |
| PATCH | `/api/lending/admin/loans/{loanId}/crb` | `hasAuthority('APPRAISE_LOAN_SECURITY')` | Record CRB check result (admin) |
| GET | `/api/lending/admin/loans/{loanId}/collateral-assessments` | `hasAuthority('VIEW_ALL_LOANS')` | List collateral assessments (admin) |
| GET | `/api/lending/admin/loans/{loanId}/collateral/{collateralId}/assessment` | `hasAuthority('VIEW_ALL_LOANS')` | Get collateral assessment (admin) |
| PUT | `/api/lending/admin/loans/{loanId}/collateral/{collateralId}/assessment` | `hasAuthority('APPRAISE_LOAN_SECURITY')` | Upsert collateral assessment (admin) |
| GET | `/api/lending/admin/loans/{loanId}/guarantor-assessments` | `hasAuthority('VIEW_ALL_LOANS')` | List guarantor assessments (admin) |
| GET | `/api/lending/admin/loans/{loanId}/guarantors/{guarantorId}/assessment` | `hasAuthority('VIEW_ALL_LOANS')` | Get guarantor assessment (admin) |
| PUT | `/api/lending/admin/loans/{loanId}/guarantors/{guarantorId}/assessment` | `hasAuthority('APPRAISE_LOAN_SECURITY')` | Upsert guarantor assessment (admin) |
| GET | `/api/lending/admin/loans/{loanId}/reviews` | `hasAuthority('VIEW_ALL_LOANS')` | List review history (admin) |
| POST | `/api/lending/admin/loans/{loanId}/request-information` | `hasAuthority('DEFER_LOAN')` | Request more information from borrower (compatibility) |
| POST | `/api/lending/admin/loans/{loanId}/information-requests` | `hasAuthority('DEFER_LOAN')` | Open an information request |
| GET | `/api/lending/admin/loans/{loanId}/information-requests` | `hasAuthority('VIEW_ALL_LOANS')` | List information requests with full history (staff) |
| POST | `/api/lending/admin/loans/{loanId}/information-requests/{requestId}/staff-response` | `hasAuthority('UPLOAD_STAFF_LOAN_DOCUMENT')` | **NEW.** Record the borrower's response on their behalf |
| POST | `/api/lending/admin/loans/{loanId}/information-requests/{requestId}/return` | `hasAuthority('DEFER_LOAN')` | Return a response as insufficient |
| POST | `/api/lending/admin/loans/{loanId}/information-requests/{requestId}/resolve` | `hasAuthority('DEFER_LOAN')` | Resolve a response as sufficient |
| POST | `/api/lending/admin/loans/{loanId}/information-requests/{requestId}/cancel` | `hasAuthority('DEFER_LOAN')` | Cancel an information request |
| GET | `/api/lending/admin/loans/{loanId}/appraisal-checklist` | `hasAuthority('VIEW_ALL_LOANS')` | Get the loan appraisal checklist (staff) |
| GET | `/api/lending/admin/loans/{loanId}/appraisal-checklist/history` | `hasAuthority('VIEW_ALL_LOANS')` | List appraisal checklist answer history (staff) |
| PUT | `/api/lending/admin/loans/{loanId}/appraisal-checklist` | `hasAuthority('RECOMMEND_LOAN')` | Answer appraisal checklist rows (Sections 1-7) |
| POST | `/api/lending/admin/loans/{loanId}/recommend` | `hasAuthority('RECOMMEND_LOAN')` | Credit recommendation (not a final decision) |
| GET | `/api/lending/admin/loans/{id}/schedule` | `hasAnyAuthority('VIEW_ALL_LOANS', 'VIEW_LOAN_FINANCIALS')` | Get repayment schedule (admin) |
| GET | `/api/lending/admin/loans/{id}/repayment-history` | `hasAnyAuthority('VIEW_ALL_LOANS', 'VIEW_LOAN_FINANCIALS')` | Get repayment history (admin) |
| GET | `/api/lending/admin/loans/{loanId}/key-facts` | `hasAuthority('VIEW_ALL_LOANS')` | Get Key Facts Statement (admin) |
| GET | `/api/lending/admin/loans/{loanId}/offer` | `hasAuthority('VIEW_ALL_LOANS')` | Get the approved offer (admin) |
| GET | `/api/lending/admin/loans/{loanId}/agreement` | `hasAuthority('VIEW_ALL_LOANS')` | Get loan agreement (admin) |
| GET | `/api/lending/admin/loans/{loanId}/conditions` | `hasAuthority('VIEW_ALL_LOANS')` | List approval conditions (admin) |
| POST | `/api/lending/admin/loans/{loanId}/conditions` | `hasAuthority('APPROVE_LOAN')` | Create approval condition after approval (admin) |
| PATCH | `/api/lending/admin/loans/{loanId}/conditions/{conditionId}` | `hasAuthority('APPROVE_LOAN')` | Update approval condition (satisfy / waive / reopen) |
| POST | `/api/lending/admin/loans/{loanId}/conditions/{conditionId}/confirm-guarantee` | `hasAuthority('CONFIRM_GUARANTEE_EXECUTION')` | Confirm guarantee execution |
| GET | `/api/lending/admin/loans/{loanId}/disbursement-readiness` | `hasAnyAuthority('VIEW_ALL_LOANS', 'DISBURSE_LOAN')` | Disbursement readiness (admin) |
| POST | `/api/lending/admin/loans/{loanId}/disburse` | `hasAuthority('DISBURSE_LOAN')` | Confirm manual bank disbursement |
| POST | `/api/lending/admin/loans/{loanId}/repay` | `hasAuthority('RECORD_BANK_REPAYMENT')` | Record a bank repayment |
| GET | `/api/lending/admin/loans/{loanId}/underwriting` | `hasAuthority('VIEW_ALL_LOANS')` | Product underwriting evaluation (FIX-05) |
| GET | `/api/lending/admin/loans/{loanId}/approval-authority` | `hasAuthority('VIEW_ALL_LOANS')` | Required approval authority for a loan (FIX-04) |
| POST | `/api/lending/admin/loans/{loanId}/committee-referral` | `hasAuthority('REFER_LOAN_TO_COMMITTEE')` | Refer a loan to the credit committee |
| GET | `/api/lending/admin/loans/{loanId}/committee-referral` | `hasAuthority('VIEW_ALL_LOANS')` | Current or latest committee referral |
| POST | `/api/lending/admin/loans/{loanId}/governance-decisions` | `hasAuthority('RECORD_COMMITTEE_EVIDENCE')` | Record committee evidence |
| GET | `/api/lending/admin/loans/{loanId}/governance-decisions` | `hasAuthority('VIEW_ALL_LOANS')` | List approval / governance decisions for a loan |
| POST | `/api/lending/admin/loans/{id}/approve` | `hasAuthority('APPROVE_LOAN')` | Final approve a loan (PENDING → OFFERED) |
| POST | `/api/lending/admin/loans/{id}/reject` | `hasAuthority('REJECT_LOAN')` | Final decline a loan (PENDING or AWAITING_BORROWER_INFORMATION → CANCELLED / DECLINED) |

**LoanApplicationDraft**

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/lending/application-drafts` | `hasAuthority('APPLY_LOAN')` | Start or resume an application draft |
| GET | `/api/lending/application-drafts/current` | `hasAuthority('APPLY_LOAN')` | Get the active draft |
| GET | `/api/lending/application-drafts/{draftId}` | `hasAuthority('APPLY_LOAN')` | Get a draft |
| PATCH | `/api/lending/application-drafts/{draftId}` | `hasAuthority('APPLY_LOAN')` | Save draft sections |
| DELETE | `/api/lending/application-drafts/{draftId}` | `hasAuthority('APPLY_LOAN')` | Discard a draft |
| POST | `/api/lending/application-drafts/{draftId}/submit` | `hasAuthority('APPLY_LOAN')` | Submit a draft |
| POST | `/api/lending/application-drafts/{draftId}/documents` | `hasAuthority('UPLOAD_LOAN_DOCUMENT')` | Attach a document to a draft |
| GET | `/api/lending/application-drafts/{draftId}/documents` | `hasAuthority('APPLY_LOAN')` | List draft documents |
| GET | `/api/lending/application-drafts/{draftId}/documents/{documentId}/content` | `hasAuthority('APPLY_LOAN')` | Download a draft document |
| DELETE | `/api/lending/application-drafts/{draftId}/documents/{documentId}` | `hasAuthority('UPLOAD_LOAN_DOCUMENT')` | Remove a draft document |

**Loan**

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/lending/loans/apply` | `hasAuthority('APPLY_LOAN')` |  |
| POST | `/api/lending/loans/{loanId}/documents` | `hasAuthority('UPLOAD_LOAN_DOCUMENT')` | Upload loan document |
| GET | `/api/lending/loans/{loanId}/documents` | `hasAuthority('VIEW_OWN_LOANS')` | List loan documents |
| GET | `/api/lending/loans/{loanId}/documents/{documentId}/content` | `hasAuthority('VIEW_OWN_LOANS')` | Download loan document content |
| GET | `/api/lending/loans/{loanId}/assessment` | `hasAuthority('VIEW_OWN_LOANS')` | Get loan assessment |
| POST | `/api/lending/loans/{loanId}/assessment/refresh` | `hasAuthority('UPLOAD_LOAN_DOCUMENT')` | Refresh loan assessment |
| GET | `/api/lending/loans/{loanId}/information-requests` | `hasAuthority('VIEW_OWN_LOANS')` | List information requests on my application |
| POST | `/api/lending/loans/{loanId}/information-requests/{requestId}/response` | `hasAuthority('UPLOAD_LOAN_DOCUMENT')` | Respond to an information request |
| POST | `/api/lending/loans/{id}/repay` | `hasAuthority('REPAY_LOAN')` |  |
| POST | `/api/lending/loans/{id}/accept` | `hasAuthority('ACCEPT_LOAN')` | Accept loan offer / agreement |
| POST | `/api/lending/loans/{id}/decline` | `hasAuthority('DECLINE_LOAN')` | Decline loan offer |
| GET | `/api/lending/loans/{loanId}/key-facts` | `hasAuthority('VIEW_OWN_LOANS')` | Get Key Facts Statement |
| POST | `/api/lending/loans/{loanId}/key-facts/acknowledge` | `hasAuthority('ACCEPT_LOAN')` | Acknowledge Key Facts Statement |
| GET | `/api/lending/loans/{loanId}/offer` | `hasAuthority('VIEW_OWN_LOANS')` | Get the approved offer |
| GET | `/api/lending/loans/{loanId}/agreement` | `hasAuthority('VIEW_OWN_LOANS')` | Get loan agreement |
| GET | `/api/lending/loans` | `hasAuthority('VIEW_OWN_LOANS')` | List my loans |
| GET | `/api/lending/loans/{id}` | `hasAuthority('VIEW_OWN_LOANS')` |  |
| GET | `/api/lending/loans/{id}/schedule` | `hasAuthority('VIEW_OWN_LOANS')` |  |
| GET | `/api/lending/loans/{loanId}/settlement-quote` | `hasAuthority('VIEW_OWN_LOANS')` | Early settlement quote |
| GET | `/api/lending/loans/{id}/repayment-history` | `hasAuthority('VIEW_OWN_LOANS')` | Get repayment history |
| GET | `/api/lending/limits/me` | `hasAuthority('VIEW_OWN_LOANS')` |  |

**LoanPreApplicationAdmin**

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/lending/admin/pre-applications` | `hasAuthority('VIEW_ALL_LOANS')` | List pre-applications |
| GET | `/api/lending/admin/pre-applications/{id}` | `hasAuthority('VIEW_ALL_LOANS')` | Get a pre-application |
| POST | `/api/lending/admin/pre-applications/{id}/follow-ups` | `hasAuthority('DEFER_LOAN')` | Email the applicant missing documents or information |
| POST | `/api/lending/admin/pre-applications/{id}/documents` | `hasAuthority('UPLOAD_STAFF_LOAN_DOCUMENT')` | **NEW.** Attach a document the applicant sent to an officer |
| POST | `/api/lending/admin/pre-applications/{id}/close` | `hasAuthority('DEFER_LOAN')` | Close a pre-application |

**LoanPreApplication**

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/lending/open/pre-applications` | Public | Submit a pre-application without an account |
| POST | `/api/lending/pre-applications/claim` | `hasAuthority('APPLY_LOAN')` | Claim a pre-application |
| GET | `/api/lending/pre-applications` | `hasAuthority('VIEW_OWN_LOANS')` | List my pre-applications |

**LoanStatusCatalogue**

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/lending/loan-statuses` | `hasAnyAuthority('VIEW_OWN_LOANS', 'VIEW_ALL_LOANS', 'VIEW_LOAN_FINANCIALS')` | List loan status labels |

### Wallets, transactions, escrow, debts, admin finance (`transaction-service`)

**AdminCommission**

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/admin/commissions` | `hasAnyAuthority('VIEW_ALL_TRANSACTIONS', 'VIEW_LOGS')` | List commission log entries (paginated) |
| GET | `/api/admin/commissions/revenue` | `hasAnyAuthority('VIEW_ALL_TRANSACTIONS', 'VIEW_LOGS')` | Lifetime or ranged collected commission revenue |
| GET | `/api/admin/commissions/{id}` | `hasAnyAuthority('VIEW_ALL_TRANSACTIONS', 'VIEW_LOGS')` | Get commission log entry by ID |

**Admin**

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/admin/transactions/by-type/{type}` | `hasAnyAuthority('VIEW_TRANSACTIONS')` |  |
| GET | `/api/admin/transactions/all` | `hasAnyAuthority('VIEW_ALL_TRANSACTIONS')` |  |
| GET | `/api/admin/risk/overview` | `hasAnyAuthority('MANAGE_FRAUD_REVIEW', 'ADMIN')` | Get risk and fraud overview KPIs |
| GET | `/api/admin/account-closure/eligibility/{userId}` | `hasAnyAuthority('ROLE_TRUST_ADMIN', 'VIEW_ALL_WALLETS')` |  |
| POST | `/api/admin/account-closure/execute/{userId}` | `hasAnyAuthority('ROLE_TRUST_ADMIN', 'VIEW_ALL_WALLETS')` |  |
| GET | `/api/admin/account-closure/proceeds/claim/{claimReference}` | `hasAnyAuthority('ROLE_TRUST_ADMIN', 'VIEW_ALL_WALLETS')` |  |
| POST | `/api/admin/account-closure/proceeds/{proceedsId}/status` | `hasAnyAuthority('ROLE_TRUST_ADMIN', 'VIEW_ALL_WALLETS')` |  |
| POST | `/api/admin/account-closure/proceeds/{proceedsId}/verify-ownership` | `hasAnyAuthority('ROLE_TRUST_ADMIN', 'VIEW_ALL_WALLETS')` |  |
| POST | `/api/admin/transactions/reverse/{internalReference}` | `REVERSE_TRANSACTION` |  |
| POST | `/api/admin/escrows/release/{id}` | `RELEASE_ESCROW` |  |
| POST | `/api/admin/escrows/refund/{id}` | `REFUND_ESCROW` |  |
| GET | `/api/admin/escrows/all` | `hasAnyAuthority('VIEW_ALL_ESCROWS')` |  |
| GET | `/api/admin/escrows/{id}` | `hasAnyAuthority('VIEW_ESCROWS')` |  |
| GET | `/api/admin/escrows/disputed` | `hasAnyAuthority('VIEW_DISPUTES', 'VIEW_ALL_ESCROWS')` |  |
| POST | `/api/admin/escrows/resolve-dispute/{id}` | `RESOLVE_DISPUTE` |  |
| GET | `/api/admin/transactions/disputed` | `hasAnyAuthority('VIEW_DISPUTES', 'VIEW_ALL_TRANSACTIONS')` |  |
| POST | `/api/admin/transactions/resolve-dispute/{id}` | `RESOLVE_DISPUTE` |  |
| GET | `/api/admin/debts` | `hasAnyAuthority('VIEW_DEBTS')` |  |
| GET | `/api/admin/debts/user/{userId}` | `hasAnyAuthority('VIEW_DEBTS')` |  |
| GET | `/api/admin/debts/user/{userId}/active` | `hasAnyAuthority('VIEW_DEBTS')` |  |
| GET | `/api/admin/debts/{debtId}` | `hasAnyAuthority('VIEW_DEBTS')` |  |
| POST | `/api/admin/debts/{debtId}/write-off` | `WRITE_OFF_DEBT` |  |
| POST | `/api/admin/debts/{debtId}/write-off-high-amount` | `WRITE_OFF_DEBT_HIGH` |  |
| POST | `/api/admin/debts/{debtId}/payment` | `MANAGE_DEBTS` |  |
| GET | `/api/admin/debts/aging-report` | `hasAnyAuthority('VIEW_DEBTS')` |  |
| GET | `/api/admin/restrictions/wallets/{walletId}` | `hasAnyAuthority('VIEW_RESTRICTIONS')` |  |
| POST | `/api/admin/restrictions/wallets/{walletId}/tier` | `MANAGE_RESTRICTIONS` |  |
| POST | `/api/admin/restrictions/wallets/{walletId}/temporary-lift` | `MANAGE_RESTRICTIONS` |  |
| POST | `/api/admin/restrictions/wallets/{walletId}/clear` | `MANAGE_RESTRICTIONS` |  |
| POST | `/api/admin/restrictions/wallets/{walletId}/update-tier` | `MANAGE_RESTRICTIONS` |  |
| POST | `/api/admin/wallets/{walletId}/freeze` | `FREEZE_ACCOUNT` |  |
| POST | `/api/admin/wallets/{walletId}/unfreeze` | `UNFREEZE_ACCOUNT` |  |
| POST | `/api/admin/escrows/{id}/override-decision` | `OVERRIDE_DISPUTE_DECISION` |  |
| POST | `/api/admin/escrows/{id}/pause-timer` | `PAUSE_ESCROW_TIMER` |  |
| POST | `/api/admin/escrows/{id}/resume-timer` | `PAUSE_ESCROW_TIMER` |  |

**Debt**

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/debts` | Signed in |  |
| GET | `/api/debts/active` | Signed in |  |
| GET | `/api/debts/{debtId}` | Signed in |  |
| POST | `/api/debts/{debtId}/pay` | Signed in |  |
| POST | `/api/debts/{debtId}/dispute` | Signed in |  |
| GET | `/api/wallet/restrictions` | Signed in |  |
| GET | `/api/debts/summary` | Signed in |  |
| GET | `/api/credits/received` | Signed in |  |

**DebtRestrictionRule**

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/admin/restrictions/rules` | `hasAnyAuthority('VIEW_RESTRICTIONS')` |  |
| GET | `/api/admin/restrictions/rules/{id}` | `hasAnyAuthority('VIEW_RESTRICTIONS')` |  |
| GET | `/api/admin/restrictions/rules/tier/{tier}` | `hasAnyAuthority('VIEW_RESTRICTIONS')` |  |
| POST | `/api/admin/restrictions/rules` | `hasAnyAuthority('MANAGE_RESTRICTIONS')` |  |
| PUT | `/api/admin/restrictions/rules/{id}` | `hasAnyAuthority('MANAGE_RESTRICTIONS')` |  |
| DELETE | `/api/admin/restrictions/rules/{id}` | `hasAnyAuthority('MANAGE_RESTRICTIONS')` |  |
| POST | `/api/admin/restrictions/rules/{id}/enable` | `hasAnyAuthority('MANAGE_RESTRICTIONS')` |  |
| POST | `/api/admin/restrictions/rules/{id}/disable` | `hasAnyAuthority('MANAGE_RESTRICTIONS')` |  |

**Escrow**

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/escrows/create` | `@userContractGuard.hasAcceptedUserWalletContract(authentication)` |  |
| GET | `/api/escrows/my-escrows/list` | Signed in |  |
| GET | `/api/escrows/by-internal-reference/{internalReference}` | Signed in |  |
| GET | `/api/escrows/{id}` | Signed in |  |
| POST | `/api/escrows/approve/{id}` | Signed in |  |
| POST | `/api/escrows/cancel/{id}` | Signed in |  |
| POST | `/api/escrows/decline/{id}` | Signed in |  |
| POST | `/api/escrows/refund/{id}` | Signed in |  |
| POST | `/api/escrows/dispute/{id}` | Signed in |  |

**Evidence**

| Method | Path | Access | Purpose |
|---|---|---|---|
| PUT | `/api/evidence` | Signed in |  |
| GET | `/api/evidence/download-url` | Signed in |  |

**FraudConfig**

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/admin/fraud-config` | `hasAnyAuthority('MANAGE_FRAUD_CONFIG', 'ADMIN')` |  |
| GET | `/api/admin/fraud-config/{key}` | `hasAnyAuthority('MANAGE_FRAUD_CONFIG', 'ADMIN')` |  |
| PUT | `/api/admin/fraud-config/{key}` | `hasAnyAuthority('MANAGE_FRAUD_CONFIG', 'ADMIN')` |  |
| POST | `/api/admin/fraud-config/cache/evict` | `hasAnyAuthority('MANAGE_FRAUD_CONFIG', 'ADMIN')` |  |
| GET | `/api/admin/fraud-config/effective` | `hasAnyAuthority('MANAGE_FRAUD_CONFIG', 'ADMIN')` |  |

**FraudReview**

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/transactions/fraud-review` | `hasAnyAuthority('MANAGE_FRAUD_REVIEW', 'ADMIN')` |  |
| GET | `/api/transactions/fraud-review/stats` | `hasAnyAuthority('MANAGE_FRAUD_REVIEW', 'ADMIN')` |  |
| GET | `/api/transactions/fraud-review/{transactionId}` | `hasAnyAuthority('MANAGE_FRAUD_REVIEW', 'ADMIN')` |  |
| POST | `/api/transactions/fraud-review/{transactionId}/approve` | `hasAnyAuthority('MANAGE_FRAUD_REVIEW', 'ADMIN')` |  |
| POST | `/api/transactions/fraud-review/{transactionId}/reject` | `hasAnyAuthority('MANAGE_FRAUD_REVIEW', 'ADMIN')` |  |
| GET | `/api/transactions/fraud-review/history` | `hasAnyAuthority('MANAGE_FRAUD_REVIEW', 'ADMIN')` |  |

**PaymentPreferences**

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/transactions/users/payment-preferences` | Signed in |  |
| PUT | `/api/transactions/users/payment-preferences` | Signed in |  |

**SystemSettings**

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/admin/system-settings` | `hasAnyAuthority('VIEW_LOGS', 'CREATE_LOGS')` |  |
| GET | `/api/admin/system-settings/{key}` | `hasAnyAuthority('VIEW_LOGS', 'CREATE_LOGS')` |  |
| POST | `/api/admin/system-settings` | `hasAnyAuthority('CREATE_LOGS')` |  |
| PUT | `/api/admin/system-settings/{key}` | `hasAnyAuthority('CREATE_LOGS')` |  |
| DELETE | `/api/admin/system-settings/{key}` | `hasAnyAuthority('DELETE_USER')` |  |

**Transaction**

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/transactions/accounts` | `@userContractGuard.hasAcceptedUserWalletContract(authentication)` |  |
| POST | `/api/transactions/transfer` | `@userContractGuard.hasAcceptedUserWalletContract(authentication)` |  |
| POST | `/api/transactions/receive` | Signed in |  |
| GET | `/api/transactions/{transactionId}` | `hasAnyRole('ADMIN','TRUST_ADMIN','PLATFORM_ADMIN') or @ownershipGuard.canAccessTransactionById(#transactionId, authentication)` |  |
| GET | `/api/transactions/by-internal-reference/{internalReference}` | `hasAnyRole('ADMIN','TRUST_ADMIN','PLATFORM_ADMIN') or @ownershipGuard.canAccessTransactionByRef(#internalReference, authentication)` |  |
| GET | `/api/transactions/by-user/{userId}` | `hasAnyRole('ADMIN','TRUST_ADMIN','PLATFORM_ADMIN') or (hasAnyAuthority('VIEW_TRANSACTIONS') and principal.id.toString() == #userId.toString())` |  |
| GET | `/api/transactions/by-user/{userId}/{type}` | `hasAnyRole('ADMIN','TRUST_ADMIN','PLATFORM_ADMIN') or (hasAnyAuthority('VIEW_TRANSACTIONS') and principal.id.toString() == #userId.toString())` |  |
| POST | `/api/transactions/dispute/{transactionId}` | `hasAnyRole('ADMIN','TRUST_ADMIN','PLATFORM_ADMIN') or @ownershipGuard.canAccessTransactionById(#transactionId, authentication)` |  |

**Wallet**

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/transactions/wallets/{walletIdentifier}` | `hasAnyRole('ADMIN','TRUST_ADMIN','PLATFORM_ADMIN') or (hasAnyAuthority('VIEW_WALLETS') and @ownershipGuard.canAccessWalletByIdentifier(#walletIdentifier, authentication))` |  |
| GET | `/api/transactions/wallets/by-wallet-number/{walletNumber}` | `hasAnyRole('ADMIN','TRUST_ADMIN','PLATFORM_ADMIN') or (hasAnyAuthority('VIEW_WALLETS') and @ownershipGuard.canAccessWalletByNumber(#walletNumber, authentication))` |  |
| GET | `/api/transactions/wallets/by-user/{userId}` | `hasAnyRole('ADMIN','TRUST_ADMIN','PLATFORM_ADMIN') or hasAnyAuthority('VIEW_WALLETS')` |  |
| GET | `/api/transactions/wallets/all` | `hasAnyAuthority('VIEW_ALL_WALLETS')` |  |
| POST | `/api/transactions/wallets/validate-pin` | Signed in |  |

### Notifications (`notification-service`)

**InAppNotification**

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/notifications/in-app` | Signed in |  |

**Notification**

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/notifications/by-user/{userId}` | Signed in |  |
| GET | `/api/notifications/all` | `hasAnyAuthority('VIEW_ALL_NOTIFICATIONS') or hasAnyRole('TRUST_ADMIN', 'PLATFORM_ADMIN', 'SUPPORT_AGENT')` |  |
| GET | `/api/notifications/{notificationId}` | Signed in |  |
| DELETE | `/api/notifications/{notificationId}` | Signed in |  |
| DELETE | `/api/notifications/by-user/{userId}` | Signed in |  |
| PATCH | `/api/notifications/{notificationId}/viewed` | Signed in |  |

### Audit logs (`audit-service`)

**AuditLog**

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/audit-logs/all` | `hasAuthority('VIEW_LOGS')` |  |
| DELETE | `/api/audit-logs/delete/{id}` | `hasAuthority('VIEW_LOGS')` |  |
| DELETE | `/api/audit-logs/delete` | `hasAuthority('VIEW_LOGS')` |  |

---

## 6. Statuses and enums

Labels and display order for loan statuses come from `GET /api/lending/loan-statuses`. Use those rather than hardcoding labels.

### 6.1 Loan status

| Status | Meaning | Borrower | Staff |
|---|---|---|---|
| `PENDING` | Application and credit work | Track, upload documents | Review, assess, recommend, approve |
| `AWAITING_BORROWER_INFORMATION` | Staff asked for information; not answered yet | Show the request and respond | Wait, **respond for the borrower (NEW)**, cancel, or reject |
| `APPROVED` | Exists in the enum but is not set by the approval flow | — | Use `OFFERED` |
| `OFFERED` | Terms, KFS and agreement exist | Open offer, accept or decline | Don't disburse |
| `READY_TO_DISBURSE` | Accepted; no money sent | Waiting for payout | Conditions, readiness, confirm payout |
| `EXPIRED` | Offer lapsed | Offer unavailable | — |
| `DISBURSED` / `ACTIVE` / `OVERDUE` | Servicing | Schedule, repay | Monitor |
| `DEFAULTED` | Past configured days overdue | Show label | Monitor; repayment may still be posted |
| `PAID` | Cleared | Closed | Closed |
| `CANCELLED` | Staff rejection **and** borrower decline share this code. `finalDecision = DECLINED` marks a staff rejection | Show `declineReason` if present | Closed |

### 6.2 Enums

```text
LoanStatus: PENDING, AWAITING_BORROWER_INFORMATION, APPROVED, OFFERED, READY_TO_DISBURSE, EXPIRED, DISBURSED, ACTIVE, OVERDUE, PAID, DEFAULTED, CANCELLED
LoanFinalDecision: APPROVED, APPROVED_WITH_CONDITIONS, DECLINED
KredixLoanProductType: MORTGAGE_FINANCE, SALARY_LOAN, BUSINESS_LOAN, EMERGENCY_LOAN, ASSET_FINANCING_LEASING, OTHER
LoanDocumentType: NATIONAL_ID_OR_PASSPORT, PROOF_OF_INCOME, BANK_OR_MOBILE_MONEY_STATEMENT, PROOF_OF_RESIDENCE, PASSPORT_PHOTO,
                  COLLATERAL_DOCUMENT, GUARANTOR_DOCUMENT, BUSINESS_REGISTRATION, TIN_CERTIFICATE, FINANCIAL_RECORDS,
                  BUSINESS_BANK_STATEMENT, DIRECTOR_ID, BUSINESS_LICENSE, EMPLOYMENT_CONFIRMATION, ASSET_QUOTATION, OTHER
LoanDocumentStatus: UPLOADED, VERIFIED, REJECTED
LoanDocumentOrigin: BORROWER_UPLOAD, STAFF_EXTERNAL            (null on old loan documents = unknown)
DocumentReceivedVia: IN_PERSON, WHATSAPP, EMAIL, PHONE, OTHER  (NEW)
AssessmentOutcome: READY_FOR_REVIEW, MORE_INFORMATION_REQUIRED, REVIEW_REQUIRED
CrbStatus: NOT_CHECKED, PENDING, CLEAR, FLAGGED
EmploymentStatus: EMPLOYED, SELF_EMPLOYED, BUSINESS_OWNER, CASUAL_WORKER, NOT_EMPLOYED
RepaymentFrequency: DAILY, WEEKLY, BI_WEEKLY, MONTHLY

LoanInformationRequestStatus: OPEN, RESPONDED, RESOLVED, CANCELLED
LoanInformationRequestEventType: REQUESTED, RESPONDED, RETURNED, RESOLVED, CANCELLED, CLOSED_BY_REJECTION
  event.actorKind: STAFF | BORROWER   (a RESPONDED event with actorKind STAFF = officer responded for the borrower)
LoanInformationRequestItemType: DOCUMENT, INFORMATION
LoanInformationRequestClosedReason: RESOLVED, CANCELLED, LOAN_REJECTED

LoanPreApplicationStatus: RECEIVED, CLAIMED, CLOSED
LoanApplicationDraftStatus: DRAFT, SUBMITTED, DISCARDED
LoanApplicationDraftStep: PERSONAL, EMPLOYMENT, LOAN_REQUEST, FINANCIAL_POSITION, LIABILITIES, COLLATERAL_AND_GUARANTORS, DOCUMENTS, REVIEW_AND_SUBMIT
```

The approval, condition, KFS, agreement, underwriting and security-assessment enums are listed in the integration guide ("Enums") and are unchanged.

---

## 7. Errors

Lending errors have one shape:

```json
{
  "success": false,
  "message": "human readable",
  "code": "LOAN_NOT_READY_FOR_APPROVAL",
  "status": 409,
  "blockers": [],
  "pendingMandatoryConditionIds": null,
  "requiredAuthority": null,
  "currentVersion": null
}
```

| HTTP | Code | What to do |
|---|---|---|
| 400 | `VALIDATION_FAILED` | Show field messages |
| 400 | `INVALID_ARGUMENT` | Show `message` |
| 401 | (gateway) | Token missing or expired: refresh, or send to sign-in |
| 403 | — / `INSUFFICIENT_APPROVAL_AUTHORITY` / `GOVERNANCE_DECISION_REQUIRED` / `MISSING_APPROVE_PERMISSION` | Hide the action; for authority, show `requiredAuthority` |
| 404 | `NOT_FOUND` | Missing, or not yours |
| 404 | `NO_ACTIVE_DRAFT` | Offer to start a draft |
| 409 | `LOAN_NOT_READY_FOR_APPROVAL` / `LOAN_NOT_READY_FOR_DISBURSEMENT` | **List `blockers`** (and pending condition ids) |
| 409 | `APPROVAL_AUTHORITY_NOT_CONFIGURED` | Configuration missing; not a UI bug |
| 409 | `AGREEMENT_VERSION_MISMATCH`, `KFS_NOT_PRESENTED`, `KFS_NOT_AVAILABLE`, `AGREEMENT_NOT_AVAILABLE`, `INVALID_AGREEMENT_STATE` | See the integration guide's offer/accept sections |
| 409 | `INFORMATION_REQUEST_NOT_ALLOWED`, `INFORMATION_REQUEST_ALREADY_ACTIVE`, `INFORMATION_REQUEST_INVALID_STATE`, `INFORMATION_REQUEST_CONFLICT`, `INFORMATION_REQUEST_UNRESOLVED`, `CREDIT_RECOMMENDATION_STALE` | Show `message`; reload the request on `CONFLICT` |
| 409 | `DRAFT_VERSION_CONFLICT` | Reload (`currentVersion`), re-apply, save |
| 409 | `DRAFT_NOT_EDITABLE` | Draft submitted or discarded |
| 409 | `INVALID_STATE` | Wrong state for the action (e.g. unclaimed pre-application) |
| 413 | `PAYLOAD_TOO_LARGE` | File over 10 MB |
| 429 | (gateway) | Rate limited; ask the user to wait |

Don't show every `409` as "Something went wrong". When `blockers` is present, list them.

---

## 8. Notifications the borrower receives

These come from backend events. The frontend doesn't trigger them, but it helps to know what the borrower has already been told. Unless noted, each one is an SMS plus an in-app notification. In-app notifications are listed with `GET /api/notifications/by-user/{userId}` and marked read with `PATCH /api/notifications/{notificationId}/viewed`.

| Trigger | Title |
|---|---|
| Application submitted | Application submitted |
| Information requested / returned | More information required (also emailed) |
| **Officer submitted documents or a response for the borrower (NEW)** | **Documents added by your loan officer** |
| Approved | Loan approved |
| Declined | Loan declined |
| Agreement ready / accepted | Loan agreement ready / Agreement accepted |
| Disbursed | Loan disbursed |
| Repayment received / reminder / overdue | Loan repayment / Loan repayment reminder / Repayment overdue |
| Paid off / defaulted | Loan paid / Loan defaulted |
| Guest pre-application received / officer follow-up | Email only, to the address on the form |

---

## 9. Known gaps and things to confirm

**Unverified with this release.** The new staff-on-behalf routes passed unit and service tests, but have not been run against a real PostgreSQL database or an end-to-end environment. Test them in staging before relying on them.

**Deploy order for the new fields.** The backend needs the migration `add_staff_on_behalf_documents.sql` applied before the new build. Until then, the new endpoints and fields won't work in that environment.

**Draft notification per file.** Each officer-attached draft file sends the applicant its own SMS. If officers attach several files, the applicant gets several messages.

**Officers can't list a draft's files.** Drafts are private to the borrower, so after attaching a file the officer only sees the upload response. They can't see the draft's file list, or whether the applicant later removed something.

**Access rules to raise with the backend team.** These reachable routes have broad or missing permission checks in code. **Don't expose them in borrower UIs**, and treat them as admin-only until the backend tightens them:

- `GET /api/notifications/{notificationId}`, `DELETE /api/notifications/{notificationId}`, `DELETE /api/notifications/by-user/{userId}`, `POST /api/notifications/in-app`: no permission annotation.
- `POST /api/marketing/home-banners`: any signed-in user.
- `GET /api/auth/roles/by-id/{id}` and `GET /api/auth/permissions/all`: no permission annotation.

**Pre-login lookups need a token.** `GET /api/auth/open/account-status/{phoneNumber}` and `GET /api/auth/users/check-user-exists/{phoneNumber}` are not on the gateway's public list, so they currently need a token. Confirm with the backend team before calling them before sign-in.

**Not built.** There is no bank or mobile-money payout rail (disbursement is a manual confirmation). CRB is recorded by staff, not fetched from a bureau. Approval-authority thresholds may be unset in production.
