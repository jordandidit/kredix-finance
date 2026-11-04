# Kredix Frontend Integration Guide

**Audience:** Frontend developers integrating with the Kredix (lending) MVP backend  
**Source of truth:** Implemented controllers, DTOs, enums, and security annotations in this repository  
**Status:** Backend MVP verified — **READY FOR FRONTEND**  
**Scope:** Documentation only — API contracts are not changed by this document

---

## 1. System overview

Kredix is Movasafe’s lending product. Borrowers apply for loans, upload documents, receive a system assessment, go through staff review, accept an agreement, receive disbursement, then repay against a schedule.

### Frontend-facing services

| Service | Role for frontend |
|---------|-------------------|
| **api-gateway** | Single entry point. Validates JWT (or API-KEY). Proxies paths **unchanged**. |
| **authentication-service** | Register, sign-in, OTP activation, current user, KYC / Persona config |
| **lending-service** | Loan apply → documents → assessment → staff review → agreement → disburse → repay → monitoring |

### Services the frontend should **not** call directly

| Service                             | Why |
|-------------------------------------|-----|
| **transaction-service** | Internal wallet/ledger (disburse/repay). Lending calls it server-side. |
| **notification-service** | Push/SMS fan-out; not a primary Kredix UI contract |
| **audit-service** | Internal audit logging |

### Expected architecture

```text
Frontend
   ↓
API Gateway
   ├── /api/auth/**
   └── /api/lending/**
```

Local default ports (reference only): auth `8081`, lending `8090`, gateway as deployed. Prefer the **gateway base URL** in all environments.

---

## 2. Base URL and authentication

### Base URL

```text
VITE_API_BASE_URL=https://<gateway-host>   # or http://localhost:<gateway-port>
```

All paths below are relative to that base (no path rewrite for auth/lending).

### Authorization header

```http
Authorization: Bearer <jwtToken>
```

Gateway also accepts `API-KEY` for some platform flows; Kredix UI should use **Bearer JWT**.

### Auth endpoints (actual)

| Method | Path | Gateway JWT | Purpose |
|--------|------|-------------|---------|
| POST | `/api/auth/open/register` | Public (excluded) | Self-register |
| POST | `/api/auth/open/signin` | Public (excluded) | Sign in |
| POST | `/api/auth/open/refresh-token?refreshToken=` | **Not** in default gateway exclude list* | Refresh access token |
| POST | `/api/auth/open/resend-activation-otp` | **Not** in default gateway exclude list* | Resend activation OTP |
| POST | `/api/auth/users/verify-otp` | **Not** in default gateway exclude list* | Activate account via OTP |
| GET | `/api/auth/users/current-user` | Required | Current user profile + roles/permissions |
| GET | `/api/auth/kyc/details` | Required | KYC detail |
| GET | `/api/auth/kyc/persona-config` | Required at gateway | Persona SDK `template_id` + `environment` |

\* Defaults now exclude refresh / verify-otp / resend-activation at the gateway (see [`KREDIX_API_GATEWAY_INTEGRATION.md`](./KREDIX_API_GATEWAY_INTEGRATION.md)). If you override `GATEWAY_EXCLUDED_URLS` in an environment, keep those paths listed.

### Logout

There is **no** dedicated logout API. Discard JWT + refresh token on the client (and clear secure storage).

### OTP / activation flow

1. `POST /api/auth/open/register` → `RegisterResponse` (`userId`, `phoneNumber`, `message`)
2. User receives OTP (notification channel)
3. `POST /api/auth/users/verify-otp` with `{ emailOrPhoneNumber, otp }`
4. On success, `data` is `VerifyOtpResponse`: `{ message, session? }` where `session` is `AuthenticationResponse` when the account becomes active (no separate sign-in needed)
5. Optional: `POST /api/auth/open/resend-activation-otp` with `{ emailOrPhoneNumber }`

Staff privileged invite activation uses separate open endpoints (`activate-privileged-invite`, etc.) — out of scope for borrower UI unless building staff onboarding.

### CORS (gateway)

Allowed origins include `http://localhost:3000` and `https://*.movasafe.com` (see gateway `application.yml`). Methods: OPTIONS, GET, POST, PUT, DELETE, PATCH. Credentials allowed. Header `Authorization` is allowed.

---

## 3. Current user contract

**`GET /api/auth/users/current-user`**  
Auth: Bearer JWT · `@PreAuthorize("isAuthenticated()")`  
Response body: **`UserInfoResponse`** (not wrapped in `ApiResponse` for this endpoint — controller returns `UserInfoResponse` directly).

### Fields (actual)

| Field | Type | Frontend use |
|-------|------|--------------|
| `id` | UUID | **User id** (use this as userId) |
| `roleNames` | `string[]` | Roles for routing (`USER`, `CREDIT_OFFICER`, `TRUST_ADMIN`, …) |
| `permissions` | `string[]` | Permission strings for UI visibility |
| `kycVerified` | boolean | Gate apply / KYC screens |
| `firstname`, `lastname` | string | Display name |
| `email`, `phoneNumber` | string | Profile |
| `username` | string | Login identity |
| `accountStatus` | string | Account state |
| `gender` | enum | Profile (auth `EGender`: `MALE`, `FEMALE`) |
| `tinNumber` | string | Optional |
| `province`, `district`, `sector`, `locationDescription` | string | Location |
| `userType` | enum | Platform user type |
| `userWalletContractAccepted` | boolean | Wallet contract gate (platform) |
| `internalPhoneNumber` | string | Internal |
| `passwordAccessToken` | string | Rare admin flows — do not surface casually |

**UI authorization:** use `roleNames` / `permissions` for menus and buttons. **Backend remains authoritative** — a 403 means hide the action and show access denied.

---

## 4. Roles and permissions (lending)

Permissions are **string names** seeded in authentication-service (not a Java enum). JWT authorities include permission names **and** `ROLE_<ROLE_NAME>`. Lending `@PreAuthorize` checks both.

### Role capability table

| Role | Seeded lending permissions | Can do |
|------|----------------------------|--------|
| **USER** (borrower) | _(none lending-specific)_ | Own apply, documents, assessment, accept/decline, repay via `/api/lending/loans/**` when authenticated as owner |
| **CREDIT_OFFICER** | `VIEW_USERS`, `VIEW_ALL_LOANS`, `RECOMMEND_LOAN`, `DEFER_LOAN` | Application queue, documents (view), assessment, request information, recommend approve/decline. **Cannot** final approve, reject, or disburse |
| **TRUST_ADMIN** | Includes `VIEW_ALL_LOANS`, `APPROVE_LOAN`, `REJECT_LOAN`, `DISBURSE_LOAN`, `RECOMMEND_LOAN`, `DEFER_LOAN` (+ broader platform perms) | Full staff review + final decision + disbursement |

