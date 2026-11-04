# Kredix borrower loan endpoints: when to call what

Audience: frontend (web and mobile) building the borrower loan journey.
Source of truth: the code in `lending-service`, `authentication-service` and `api-gateway` at the time of writing. Where something is configuration or not yet decided, it says so.

All paths go through the gateway. All calls except the anonymous pre-application need `Authorization: Bearer <accessToken>`.

---

## 1. Why you get 403, and how to tell which one

A 403 from a borrower loan endpoint has one of four causes. The gateway itself never returns 403 for a bad token: it returns **401** for a missing, expired or badly signed token. So a 403 comes from CORS or from lending-service.

### How lending-service decides who you are

For every request, lending-service calls auth-service `GET /api/auth/users/current-user` with your token (`config/JwtAuthFilter.java`). It builds your authorities from that response:

- every role as `ROLE_<name>`
- every permission name from your roles, read from the database at that moment

If that call fails for **any** reason, lending-service treats you as anonymous. Lending-service has no 401 handler, so an anonymous caller on a protected endpoint gets **403**, not 401.

### Cause A: the access token was revoked (most likely)

Auth-service revokes **all** of a user's earlier access tokens when the user:

- signs in again (any device or tab), or
- calls refresh-token (`AuthenticationService.java:193`)

A revoked token still has a valid signature and has not expired, so the **gateway lets it through**. Auth-service then rejects it with 403 `Token has been revoked`, lending-service sees no user, and you get **403**.

Typical frontend triggers:

- two tabs or two devices signed in as the same user
- a token refresh while other requests are still in flight with the old token
- the app keeps the old access token in memory after refresh and keeps using it
- you signed in again in Postman or Swagger as the same user

**Fix on the frontend:**

- After sign-in or refresh, replace the access token everywhere it is held (memory, storage, HTTP client defaults, any in-flight retry queue).
- Allow only one refresh at a time. Queue the other requests until it completes, then resend them with the new token.
- Treat a 403 from `/api/lending/**` like an expired session once: refresh, then retry. If it is still 403, it is a real permission problem (cause B or C).

### Cause B: the user does not have the borrower permission

Each endpoint needs one permission (tables below). The `USER` role is seeded with all borrower permissions:

`APPLY_LOAN`, `VIEW_OWN_LOANS`, `UPLOAD_LOAN_DOCUMENT`, `ACCEPT_LOAN`, `DECLINE_LOAN`, `REPAY_LOAN`

The user gets 403 when:

- **The account is a staff account.** `LOAN_OFFICER`, `MANAGING_DIRECTOR`, `CREDIT_COMMITTEE`, `ACCOUNTANT`, `CREDIT_OFFICER` and `TRUST_ADMIN` have **no** borrower permissions. A staff login cannot apply for a loan. Test the borrower app with a borrower account.
- **The account has no `USER` role**, for example a user created outside the normal registration path.
- **The `USER` role in that database is missing a permission.** Auth-service adds missing permissions to `USER` at startup. If it hasn't been restarted since the permissions were added, or the startup update failed (it only logs `Error creating/updating role`), the role is incomplete.

### Cause C: lending-service cannot reach auth-service

If lending-service's `kredix.authUrl` is wrong, or auth-service is down or times out, every borrower call returns 403. Lending-service logs `Failed to resolve current user` or `Auth service returned <status> for current-user; request will be treated as anonymous`.

### Cause D: CORS

If the browser origin is not in `GATEWAY_CORS_ALLOWED_ORIGIN_PATTERNS`, the gateway rejects the request with 403 (`Invalid CORS request`). This happens before any auth check. Only browsers are affected: Postman and curl will work while the browser fails.

Default allowed origins:

- local profile: `http://localhost:3000`, `http://localhost:5173`, `https://*.ngrok-free.dev`, `https://*.ngrok-free.app`
- other profiles: `https://portal-demo.movasafe.com`, `https://*.movasafe.com`

Allowed headers by default are `Authorization, Content-Type, X-Requested-With, Accept, Origin, ngrok-skip-browser-warning`. Sending any other custom header fails the preflight.

### Cause E: a different error disguised as 403 (fixed in lending-service)

Lending-service turns some errors into its own JSON response: validation, not found, conflict and malformed JSON. Before the fix, any other error went through Spring's `/error` page, and lending-service's security refused that second pass, so the caller got **403** instead of the real status. This happened to signed-in users too. The fix permits that error-page pass (`SecurityConfiguration`, covered by `ErrorDispatchSecurityHttpTest`). Once the fix is deployed, these show their real status:

| Real problem | Real status | Typical frontend cause |
|---|---|---|
| Wrong `Content-Type` | 415 | `PATCH` sent without `Content-Type: application/json`, or with `application/merge-patch+json`, or a string body sent as `text/plain` |
| Unexpected server error | 500 | A backend bug. Lending-service logs it. |

A path id that isn't a UUID (for example `PATCH /application-drafts/undefined`) was never masked. It returns 400.

**Sign of this cause on a server without the fix:** the user is authenticated (`current-user` returns 200 with `APPLY_LOAN`), other calls work, and only some requests return 403. The lending-service log shows the real error just before it, for example `Resolved [org.springframework.web.HttpMediaTypeNotSupportedException ...]` or the stack trace of the exception.

### 30-second diagnosis

1. Call `GET /api/auth/users/current-user` through the gateway with **the exact same token** the failing request used.
   - **401 or 403** → cause A (revoked or expired token). Sign in again and fix token handling.
   - **200** → check `permissions` in the body. If it doesn't contain the permission the endpoint needs (for example `APPLY_LOAN`), it's cause B. Check `roleNames` too.