### Lending permission meanings

| Permission | Meaning |
|------------|---------|
| `VIEW_ALL_LOANS` | List/view any loan (admin APIs) |
| `RECOMMEND_LOAN` | Credit recommendation (not final) |
| `DEFER_LOAN` | Request more information from borrower |
| `APPROVE_LOAN` | Final approve → offer (`PENDING` → `OFFERED`) |
| `REJECT_LOAN` | Final decline → `CANCELLED` + `finalDecision=DECLINED` |
| `DISBURSE_LOAN` | Disburse after agreement accepted (`READY_TO_DISBURSE` → `DISBURSED`) |

Legacy `ROLE_ADMIN` is still accepted on many admin annotations; seed migrates `ADMIN` → `TRUST_ADMIN`. Prefer `TRUST_ADMIN` / permission strings.

---

## 5. Loan lifecycle map

### `LoanStatus` values (enum)

`PENDING`, `APPROVED`, `OFFERED`, `READY_TO_DISBURSE`, `EXPIRED`, `DISBURSED`, `ACTIVE`, `OVERDUE`, `PAID`, `DEFAULTED`, `CANCELLED`

**Note:** `APPROVED` exists on the enum but **approve does not write this status** — approval sets **`OFFERED`**.

### Legal transitions (from `LoanService` / jobs)

```mermaid
stateDiagram-v2
    [*] --> PENDING: apply
    PENDING --> OFFERED: staff approve
    PENDING --> CANCELLED: staff reject
    OFFERED --> READY_TO_DISBURSE: borrower accept
    OFFERED --> CANCELLED: borrower decline
    OFFERED --> EXPIRED: expire job
    READY_TO_DISBURSE --> DISBURSED: staff disburse
    DISBURSED --> OVERDUE: overdue job
    ACTIVE --> OVERDUE: overdue job
    OVERDUE --> DEFAULTED: default job\n(if configured)
    OVERDUE --> ACTIVE: repay (cured)
    DISBURSED --> ACTIVE: repay (balance remains)
    DISBURSED --> PAID: fully settled
    ACTIVE --> PAID: fully settled
    OVERDUE --> PAID: fully settled
    DEFAULTED --> PAID: fully settled
    DEFAULTED --> DEFAULTED: partial repay
```

| From | To | Trigger |
|------|----|---------|
| _(new)_ | `PENDING` | Apply |
| `PENDING` | `OFFERED` | Staff approve |
| `PENDING` | `CANCELLED` | Staff reject (`finalDecision=DECLINED`) |
| `OFFERED` | `READY_TO_DISBURSE` | Borrower accept agreement |
| `OFFERED` | `CANCELLED` | Borrower decline |
| `OFFERED` | `EXPIRED` | Scheduled expire job |
| `READY_TO_DISBURSE` | `DISBURSED` | Staff disburse |
| `DISBURSED` / `ACTIVE` | `OVERDUE` | Overdue job |
| `OVERDUE` | `DEFAULTED` | Default job if `lending.default-after-days` > 0 |
| `DISBURSED` / `ACTIVE` / `OVERDUE` / `DEFAULTED` | `PAID` | Repay fully settled |
| `DISBURSED` / `OVERDUE` | `ACTIVE` | Repay leaves balance and not overdue |
| `DEFAULTED` | `DEFAULTED` | Partial repay (stays defaulted) |

---

## 6. Borrower journey map

```mermaid
flowchart TD
    A[Register / Login] --> B[KYC via Persona]
    B --> C{kycVerified?}
    C -->|no| B
    C -->|yes| D[Apply for loan]
    D --> E[Upload documents]
    E --> F[System assessment]
    F --> G{AssessmentOutcome}
    G -->|MORE_INFORMATION_REQUIRED| E
    G -->|READY_FOR_REVIEW / REVIEW_REQUIRED| H[Staff decision]
    H -->|request info| E
    H -->|reject| X[CANCELLED / declined]
    H -->|approve| I[OFFERED]
    I --> J[View agreement]
    J --> K{Accept?}
    K -->|decline| Y[CANCELLED]
    K -->|accept| L[READY_TO_DISBURSE]
    L --> M[Wait for disbursement]
    M --> N[DISBURSED / ACTIVE]
    N --> O[Schedule + repay]
    O --> P{Status}
    P -->|OVERDUE| O
    P -->|DEFAULTED| O
    P -->|PAID| Z[Paid]
```

---

## 7. Staff journey map

```mermaid
flowchart TD
    L[Login] --> Q[Application queue]
    Q --> D[Application detail]
    D --> Doc[Documents]
    D --> As[Assessment]
    D --> Rev[Reviews]
    Doc --> Act{Action}
    As --> Act
    Act -->|CREDIT_OFFICER / TRUST_ADMIN| RI[Request information]
    Act -->|CREDIT_OFFICER / TRUST_ADMIN| Rec[Recommend]
    Act -->|TRUST_ADMIN only| Ap[Approve → OFFERED]
    Act -->|TRUST_ADMIN only| Rj[Reject → CANCELLED]
    Ap --> Ag[Borrower accepts agreement]
    Ag --> RD[READY_TO_DISBURSE]
    RD -->|TRUST_ADMIN| Di[Disburse]
    Di --> Mon[Portfolio / upcoming / overdue]
```

| Action | CREDIT_OFFICER | TRUST_ADMIN |
|--------|----------------|-------------|
| Queue / detail / docs / assessment / schedule | Yes | Yes |
| Request information | Yes (`DEFER_LOAN`) | Yes |
| Recommend | Yes (`RECOMMEND_LOAN`) | Yes |
| Update document status (verify/reject) | No* | Yes (`VIEW_ALL_LOANS` / `APPROVE_LOAN` / roles) |
| Final approve / reject | No | Yes |
| Disburse | No | Yes (`DISBURSE_LOAN`) |
| Repayment history (admin) | No (`VIEW_ALL_LOANS` + TRUST_ADMIN/ADMIN only) | Yes |
| Portfolio summary / upcoming | Yes | Yes |

\* Document status PATCH requires `VIEW_ALL_LOANS`, `APPROVE_LOAN`, `ROLE_TRUST_ADMIN`, or `ROLE_ADMIN` — **not** `ROLE_CREDIT_OFFICER` alone.

---

## 8. Endpoint catalog

Auth column: **Public** = gateway-excluded; **JWT** = Bearer required; **JWT + perm** = authenticated + `@PreAuthorize`.

### AUTH

| Method | Path | Auth | Request | Response | Purpose |
|--------|------|------|---------|----------|---------|
| POST | `/api/auth/open/register` | Public | `RegisterUserDTO` | `ApiResponse` → `RegisterResponse` | Register |
| POST | `/api/auth/open/signin` | Public | `LoginDTO` | `ApiResponse` → `AuthenticationResponse` | Sign in |
| POST | `/api/auth/open/refresh-token` | See §2 | query `refreshToken` | `ApiResponse` → tokens | Refresh |
| POST | `/api/auth/open/resend-activation-otp` | See §2 | `ResendOtpDTO` | `ApiResponse` | Resend OTP |
| POST | `/api/auth/users/verify-otp` | See §2 | `VerifyOtpDTO` | `ApiResponse` → `VerifyOtpResponse` | Activate |
| GET | `/api/auth/users/current-user` | JWT | — | `UserInfoResponse` | Session user |

### KYC

| Method | Path | Auth | Request | Response | Purpose |
|--------|------|------|---------|----------|---------|
| GET | `/api/auth/kyc/details` | JWT | — | `ApiResponse` → `KycDetailsResponse` | KYC status detail |
| GET | `/api/auth/kyc/persona-config` | JWT (gateway) | — | `ApiResponse` → `{ template_id, environment }` | Persona client config |

Persona **webhook** is server-side only (`POST /api/auth/webhooks/persona`).

### BORROWER APPLICATION

| Method | Path | Auth | Request | Response | Purpose |
|--------|------|------|---------|----------|---------|
| POST | `/api/lending/loans/apply` | JWT (owner) | `ApplyLoanRequest` | `LoanResponse` | Submit application (requires KYC) |
| GET | `/api/lending/loans` | JWT | page/limit/sortBy/order | `Page<LoanResponse>` | My loans |
| GET | `/api/lending/loans/{id}` | JWT (owner) | — | `LoanResponse` | Loan detail |
| GET | `/api/lending/limits/me` | JWT | — | `LoanLimitResponse` | Credit limit |

### DOCUMENTS

| Method | Path | Auth | Request | Response | Purpose |
|--------|------|------|---------|----------|---------|
| POST | `/api/lending/loans/{loanId}/documents` | JWT (owner) | multipart `documentType` + `file` | `LoanDocumentResponse` | Upload |
| GET | `/api/lending/loans/{loanId}/documents` | JWT (owner) | — | `LoanDocumentResponse[]` | List |

### ASSESSMENT

| Method | Path | Auth | Request | Response | Purpose |
|--------|------|------|---------|----------|---------|
| GET | `/api/lending/loans/{loanId}/assessment` | JWT (owner) | — | `LoanAssessmentResponse` | Get assessment |
| POST | `/api/lending/loans/{loanId}/assessment/refresh` | JWT (owner) | — | `LoanAssessmentResponse` | Recompute |

### BORROWER LOANS / AGREEMENT / REPAYMENTS

| Method | Path | Auth | Request | Response | Purpose |
|--------|------|------|---------|----------|---------|
| GET | `/api/lending/loans/{loanId}/key-facts` | JWT (owner) | — | `LoanKeyFactsResponse` | Key Facts Statement (first GET records presentedAt) |
| POST | `/api/lending/loans/{loanId}/key-facts/acknowledge` | JWT (owner) | — | `LoanKeyFactsResponse` | Optional explicit KFS acknowledgement |
| GET | `/api/lending/loans/{loanId}/agreement` | JWT (owner) | — | `LoanAgreementResponse` | Agreement |
| POST | `/api/lending/loans/{id}/accept` | JWT (owner) | — | `LoanResponse` | Accept → `READY_TO_DISBURSE` (requires KFS; records KFS ack) |
| POST | `/api/lending/loans/{id}/decline` | JWT (owner) | — | `LoanResponse` | Decline offer |
| GET | `/api/lending/loans/{id}/schedule` | JWT (owner) | — | `RepaymentScheduleItem[]` | Schedule |
| POST | `/api/lending/loans/{id}/repay` | JWT (owner) | `RepayLoanRequest` | `LoanResponse` | Repay / settle early |
| GET | `/api/lending/loans/{loanId}/settlement-quote` | JWT (owner) | — | `SettlementQuoteResponse` | Early settlement quote |
| GET | `/api/lending/loans/{id}/repayment-history` | JWT (owner) | — | `RepaymentHistoryItem[]` | History |

### STAFF APPLICATION REVIEW

| Method | Path | Auth | Request | Response | Purpose |
|--------|------|------|---------|----------|---------|
| GET | `/api/lending/admin/loans` | JWT + VIEW_ALL_LOANS / roles | filters + page | `Page<LoanResponse>` | Queue |
| GET | `/api/lending/admin/loans/{id}` | same | — | `LoanResponse` | Detail |
| GET | `/api/lending/admin/loans/{loanId}/documents` | same | — | `LoanDocumentResponse[]` | Docs |
| PATCH | `/api/lending/admin/loans/{loanId}/documents/{documentId}/status` | VIEW_ALL_LOANS / APPROVE_LOAN / TRUST_ADMIN | `UpdateDocumentStatusRequest` | `LoanDocumentResponse` | Verify/reject doc |
| GET | `/api/lending/admin/loans/{loanId}/assessment` | VIEW_ALL_LOANS / roles | — | `LoanAssessmentResponse` | Assessment |
| GET | `/api/lending/admin/loans/{loanId}/reviews` | VIEW_ALL_LOANS / RECOMMEND_LOAN / roles | — | `LoanReviewResponse[]` | Review history |
| POST | `/api/lending/admin/loans/{loanId}/request-information` | DEFER_LOAN / roles | `RequestInformationRequest` | `LoanReviewResponse` | Ask borrower for info |
| POST | `/api/lending/admin/loans/{loanId}/recommend` | RECOMMEND_LOAN / roles | `RecommendLoanRequest` | `LoanReviewResponse` | Credit recommendation |
| POST | `/api/lending/admin/loans/{id}/approve` | APPROVE_LOAN / TRUST_ADMIN | `ApproveLoanRequest` | `LoanResponse` | Final approve |
| POST | `/api/lending/admin/loans/{id}/reject` | REJECT_LOAN / TRUST_ADMIN | `RejectLoanRequest` | `LoanResponse` | Final decline |
| GET | `/api/lending/admin/loans/{loanId}/key-facts` | VIEW_ALL_LOANS / roles | — | `LoanKeyFactsResponse` | Key Facts Statement |
| GET | `/api/lending/admin/loans/{loanId}/agreement` | VIEW_ALL_LOANS / roles | — | `LoanAgreementResponse` | Agreement (staff fields) |
| GET | `/api/lending/admin/loans/{id}/schedule` | VIEW_ALL_LOANS / roles | — | `RepaymentScheduleItem[]` | Schedule |