2. If `current-user` returns 200 with the right permission and lending still returns 403:
   - **Every** lending call fails → cause C (lending can't reach auth-service).
   - Only **some** calls fail (for example `POST` works and `PATCH` fails) → cause E. Check `Content-Type` and the lending-service log.
3. If it fails only in the browser, and the 403 response has no JSON body from lending-service → cause D. Check the request's `Origin` against the allowed origin patterns.

### Not a 403

These look like access problems but use other status codes:

| What happened | Status |
|---|---|
| KYC not verified when submitting (with `KYC_ENFORCEMENT_ENABLED`, on by default) | **409** `KYC verification is required before submitting a loan application` |
| Loan or draft belongs to someone else, or does not exist | **404** (never 403, so ids cannot be probed) |
| Action not allowed in the current loan status | **409** |
| Bad value in the body | **400** |

---

## 2. Two ways to apply: pick one

| Use | When |
|---|---|
| **Draft flow** (`/application-drafts`) | Multi-step form, save as you go, resume later or on another device, upload documents before submitting. **Recommended for the app.** |
| **Direct apply** (`POST /loans/apply`) | You have the whole application in one complete JSON body and submit it in one call. |

Both create the loan through the same server method (`LoanService.createApplication`), with the same eligibility checks, KYC gate and result: one loan in `PENDING`. A draft is **not** a loan, and staff cannot see it, until it is submitted.

There is also the **pre-application** flow for people without an account (section 4). It ends in the draft flow.

---

## 3. Draft flow (save, resume, submit)

Base path: `/api/lending/application-drafts`. The caller is always the token's user. Each borrower has at most **one** active draft.

| Step | Call | Permission | When / conditions |
|---|---|---|---|
| Start or resume | `POST /application-drafts` (no body) | `APPLY_LOAN` | On opening the apply screen. **201** = new draft, **200** = you already had one (same response shape). Safe to call every time. |
| Resume check | `GET /application-drafts/current` | `APPLY_LOAN` | To show "continue your application". **404 `NO_ACTIVE_DRAFT`** = none; show "start" instead. |
| Read one | `GET /application-drafts/{draftId}` | `APPLY_LOAN` | Any of your drafts. A `SUBMITTED` draft has `submittedLoanId` and no content; a `DISCARDED` one has no content. |
| Save sections | `PATCH /application-drafts/{draftId}` | `APPLY_LOAN` | On each "Next" or autosave. Draft must be `DRAFT`. See rules below. |
| Upload document | `POST /application-drafts/{draftId}/documents` (multipart: `documentType`, `file`) | `UPLOAD_LOAN_DOCUMENT` | Draft must be `DRAFT`. Max 30 documents per draft (configurable). |
| List documents | `GET /application-drafts/{draftId}/documents` | `APPLY_LOAN` | Metadata only. |
| Download document | `GET /application-drafts/{draftId}/documents/{documentId}/content` | `APPLY_LOAN` | Owner only. Returns file bytes. |
| Remove document | `DELETE /application-drafts/{draftId}/documents/{documentId}` | `UPLOAD_LOAN_DOCUMENT` | Draft must be `DRAFT`. Deletes the file. **204**. |
| Discard | `DELETE /application-drafts/{draftId}` | `APPLY_LOAN` | "Start over". Deletes content and documents. Safe to repeat. **409** if already submitted. **204**. |
| **Submit** | `POST /application-drafts/{draftId}/submit` | `APPLY_LOAN` | When `submitBlockers` is empty. Creates the loan and returns it (`LoanResponse`). |

### Saving rules (`PATCH`)

- **Always send `version`** from your last read. If someone else saved in between (another tab or device), you get **409 `DRAFT_VERSION_CONFLICT`** with `currentVersion`. Reload the draft, re-apply the user's changes and save again.
- Sections: `personal`, `employment`, `loanRequest`, `financialPosition`, `existingLiabilities`, `collateral`, `guarantors`, `confirmedSteps`.
  - A section you **send** replaces what was saved.
  - A section you **leave out** is kept.
  - A section sent as **`null`** is cleared.
- **Missing required fields are fine** while drafting. They come back as step issues. **Malformed values** (wrong format, negative numbers and so on) are rejected with **400 `VALIDATION_FAILED`**.
- Limits (configurable): 50 rows per list, 64 KB payload.

### Steps and progress

Read `steps`, `nextStep` and `submitBlockers` from every draft response. Don't compute progress on the client.

Step order: `PERSONAL` → `EMPLOYMENT` → `LOAN_REQUEST` → `FINANCIAL_POSITION` → `LIABILITIES` → `COLLATERAL_AND_GUARANTORS` → `DOCUMENTS` → `REVIEW_AND_SUBMIT`

`LIABILITIES`, `COLLATERAL_AND_GUARANTORS` and `DOCUMENTS` can legitimately be empty. To mark them done with nothing in them, add them to `confirmedSteps`, for example when the user taps "I have no existing loans".

`requiredDocuments` and `missingDocuments` tell you which document types to ask for. Document types: `NATIONAL_ID_OR_PASSPORT`, `PROOF_OF_INCOME`, `BANK_OR_MOBILE_MONEY_STATEMENT`, `PROOF_OF_RESIDENCE`, `PASSPORT_PHOTO`, `COLLATERAL_DOCUMENT`, `GUARANTOR_DOCUMENT`, `BUSINESS_REGISTRATION`, `TIN_CERTIFICATE`, `FINANCIAL_RECORDS`, `BUSINESS_BANK_STATEMENT`, `DIRECTOR_ID`, `BUSINESS_LICENSE`, `EMPLOYMENT_CONFIRMATION`, `ASSET_QUOTATION`, `OTHER`.

### Submit behaviour

- Runs the same checks as `POST /loans/apply`, plus completeness of the saved draft.
- Missing documents block submit only when `LENDING_DRAFT_REQUIRE_DOCUMENTS_AT_SUBMIT=true`. The default is **false**: documents can then be added to the loan after submit.
- All or nothing. On success, the loan is created in `PENDING`, the draft's documents move to the loan, and the draft becomes `SUBMITTED` with its content cleared. On any error nothing changes and the draft stays editable.
- **Safe to retry.** A repeated or concurrent submit returns the same loan. Only the first response contains the pre-approval installment estimate.
- After submit, use the loan id (`id` in the response, or `submittedLoanId` on the draft) with the loan endpoints in section 5.

Submit errors:

| Status | Meaning |
|---|---|
| 400 `VALIDATION_FAILED` | Required data missing or invalid. The message lists the fields. |
| 409 `REQUIRED_DOCUMENTS_MISSING` | Only when document enforcement is on. |
| 409 `DRAFT_NOT_EDITABLE` | Draft was discarded. |
| 409 KYC message | Borrower not KYC-verified. Send them to KYC first. |
| 409 / 400 eligibility message | For example, product not offered, invalid amount or tenure, or the initial-loan policy refused. |

---

## 4. Pre-application (no account yet)

| Call | Permission | When |
|---|---|---|
| `POST /api/lending/open/pre-applications` | none (anonymous; stricter rate limit) | Visitor fills a short form without an account. Always returns the same **202** body for a valid form (it reveals nothing about the email). An email is sent with a claim link. **Not a loan.** |
| `POST /api/lending/pre-applications/claim` body `{ "token": "<from link>" }` | `APPLY_LOAN` | After the visitor registers or signs in and opens the link. Fills **only empty sections** of their draft, then continue with the draft flow (section 3). Repeating as the same user is fine. Unknown, expired, closed or someone else's link → **404**. |
| `GET /api/lending/pre-applications` | `VIEW_OWN_LOANS` | Show the user their claimed pre-applications and follow-ups. |

---

## 5. After submitting: the loan

Base path: `/api/lending`. Every call is limited to the borrower's own loans: another borrower's loan returns **404**.

### Loan statuses the borrower sees

`PENDING` → (`AWAITING_BORROWER_INFORMATION` ⇄ `PENDING`) → `APPROVED` → `OFFERED` → `READY_TO_DISBURSE` → `DISBURSED` / `ACTIVE` ⇄ `OVERDUE` → `PAID`

Terminal or side states: `CANCELLED`, `EXPIRED`, `DEFAULTED`.

Approval, disbursement and moving money are **staff-only** steps. The borrower app never triggers them.

### Read endpoints (any status)

| Call | Permission | Use for |
|---|---|---|
| `GET /loans?page=&limit=&sortBy=createdAt&order=DESC` | `VIEW_OWN_LOANS` | "My loans" list. |
| `GET /loans/{id}` | `VIEW_OWN_LOANS` | Loan detail and current `status`. |
| `GET /loans/{loanId}/assessment` | `VIEW_OWN_LOANS` | Automatic assessment (document completeness, financial snapshot). **Not a decision.** |
| `GET /loans/{loanId}/documents` | `VIEW_OWN_LOANS` | Document list (metadata). |
| `GET /loans/{loanId}/documents/{documentId}/content` | `VIEW_OWN_LOANS` | Download a document. |
| `GET /loans/{loanId}/information-requests` | `VIEW_OWN_LOANS` | What staff asked for, and your answers. |
| `GET /limits/me` | `VIEW_OWN_LOANS` | Borrower's limit. |
| `GET /credit/score` | `VIEW_OWN_LOANS` | Credit score. |
| `GET /banks`, `GET /loan-statuses` | `VIEW_OWN_LOANS` | Catalogues for dropdowns and labels. |

### While under review (`PENDING`, `AWAITING_BORROWER_INFORMATION`)

| Call | Permission | When |
|---|---|---|
| `POST /loans/{loanId}/documents` (multipart: `documentType`, `file`) | `UPLOAD_LOAN_DOCUMENT` | Add supporting documents. Allowed file types: PDF, JPEG, PNG and GIF. Maximum 10 MB by default (**413** if larger). |
| `POST /loans/{loanId}/assessment/refresh` | `UPLOAD_LOAN_DOCUMENT` | After uploading documents, to recompute the assessment. |
| `POST /loans/{loanId}/information-requests/{requestId}/response` | `UPLOAD_LOAN_DOCUMENT` | Status is `AWAITING_BORROWER_INFORMATION` and the request is `OPEN`. **Upload the files first** with the documents endpoint, then send their ids here with an optional message. The loan returns to `PENDING`. |

### When the loan is `OFFERED`

Call these in this order:

1. `GET /loans/{loanId}/offer` (`VIEW_OWN_LOANS`): final terms, fees, KFS, agreement version and hash, schedule summary. **Opening the offer records the Key Facts Statement as presented.** Show the server's numbers; don't recalculate interest, installments or totals.
2. `GET /loans/{loanId}/key-facts` (`VIEW_OWN_LOANS`) if you show the KFS separately. The first read also records it as presented.
3. `POST /loans/{loanId}/key-facts/acknowledge` (`ACCEPT_LOAN`): the explicit "I have read the key facts" action. Accepting the offer does **not** record this. Whether it is legally required before acceptance has not been decided, so call it when the user confirms.
4. `GET /loans/{loanId}/agreement` (`VIEW_OWN_LOANS`) to show the agreement.
5. Then exactly one of:
   - `POST /loans/{id}/accept` (`ACCEPT_LOAN`), body `{ "agreementVersion": <int>, "termsHash": "<string>" }` taken from the offer or agreement. The loan moves to `READY_TO_DISBURSE`. **This does not disburse money.** Repeating with the same version and hash is safe. **409** codes: `KFS_NOT_PRESENTED` (open the offer or KFS first), `KFS_NOT_AVAILABLE`, `AGREEMENT_NOT_AVAILABLE`, `AGREEMENT_VERSION_MISMATCH` (terms changed: reload the offer), `INVALID_AGREEMENT_STATE`.
   - `POST /loans/{id}/decline` (`DECLINE_LOAN`), no body. Only in `OFFERED`, otherwise **409**. The loan becomes `CANCELLED`.

### After disbursement (`DISBURSED`, `ACTIVE`, `OVERDUE`, `DEFAULTED`)

| Call | Permission | When |
|---|---|---|
| `GET /loans/{id}/schedule` | `VIEW_OWN_LOANS` | Installment schedule. |
| `GET /loans/{id}/repayment-history` | `VIEW_OWN_LOANS` | Past payments. |
| `GET /loans/{loanId}/settlement-quote` | `VIEW_OWN_LOANS` | "Pay off now" amount: outstanding principal plus interest due now. No future interest and no penalty. |
| `POST /loans/{id}/repay` body `{ "amount": <number>, "idempotencyKey": "<uuid>", "settleEarly": <bool> }` | `REPAY_LOAN` | Only in the four statuses listed above, otherwise **409** `Loan is not in repayable state`. `amount` must be > 0. **Generate one `idempotencyKey` per payment attempt and reuse it on retries** so a network retry cannot pay twice. The server generates one if it's missing, but then retries are not protected. |

---

## 6. Permission summary

| Permission | Endpoints |
|---|---|
| `APPLY_LOAN` | `POST /loans/apply`, all `/application-drafts` reads/saves/discard/submit, `POST /pre-applications/claim` |
| `UPLOAD_LOAN_DOCUMENT` | draft document upload and remove, loan document upload, assessment refresh, information-request response |
| `VIEW_OWN_LOANS` | all borrower `GET` loan endpoints, `GET /pre-applications`, limits, credit score, catalogues |
| `ACCEPT_LOAN` | accept offer, acknowledge KFS |
| `DECLINE_LOAN` | decline offer |
| `REPAY_LOAN` | repay |

All six belong to the `USER` role only. Staff roles do not have them.

---

## 7. Open items (not decided in code)

- **Draft retention:** `expiresAt` is always null and there is no purge job yet. Drafts stay until submitted or discarded.
- **Documents at submit:** whether missing documents block submit is a config switch (`LENDING_DRAFT_REQUIRE_DOCUMENTS_AT_SUBMIT`, default off), not a fixed rule.
- **KFS acknowledgement before acceptance:** not enforced by the API, and the legal requirement is not decided.
- **401 vs 403:** lending-service returns 403 for both "not signed in" and "not allowed". Until that changes, the frontend has to use the diagnosis in section 1 to tell them apart. (The error-page fix in cause E does not change this.)