### STAFF DISBURSEMENT

| Method | Path | Auth | Request | Response | Purpose |
|--------|------|------|---------|----------|---------|
| POST | `/api/lending/admin/loans/{loanId}/disburse` | DISBURSE_LOAN / TRUST_ADMIN | `DisburseLoanRequest` (manual payout evidence) | `LoanResponse` | **Confirm Bank Disbursement** (not Send Money) |

### STAFF MONITORING

| Method | Path | Auth | Request | Response | Purpose |
|--------|------|------|---------|----------|---------|
| GET | `/api/lending/admin/portfolio/summary` | VIEW_ALL_LOANS / roles | — | `PortfolioSummaryResponse` | Portfolio KPIs |
| GET | `/api/lending/admin/monitoring/upcoming` | VIEW_ALL_LOANS / roles | `days` (default 7) | `UpcomingRepaymentItem[]` | Upcoming installments |
| GET | `/api/lending/admin/loans` | + filters `overdueOnly`, `defaultedOnly`, `status=OVERDUE`, etc. | | | Overdue / portfolio lists |
| GET | `/api/lending/admin/loans/{id}/repayment-history` | VIEW_ALL_LOANS + TRUST_ADMIN/ADMIN | — | `RepaymentHistoryItem[]` | History |

Admin list filters: `status`, `userId`, `assessmentOutcome`, `productType`, `dueBefore`, `dueAfter`, `overdueOnly`, `defaultedOnly`, `outstandingOnly`, plus `page`, `limit`, `sortBy`, `order`.

Optional: `GET /api/lending/credit/score` returns `CreditScoreResponse` for the authenticated user (JWT).

---

## 9. Request / response examples

Examples use realistic RWF amounts. Property names match DTOs. UUIDs are placeholders.

### REGISTER

```http
POST /api/auth/open/register
Content-Type: application/json
```

```json
{
  "firstname": "Jean",
  "lastname": "Uwimana",
  "phoneNumber": "+250781234567",
  "countryCode": "RW",
  "email": "jean.uwimana@example.com",
  "password": "<user-chosen-password>",
  "optedIn": true
}
```

```json
{
  "success": true,
  "message": null,
  "data": {
    "message": "Registration successful. Please verify OTP.",
    "userId": "11111111-1111-1111-1111-111111111111",
    "phoneNumber": "+250781234567"
  }
}
```

### SIGN IN

```json
{
  "emailOrPhoneNumber": "+250781234567",
  "password": "<password>",
  "mfaCode": null,
  "captchaToken": null
}
```

```json
{
  "success": true,
  "data": {
    "jwtToken": "<jwt>",
    "refreshToken": "<refresh>",
    "userId": "11111111-1111-1111-1111-111111111111",
    "roles": [{ "id": "...", "name": "USER" }],
    "accountStatus": "ACTIVE",
    "authorities": ["ROLE_USER"],
    "requiresAdditionalVerification": false
  }
}
```

### CURRENT USER

```json
{
  "id": "11111111-1111-1111-1111-111111111111",
  "username": "jean.uwimana",
  "firstname": "Jean",
  "lastname": "Uwimana",
  "email": "jean.uwimana@example.com",
  "tinNumber": null,
  "phoneNumber": "+250781234567",
  "roleNames": ["USER"],
  "permissions": [],
  "gender": null,
  "accountStatus": "ACTIVE",
  "kycVerified": true,
  "userWalletContractAccepted": true
}
```

### APPLY FOR LOAN

```http
POST /api/lending/loans/apply
Authorization: Bearer <jwt>
Content-Type: application/json
```

```json
{
  "personal": {
    "fullName": "Jean Uwimana",
    "gender": "MALE",
    "dateOfBirth": "1990-05-12",
    "nationality": "Rwandan",
    "maritalStatus": "MARRIED",
    "nationalIdOrPassport": "1199080012345678",
    "tinNumber": "123456789",
    "primaryPhone": "+250781234567",
    "secondaryPhone": null,
    "email": "jean.uwimana@example.com",
    "residenceVillage": "Nyamirambo",
    "residenceCell": "Rugarama",
    "residenceSector": "Nyamirambo",
    "residenceDistrict": "Nyarugenge",
    "residenceProvince": "Kigali",
    "yearsAtCurrentResidence": 3
  },
  "employment": {
    "employmentStatus": "EMPLOYED",
    "employerOrBusinessName": "Example Ltd",
    "positionOrBusinessActivity": "Accountant",
    "employmentOrBusinessDurationMonths": 24,
    "averageMonthlyIncome": 850000,
    "otherMonthlyIncome": 50000,
    "otherIncomeSource": "Side freelancing",
    "workOrBusinessAddress": "Kigali",
    "workOrBusinessPhone": "+250788000111"
  },
  "loanRequest": {
    "requestedAmount": 2500000,
    "purpose": "School fees and home improvement",
    "productType": "SALARY_LOAN",
    "requestedTenureMonths": 12,
    "repaymentFrequency": "MONTHLY",
    "disbursementMethod": "MOBILE_MONEY",
    "disbursementDestination": "+250781234567"
  },
  "financialPosition": {
    "monthlySalaryOrBusinessIncome": 850000,
    "otherMonthlyIncome": 50000,
    "monthlyRent": 150000,
    "monthlyUtilities": 40000,
    "monthlySchoolFees": 100000,
    "monthlyFoodHousehold": 200000,
    "monthlyTransport": 50000,
    "monthlyExistingLoanRepayments": 0,
    "monthlyOtherExpenses": 30000
  },
  "existingLiabilities": [],
  "collateral": [],
  "guarantors": []
}
```

Minimum requested amount: **1000 RWF** (`LendingConstants.MIN_PRINCIPAL_RWF`). KYC must be verified or apply returns **409** `INVALID_STATE`.

### APPLICATION / LOAN RESPONSE (shape)

Core fields from `LoanResponse` (nested `application` mirrors apply snapshots):

```json
{
  "id": "22222222-2222-2222-2222-222222222222",
  "userId": "11111111-1111-1111-1111-111111111111",
  "reference": "LN-...",
  "principal": null,
  "interestRate": null,
  "totalPayable": null,
  "status": "PENDING",
  "finalDecision": null,
  "currency": "RWF",
  "productType": "SALARY_LOAN",
  "requestedAmount": 2500000,
  "requestedTenureMonths": 12,
  "assessmentOutcome": "MORE_INFORMATION_REQUIRED",
  "documentCompletionPercentage": 0.00,
  "outstandingPrincipal": null,
  "outstandingBalance": null,
  "outstandingTotal": null,
  "overdueAmount": null,
  "daysPastDue": null,
  "nextPaymentDate": null,
  "nextPaymentAmount": null,
  "installmentsPaid": null,
  "installmentsRemaining": null,
  "informationRequestMessage": null,
  "declineReason": null,
  "application": { },
  "assessmentSummary": { },
  "assessment": { },
  "documentSummary": {
    "requiredCount": 5,
    "providedCount": 0,
    "completionPercentage": 0.00,
    "complete": false,
    "missing": [
      "NATIONAL_ID_OR_PASSPORT",
      "PROOF_OF_INCOME",
      "BANK_OR_MOBILE_MONEY_STATEMENT",
      "PROOF_OF_RESIDENCE",
      "PASSPORT_PHOTO"
    ]
  },
  "reviewHistory": [],
  "currentRecommendation": null,
  "finalDecisionReview": null
}
```

Spring `Page` list responses include `content`, `totalElements`, `totalPages`, `number`, `size`, etc.

### ASSESSMENT

```json
{
  "id": "...",
  "loanId": "22222222-2222-2222-2222-222222222222",
  "totalMonthlyIncome": 900000,
  "totalMonthlyExpenses": 570000,
  "existingMonthlyObligations": 0,
  "disposableIncome": 330000,
  "requestedAmount": 2500000,
  "requestedTenureMonths": 12,
  "expectedInstallment": null,
  "expectedInstallmentEstimated": true,
  "kycVerified": true,
  "requiredDocumentCount": 5,
  "providedDocumentCount": 5,
  "documentCompletionPercentage": 100.00,
  "documentsComplete": true,
  "collateralPresent": false,
  "collateralDocumentsPresent": false,
  "guarantorPresent": false,
  "guarantorDocumentsPresent": false,
  "crbStatus": "NOT_CHECKED",
  "outcome": "READY_FOR_REVIEW",
  "reasons": [],
  "assessedAt": "2026-09-18T10:00:00Z"
}
```

### DOCUMENT LIST

```json
[
  {
    "id": "...",
    "loanId": "22222222-2222-2222-2222-222222222222",
    "documentType": "NATIONAL_ID_OR_PASSPORT",
    "originalFileName": "national-id.pdf",
    "contentType": "application/pdf",
    "fileSize": 245678,
    "status": "UPLOADED",
    "uploadedAt": "2026-09-18T10:05:00Z",
    "verifiedAt": null,
    "verifiedBy": null,
    "downloadUrl": null
  }
]
```

### RECOMMEND LOAN

```json
{
  "recommendation": "RECOMMEND_APPROVAL",
  "notes": "Income stable; docs complete.",
  "recommendedAmount": 2000000,
  "recommendedInterestRate": 2.5,
  "recommendedTenureMonths": 12,
  "recommendedRepaymentFrequency": "MONTHLY"
}
```

Only `RECOMMEND_APPROVAL` or `RECOMMEND_DECLINE` are accepted on this endpoint. Approval recommendation requires amount, rate, tenure, frequency.

### REQUEST MORE INFORMATION

```json
{ "notes": "Please upload a clearer bank statement covering the last 3 months." }
```

Sets assessment path toward more information; borrower sees `informationRequestMessage` on loan (safe message).

### APPROVE LOAN

```json
{
  "notes": "Approved per credit recommendation.",
  "approvedAmount": 2000000,
  "interestRate": 2.5,
  "tenureMonths": 12,
  "repaymentFrequency": "MONTHLY"
}
```

Result: `status: "OFFERED"` (not `APPROVED`). Agreement is generated.

### REJECT LOAN

```json
{
  "notes": "Insufficient disposable income for requested tenure."
}
```

Result: `status: "CANCELLED"`, `finalDecision: "DECLINED"`, `declineReason` populated for borrower.

### AGREEMENT

```json
{
  "id": "...",
  "loanId": "22222222-2222-2222-2222-222222222222",
  "agreementNumber": "AGR-...",
  "version": 1,
  "status": "GENERATED",
  "generatedAt": "2026-09-18T12:00:00Z",
  "borrowerAcceptedAt": null,
  "termsHash": "...",
  "terms": {
    "loanId": "...",
    "loanReference": "LN-...",
    "borrower": { },
    "loan": {
      "approvedPrincipal": 2000000,
      "monthlyInterestRate": 2.5,
      "currency": "RWF"
    },
    "fees": [],
    "repayment": { },
    "governingLaw": "Republic of Rwanda"
  },
  "fees": [],
  "staffAuthorizedAt": null,
  "staffAuthorizedBy": null,
  "borrowerAcceptedIp": null,
  "borrowerAcceptedUserAgent": null
}
```

Staff agreement GET may populate authorization / IP / UA fields; borrower GET keeps staff-only fields null.

### ACCEPT AGREEMENT

```http
POST /api/lending/loans/{id}/accept
Authorization: Bearer <jwt>
```

No body. Response `LoanResponse` with `status: "READY_TO_DISBURSE"`.  
**Does not disburse money.**

### DISBURSE

```json
{ "notes": "Disbursed to registered MoMo number." }
```

(Body optional.) Requires `READY_TO_DISBURSE`. Result `status: "DISBURSED"`. Agreement → `AUTHORIZED`.

### SCHEDULE

```json
[
  {
    "id": "...",
    "loanId": "...",
    "sequence": 1,
    "dueDate": "2026-10-18",
    "principalDue": 150000.00,
    "interestDue": 50000.00,
    "amountDue": 200000.00,
    "principalPaid": 0,
    "interestPaid": 0,
    "amountPaid": 0,
    "remainingAmount": 200000.00,
    "outstandingPrincipalAfter": 1850000.00,
    "status": "PENDING",
    "paidAt": null
  }
]
```

### REPAY

```json
{
  "amount": 200000,
  "idempotencyKey": "client-generated-uuid-optional",
  "settleEarly": false
}
```

### SETTLEMENT QUOTE

```json
{
  "loanId": "...",
  "quoteDate": "2026-09-18",
  "outstandingPrincipal": 1850000.00,
  "accruedOrOutstandingInterest": 50000.00,
  "fees": 0,
  "settlementAmount": 1900000.00,
  "convention": "..."
}
```

Early settle:

```json
{
  "amount": 1900000.00,
  "settleEarly": true,
  "idempotencyKey": "settle-..."
}
```

`amount` must **exactly** equal `settlementAmount` or **400** `INVALID_ARGUMENT`.

### PORTFOLIO SUMMARY

```json
{
  "totalLoans": 120,
  "pendingApplications": 15,
  "offeredLoans": 4,
  "readyToDisburse": 2,
  "activeLoans": 60,
  "overdueLoans": 8,
  "defaultedLoans": 1,
  "paidLoans": 30,
  "totalPrincipalDisbursed": 150000000,
  "totalOutstanding": 90000000,
  "totalOverdue": 3500000,
  "totalRepaid": 60000000,
  "dueTodayCount": 5,
  "dueTodayAmount": 1200000,
  "dueNext7DaysCount": 18,
  "dueNext7DaysAmount": 4500000
}
```

### UPCOMING PAYMENTS

```json
[
  {
    "loanId": "...",
    "repaymentId": "...",
    "borrowerUserId": "...",
    "sequence": 2,
    "dueDate": "2026-09-20",
    "remainingAmount": 200000,
    "status": "PENDING",
    "productType": "SALARY_LOAN"
  }
]
```

### OVERDUE LOAN LIST

```http
GET /api/lending/admin/loans?overdueOnly=true&page=0&limit=20
```

Or `status=OVERDUE`.

---

## 10. Multipart document upload

```http
POST /api/lending/loans/{loanId}/documents
Authorization: Bearer <jwt>
Content-Type: multipart/form-data
```

| Part / param | Name | Notes |
|--------------|------|-------|
| Query/form field | `documentType` | `LoanDocumentType` enum |
| File part | `file` | `@RequestPart("file")` |

### Allowed MIME types

`image/jpeg`, `image/png`, `image/gif`, `application/pdf`

### Max size

Default **10 MB** (`lending.documents.max-file-size-bytes`, default `10485760`).

### Document status (`LoanDocumentStatus`)

| Value | Meaning |
|-------|---------|
| `UPLOADED` | Received; counts toward completeness |
| `VERIFIED` | Staff verified; counts toward completeness |
| `REJECTED` | Rejected; type treated missing unless a newer UPLOADED/VERIFIED exists |

---

## 11. Application enums (frontend-selectable)

| Backend value | Recommended label |
|---------------|-------------------|
| **EmploymentStatus** | |
| `EMPLOYED` | Employed |
| `SELF_EMPLOYED` | Self-employed |
| `BUSINESS_OWNER` | Business owner |
| `CASUAL_WORKER` | Casual worker |
| `NOT_EMPLOYED` | Not employed |
| **KredixLoanProductType** | |
| `MORTGAGE_FINANCE` | Mortgage finance |
| `SALARY_LOAN` | Salary loan |
| `BUSINESS_LOAN` | Business loan |
| `EMERGENCY_LOAN` | Emergency loan |
| `ASSET_FINANCING_LEASING` | Asset financing / leasing |
| `OTHER` | Other |
| **RepaymentFrequency** | |
| `DAILY` | Daily |
| `WEEKLY` | Weekly |
| `BI_WEEKLY` | Bi-weekly |
| `MONTHLY` | Monthly |
| **LoanDisbursementMethod** | |
| `BANK_TRANSFER` | Bank transfer |
| `MOBILE_MONEY` | Mobile money |
| **CollateralOwnershipType** | |
| `PERSONAL` | Personal |
| `JOINT` | Joint |
| `THIRD_PARTY` | Third party |
| **ApplicantGender** | |
| `MALE` | Male |
| `FEMALE` | Female |
| `OTHER` | Other |
| **MaritalStatus** | |
| `SINGLE` | Single |
| `MARRIED` | Married |
| `DIVORCED` | Divorced |
| `WIDOWED` | Widowed |

Do not rename backend enum values in requests.

---

## 12. Document enums and requirements

### All `LoanDocumentType` values

| Group | Values |
|-------|--------|
| **Personal** | `NATIONAL_ID_OR_PASSPORT`, `PROOF_OF_INCOME`, `BANK_OR_MOBILE_MONEY_STATEMENT`, `PROOF_OF_RESIDENCE`, `PASSPORT_PHOTO` |
| **Collateral** | `COLLATERAL_DOCUMENT` |
| **Guarantor** | `GUARANTOR_DOCUMENT` |
| **Business** | `BUSINESS_REGISTRATION`, `TIN_CERTIFICATE`, `FINANCIAL_RECORDS`, `BUSINESS_BANK_STATEMENT`, `BUSINESS_LICENSE` |
| **Other (optional types)** | `DIRECTOR_ID`, `OTHER` — exist in enum; **not** auto-required by rules |

### Implemented rules (`LoanDocumentRequirementService`)

**Always required:** personal pack (5 types above).

**If application includes collateral:** + `COLLATERAL_DOCUMENT`  
**If application includes guarantors:** + `GUARANTOR_DOCUMENT`

**Business pack** when:

- `productType == BUSINESS_LOAN`, **or**
- `productType == ASSET_FINANCING_LEASING` **and** employment is `SELF_EMPLOYED` or `BUSINESS_OWNER`

There is **no** dedicated “document requirements” endpoint. Prefer:

- `LoanResponse.documentSummary.missing`
- Assessment `requiredDocumentCount` / `documentsComplete` / `reasons`

---

## 13. Assessment contract

### `AssessmentOutcome` (not `LoanStatus`)

| Value | Meaning |
|-------|---------|
| `MORE_INFORMATION_REQUIRED` | Docs/info incomplete — borrower should upload / respond |
| `REVIEW_REQUIRED` | Needs human attention (e.g. flags) |
| `READY_FOR_REVIEW` | Package complete enough for staff queue — **not** approval |

### Assessment API fields (`LoanAssessmentResponse`)

`id`, `loanId`, `totalMonthlyIncome`, `totalMonthlyExpenses`, `existingMonthlyObligations`, `disposableIncome`, `requestedAmount`, `requestedTenureMonths`, `expectedInstallment`, `expectedInstallmentEstimated`, `kycVerified`, `requiredDocumentCount`, `providedDocumentCount`, `documentCompletionPercentage`, `documentsComplete`, `collateralPresent`, `collateralDocumentsPresent`, `guarantorPresent`, `guarantorDocumentsPresent`, `crbStatus`, `outcome`, `reasons`, `assessedAt`

`crbStatus`: `NOT_CHECKED` | `PENDING` | `CLEAR` | `FLAGGED` (CRB is placeholder in MVP).

---

## 14. Staff review contract

| Concept | What it is |
|---------|------------|
| **System assessment** | Automatic `AssessmentOutcome` + financial snapshot |
| **Staff recommendation** | `LoanReviewType.CREDIT_REVIEW` with `RECOMMEND_APPROVAL` / `RECOMMEND_DECLINE` |
| **Request information** | Review with `REQUEST_MORE_INFORMATION` via dedicated endpoint |
| **Final decision** | Approve / reject APIs; review type `FINAL_DECISION` with `APPROVED` / `DECLINED` |
| **LoanStatus** | Operational state of the loan |

`LoanReviewRecommendation` enum: `RECOMMEND_APPROVAL`, `RECOMMEND_DECLINE`, `REQUEST_MORE_INFORMATION`, `APPROVED`, `DECLINED`.

`LoanFinalDecision`: `APPROVED`, `DECLINED`.

---

## 15. Agreement contract

### `LoanAgreementStatus`

`GENERATED` → `ACCEPTED` (borrower accept) → `AUTHORIZED` (on disburse) · `VOIDED` (decline / void)

| Loan status | Agreement |
|-------------|-----------|
| `OFFERED` | Borrower retrieves agreement (`GENERATED`) |
| Accept | Agreement `ACCEPTED`, loan `READY_TO_DISBURSE` |
| Disburse | Agreement `AUTHORIZED`, loan `DISBURSED` |

**Acceptance does not move money.** Only staff disbursement does.

Response fields: see §9 AGREEMENT. `terms` is a structured map snapshot (borrower, loan terms, fees, repayment summary, collateral, guarantors, governing law).

---

## 16. Repayment contract

### Schedule item fields (`RepaymentScheduleItem`)

`id`, `loanId`, `sequence`, `dueDate`, `principalDue`, `interestDue`, `amountDue`, `principalPaid`, `interestPaid`, `amountPaid`, `remainingAmount`, `outstandingPrincipalAfter`, `status`, `paidAt`

### `RepaymentStatus`

| Value | Meaning |
|-------|---------|
| `PENDING` | Not paid |
| `PARTIAL` | Partially paid |
| `PAID` | Fully paid |
| `OVERDUE` | Past due with remaining balance |

### History (`RepaymentHistoryItem`)

`id`, `amount`, `principalAllocated`, `interestAllocated`, `outstandingBalanceAfter`, `paymentReference`, `paidAt`

---

## 17. Loan operational fields (cards / dashboard)

Use these **as returned** on `LoanResponse` (do not recompute):

| Field | Use |
|-------|-----|
| `outstandingPrincipal` | Principal remaining |
| `outstandingBalance` | Alias of `outstandingTotal` for borrower cards |
| `outstandingTotal` | Total outstanding |
| `totalPaid` | Cumulative paid |
| `nextPaymentDate` | Next due date |
| `nextPaymentAmount` | Next installment amount |
| `overdueAmount` | Overdue remaining |
| `daysPastDue` | DPD |
| `installmentsPaid` | Count paid |
| `installmentsRemaining` | Count remaining |

Also useful: `status`, `productType`, `currency`, `reference`, `informationRequestMessage`, `declineReason`.

---

## 18. IMPORTANT — financial display rules

**THE FRONTEND MUST NOT RECALCULATE FINANCIAL VALUES.**

Backend is authoritative for interest, installments, principal/interest split, total payable, outstanding principal/balance, overdue amount, days past due, settlement amount, and assessment financials.

### Monetary representation

- Currency field: typically **`"RWF"`**
- Amounts are JSON numbers (`BigDecimal`) — whole RWF or decimal as returned
- Format for display only, e.g. **`RWF 2,500,000`**, without changing the numeric value sent back on repay

### Interest method display (policy / KFS alignment)

| Backend enum (`interestCalculationMethod`) | Customer-facing label |
|--------------------------------------------|------------------------|
| `REDUCING_BALANCE` | Declining Balance |
| `FLAT_RATE` | Flat Rate (legacy only) |

Do **not** rename the API enum. New Kredix loans use declining balance; rates are **monthly** percentages as returned by the API.

### Key Facts Statement (KREDIX-13)

KFS is a **pre-contract disclosure** artifact, separate from the loan agreement.

- Generated automatically on final approval (before agreement), from the same approved terms / schedule / fees.
- `GET /api/lending/loans/{loanId}/key-facts` — owner only; first retrieval sets `presentedAt`.
- `POST /api/lending/loans/{loanId}/key-facts/acknowledge` — optional explicit acknowledgement.
- Agreement accept **requires** KFS to exist and records `acknowledgedAt` if not already set.
- Display `interestTypeDisplay` and all totals from the response — **do not recalculate**.
- Repayment dates may be flagged `repaymentDatesProvisional: true` until disbursement.

### Maker-checker (disbursement)

The staff member who **finally approved** the loan (`approvedBy`) **cannot** disburse it. A different Trust Admin must call disburse. Same-actor attempts return **409 INVALID_STATE**.

### Manual bank disbursement confirmation (V1)

Kredix does **not** send money to banks.

1. Staff completes the bank transfer **outside** Kredix.  
2. A different authorized staff member opens the loan and submits **Confirm Bank Disbursement** / **Record Disbursement** (never label the button “Send Money”).  
3. Request body must include payout evidence:

```json
{
  "method": "BANK_TRANSFER",
  "bankName": "Bank of Kigali",
  "transactionReference": "FT123456789",
  "externalPaidAt": "2026-09-18T14:30:00Z",
  "destinationAccountMasked": "****1234",
  "notes": "Optional ops note"
}
```

4. UI must warn: *“Confirm that the bank transfer has already been completed before recording the loan as disbursed.”*  
5. Server posts the internal ledger and sets `DISBURSED`. Amount and actors are not accepted from the client.

See [`KREDIX_DISBURSEMENT_MODEL.md`](./KREDIX_DISBURSEMENT_MODEL.md).

---

## 19. Repayment flow

1. Loan detail → `GET .../schedule`
2. Borrower chooses amount (≤ outstanding for normal repay)
3. `POST .../repay` with `{ amount, idempotencyKey?, settleEarly? }`
4. Refresh loan + schedule + repayment-history

**Overpayment:** normal repay with `amount` > outstanding → **400**  
`"Payment exceeds outstanding balance of {outstanding}"`

**Early settlement:**

1. `GET .../settlement-quote`
2. Show quote (`settlementAmount`, convention text)
3. `POST .../repay` with `settleEarly: true` and **exact** `settlementAmount`

Repayable statuses only: `DISBURSED`, `ACTIVE`, `OVERDUE`, `DEFAULTED`.

---

## 20. Error handling

### Lending (`ErrorResponse`)

```json
{
  "success": false,
  "message": "human readable",
  "code": "INVALID_ARGUMENT | INVALID_STATE | NOT_FOUND | VALIDATION_FAILED",
  "status": 400
}
```

| HTTP | Typical cause | `code` |
|------|---------------|--------|
| 400 | Bad args / validation / overpay | `INVALID_ARGUMENT` or `VALIDATION_FAILED` |
| 404 | Missing loan/resource | `NOT_FOUND` |
| 409 | Illegal lifecycle state / KYC required | `INVALID_STATE` |

Examples:

```json
{
  "success": false,
  "message": "KYC verification is required before submitting a loan application",
  "code": "INVALID_STATE",
  "status": 409
}
```

```json
{
  "success": false,
  "message": "Payment exceeds outstanding balance of 1900000.00",
  "code": "INVALID_ARGUMENT",
  "status": 400
}
```

### Auth (`ApiResponse`)

```json
{ "success": false, "message": "...", "data": null }
```

Validation may put a field map in `data`.

### Gateway 401

```json
{
  "errorCode": "401",
  "success": "false",
  "message": "Unauthorized!",
  "data": null,
  "date": "..."
}
```

### Frontend guidance

| Status | UI |
|--------|----|
| 401 | Clear session or refresh token per auth flow; re-login |
| 403 | Access denied (permission/role) |
| 404 | Resource unavailable |
| 409 | Show `message` as business-state error |
| 400 | Show `message` / validation text |

403 from Spring Security may not use `ErrorResponse` shape — treat non-JSON/body variants as access denied.

---

## 21. Status → UI guidance

| LoanStatus | Meaning | Borrower UI | Staff UI |
|------------|---------|-------------|----------|
| `PENDING` | Submitted / in review | Track status; upload docs; view assessment | Queue; review; recommend; approve/reject (TA) |
| `OFFERED` | Terms offered | View agreement; Accept / Decline | View offer; wait for acceptance |
| `READY_TO_DISBURSE` | Accepted; awaiting payout | Waiting for disbursement | Trust Admin: Disburse |
| `DISBURSED` | Funds moved | Schedule may be active; repay soon | Monitor |
| `ACTIVE` | Performing | Schedule / repay | Portfolio |
| `OVERDUE` | Past-due installments | Repay overdue; show DPD | Follow-up / monitoring |
| `DEFAULTED` | Defaulted (if job enabled) | Can still repay toward PAID | Collections monitoring |
| `PAID` | Settled | Closed / success | Closed |
| `CANCELLED` | Declined or borrower declined | Show `declineReason` if present | Closed declined |
| `EXPIRED` | Offer expired | Re-apply / contact support | Historical |
| `APPROVED` | Enum only | Do not expect as live status after approve | — |

---

## 22. Assessment → UI guidance

| AssessmentOutcome | Meaning | Suggested UI |
|-------------------|---------|--------------|
| `MORE_INFORMATION_REQUIRED` | Incomplete / rejected docs or info | Show `documentSummary.missing` / reasons; upload CTA |
| `REVIEW_REQUIRED` | Needs staff attention | “Under review” |
| `READY_FOR_REVIEW` | Ready for staff decision | “Submitted — awaiting decision” — **not** “approved” |

---

## 23. RECOMMENDED FRONTEND STRUCTURE — NOT API CONTRACT

### Borrower

```text
/login
/register
/kyc
/apply
/loans
/loans/:id
/loans/:id/documents
/loans/:id/agreement
/loans/:id/repayments
```

### Staff

```text
/staff/applications
/staff/applications/:id
/staff/disbursements
/staff/loans
/staff/monitoring
/staff/monitoring/upcoming
```

Route by `roleNames`: `USER` → borrower app; `CREDIT_OFFICER` / `TRUST_ADMIN` → staff app (hide approve/disburse for officer).

---

## 24. Frontend state guidance (refresh after mutations)

| After… | Refresh |
|--------|---------|
| Upload document | documents + assessment (+ loan) |
| Assessment refresh | assessment + loan |
| Recommend / request info | reviews + loan |
| Approve / reject | loan (+ schedule/agreement if approved) |
| Accept / decline agreement | loan + agreement |
| Disburse | loan + agreement + schedule |
| Repay | loan + schedule + repayment history |
| Document status patch | documents + assessment + loan |

No framework prescription — any client cache invalidation pattern works.

---

## 25. Security rules for frontend team

- Never call internal **transaction-service** loan endpoints
- Never treat UI permission checks as security
- Never store JWT secret, internal API keys, AWS credentials, DB/Kafka secrets in frontend
- Never expose Persona **secret** — only `template_id` + `environment` from persona-config
- Do not calculate approval decisions client-side
- Do not invent or PATCH loan statuses from the client
- Send JWT via `Authorization: Bearer`
- Respect owner boundaries (borrower APIs) vs staff `/admin` APIs

---

## 26. Environment handoff

| Variable (example) | Who needs it | Notes |
|--------------------|--------------|-------|
| API gateway base URL | Frontend | Required |
| Persona `template_id` / `environment` | Frontend | Prefer fetch from `/api/auth/kyc/persona-config` |
| CORS origin alignment | Ops | Frontend origin must be allowed |

### Frontend does **not** need

JWT signing secret, internal API key, AWS keys, DB passwords, Kafka credentials, Persona API secret, gateway admin secrets.

---

## 27. Known MVP limitations

These are intentional / deferred — core flows still work:

- No real Bank/MoMo **external payout rail** beyond internal ledger disbursement path
- Staff alert fan-out not fully productized
- **Late penalties not calculated** (`LateFeeService` extension point only)
- CRB integration is placeholder (`crbStatus` mostly `NOT_CHECKED`)
- Partial early-prepayment schedule **recast** deferred (early settle uses quote path)
- Agreement is terms snapshot JSON — not a sophisticated e-signature/PDF product
- Kafka loan events **off** unless `kredix.kafka.loan-events-enabled=true` (legacy alias: `movasafe.kafka.loan-events-enabled`)
- Auto-defaulting **disabled** unless `lending.default-after-days` / `LENDING_DEFAULT_AFTER_DAYS` > 0

---

## 28. Integration checklist

- [ ] Can register / sign in
- [ ] Can retrieve current user (`id`, `roleNames`, `permissions`, `kycVerified`)
- [ ] Role routing works (borrower vs credit officer vs trust admin)
- [ ] KYC state displayed; Persona config loaded
- [ ] KYC-gated application handled (409 when unverified)
- [ ] Application submits with full Kredix structure
- [ ] Documents upload (multipart) and list
- [ ] Assessment displays outcomes correctly (not as approval)
- [ ] Staff queue loads with filters
- [ ] Credit officer recommendation works
- [ ] Trust admin approval / reject works
- [ ] Agreement displays; borrower accept → `READY_TO_DISBURSE`
- [ ] Trust admin disbursement works
- [ ] Final schedule loads
- [ ] Repayment works; history refreshes
- [ ] Overpayment and early-settlement errors handled
- [ ] Overdue / monitoring / portfolio / upcoming load
- [ ] 401 / 403 / 404 / 409 / 400 handled per contracts above

---

## 29. Related machine-readable map

See [`kredix-api-map.json`](./kredix-api-map.json) for a compact endpoint/enum reference generated from the same controllers and DTOs.
