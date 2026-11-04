# Kredix frontend changelog

What the frontend must change relative to the earlier loan contract (apply, documents, simple approve, agreement accept without version/hash, S3-style download, wallet credit on disburse).

## Frontend changes that must not be missed

1. Do not prefetch `GET /api/lending/loans/{loanId}/offer` or borrower `GET .../key-facts`. Both mark the KFS `PRESENTED`.
2. `POST .../accept` must send `agreementVersion` and `termsHash` copied from the offer or agreement. Do not hash on the client.
3. Successful approval sets loan `status` to `OFFERED`, not `APPROVED`. `APPROVED` remains an enum value the approval path does not use.
4. `READY_TO_DISBURSE` means the borrower accepted. Money has not been sent.
5. Disbursement UI is **Confirm disbursement** / **Record external payout**, not Send Money.
6. Disbursement does not increase borrower `walletBalance`.
7. Download files with authenticated `GET .../documents/{documentId}/content`. `downloadUrl` is always null. No S3 URL.
8. Collateral and guarantor **acceptance** is a staff assessment (`PENDING` / `ACCEPTED` / `REJECTED`). It is not document `VERIFIED` and not security perfection.
9. Render `blockers[]` from approval and disbursement `409` responses. Do not reimplement those rules.
10. Do not call notification-service send endpoints. PROD-03 is not done.

## KREDIX-RATIOS-01 — RATIOS 5 Cs appraisal, staff pilot (additive)

Full contract, examples and rendering guide: `docs/frontend/KREDIX-RATIOS-PILOT.md`.

- New **staff** routes under `/api/lending/admin/loans/{loanId}`: `GET /ratios`, `GET /ratios/prefill`, `GET /ratios/results`, `PUT /ratios/inputs` (body `{ version, inputs }`), `POST /ratios/evaluate`. **All require `APPRAISE_LOAN_SECURITY`**, reads included. `VIEW_LOAN_FINANCIALS` alone is not enough.
- **Advisory only.** The result (`DENY` / `INCOMPLETE` / `NOT_RECOMMENDED` / `REVIEW` / `RECOMMEND`, grade A-E) never changes the loan, approval or committee flow. Label it "System recommendation (advisory)".
- **Staff-only.** Never show RATIOS data to borrowers: inputs include spouse and guarantor finances.
- **Off by default** (`pilotEnabled` in `GET /ratios`). Editing only for `PENDING` / `AWAITING_BORROWER_INFORMATION` loans with product `ASSET_FINANCING_LEASING`. Otherwise `409` with `RATIOS_DISABLED`, `RATIOS_LOAN_NOT_APPRAISABLE` or `RATIOS_PRODUCT_NOT_IN_PILOT`.
- Inputs use optimistic versioning: send `version` from the last response (`null` first). `409 RATIOS_INPUTS_CHANGED` means reload.
- Do not send or compute the installment, loan amount, total repayable or collateral value. The server computes them (5% per month pilot rate; sum of accepted collateral forced-sale values).
- Results include `explanations` (titles, explanations and next steps keyed by code; wording `DRAFT`) alongside `result.explanation[]` (lines with the figures).
- New codes: `RATIOS_DISABLED`, `RATIOS_RULES_NOT_APPROVED`, `RATIOS_LOAN_NOT_APPRAISABLE`, `RATIOS_PRODUCT_NOT_IN_PILOT`, `RATIOS_INPUTS_CHANGED`, `RATIOS_INPUTS_MISSING` (409), and `RATIOS_INVALID_INPUT` (400).

## KREDIX-ON-BEHALF-01 — Officers submit documents for borrowers (additive)

For borrowers who hand their papers to an officer instead of using the app. Details and examples: `docs/frontend/KREDIX-BACKEND-REFERENCE.md` section 1, and "Staff acting for the borrower" in the integration guide.

- New enum `DocumentReceivedVia`: `IN_PERSON`, `WHATSAPP`, `EMAIL`, `PHONE`, `OTHER`.
- New staff route `POST /api/lending/admin/loans/{loanId}/information-requests/{requestId}/staff-response` (`UPLOAD_STAFF_LOAN_DOCUMENT`), body `{ receivedVia, message?, documentIds? }`. Same transitions as a borrower response (`OPEN → RESPONDED`, loan back to `PENDING`). Can link staff uploads and the borrower's own uploads from the current round. The same officer may then resolve or return it.
- New staff route `POST /api/lending/admin/pre-applications/{id}/documents` (`UPLOAD_STAFF_LOAN_DOCUMENT`), multipart `documentType`, `receivedVia`, `file`. `CLAIMED` pre-applications only (`409 INVALID_STATE` otherwise; `409 DRAFT_NOT_EDITABLE` after submit).
- **Changed:** `POST /api/lending/admin/loans/{loanId}/documents` accepts an optional `receivedVia` form field.
- New response fields: `LoanDocumentResponse.receivedVia`, `LoanApplicationDraftDocumentResponse.origin` and `.receivedVia`, `InformationRequestResponse.events[].receivedVia`. A `RESPONDED` event can now have `actorKind: "STAFF"`.
- **Behaviour fix:** officer-attached draft files keep `origin: "STAFF_EXTERNAL"` on the loan after submit. Previously every draft file became `BORROWER_UPLOAD`.
- Borrowers can delete officer-attached draft files with the existing draft document `DELETE`.
- Borrowers are notified: "Documents added by your loan officer" (SMS and in-app).
- **Corrected:** the integration guide's roles table now matches the code (`VERIFY_LOAN_DOCUMENT`, `APPRAISE_LOAN_SECURITY`, the `LOAN_OFFICER` / `MANAGING_DIRECTOR` / `CREDIT_COMMITTEE` / `ACCOUNTANT` roles). Condition changes need `APPROVE_LOAN`; `DISBURSE_LOAN` alone does not authorize them.

## KREDIX-MORE-INFO-01 — Information requests

- New `LoanStatus` value `AWAITING_BORROWER_INFORMATION` (borrower and staff). Pre-decision only. Not the assessment outcome `MORE_INFORMATION_REQUIRED`.
- **Behaviour change:** `POST /api/lending/admin/loans/{loanId}/request-information` now moves the loan to `AWAITING_BORROWER_INFORMATION`. Response type unchanged.
- Staff: `POST/GET /api/lending/admin/loans/{loanId}/information-requests`, `POST .../{requestId}/return|resolve|cancel` (`DEFER_LOAN`; list needs `VIEW_ALL_LOANS`). Filter `informationResponseReceived=true`.
- Borrower: `GET /api/lending/loans/{loanId}/information-requests`, `POST .../{requestId}/response` (upload files first, then link ids).
- `LoanResponse` adds `activeInformationRequestId` and `informationRequestStatus`. `PortfolioSummaryResponse` adds `awaitingBorrowerInformation`.
- New 409 codes: `INFORMATION_REQUEST_NOT_ALLOWED`, `INFORMATION_REQUEST_ALREADY_ACTIVE`, `INFORMATION_REQUEST_INVALID_STATE`, `INFORMATION_REQUEST_CONFLICT`, `INFORMATION_REQUEST_UNRESOLVED`, `CREDIT_RECOMMENDATION_STALE`. New readiness blockers `INFORMATION_REQUEST_UNRESOLVED`, `CREDIT_RECOMMENDATION_STALE`.
- After a request closes, approval needs a new officer recommendation, a new referral and new committee evidence. Rejection stays available while a request is open.
- `informationRequestMessage` is cleared when the borrower responds and set again if staff return the request. Show request details from `GET .../information-requests`, not from the message alone.

## KREDIX-LOAN-RESUME-01 — Resumable application drafts (additive)

- New borrower routes under `/api/lending/application-drafts`: create or resume, `GET /current`, `PATCH` sections, draft documents, discard, and `POST .../{id}/submit`. See "Application drafts" in the integration guide.
- `POST /loans/apply`, `LoanResponse`, the loan document routes, assessment and information requests are **unchanged**.
- Draft submit applies the same rules as apply and returns the same `LoanResponse`. A retried submit returns the same loan; apply does not have this protection.
- Drafts are invisible to staff and are not loans. No new `LoanStatus`.
- New codes: `404 NO_ACTIVE_DRAFT`, `409 DRAFT_VERSION_CONFLICT` (with `currentVersion`), `409 DRAFT_NOT_EDITABLE`. Error bodies gain an optional `currentVersion` field (null otherwise).
- Documents remain optional at submit. That policy has not changed.

## FIX-01 — Approval readiness

`POST /api/lending/admin/loans/{id}/approve` returns HTTP `409` `LOAN_NOT_READY_FOR_APPROVAL` with `blockers[]` when credit gates fail. There is no separate readiness GET. Show the blocker codes instead of a generic error.

## FIX-02 — Collateral and guarantor assessment

New staff APIs:

- `GET/PUT /api/lending/admin/loans/{loanId}/collateral/{collateralId}/assessment`
- `GET /api/lending/admin/loans/{loanId}/collateral-assessments`
- `GET/PUT /api/lending/admin/loans/{loanId}/guarantors/{guarantorId}/assessment`
- `GET /api/lending/admin/loans/{loanId}/guarantor-assessments`

Keep document verification, assessment acceptance, and later perfection/guarantee conditions as separate UI states.

## FIX-03 — Conditions and disbursement readiness

Approval `decision` may be `APPROVED_WITH_CONDITIONS` with a `conditions` array.

- `GET/POST /api/lending/admin/loans/{loanId}/conditions`
- `PATCH /api/lending/admin/loans/{loanId}/conditions/{conditionId}` (`SATISFIED`, `WAIVED`, `PENDING`)
- `GET /api/lending/admin/loans/{loanId}/disbursement-readiness`

Use both `ready` and `readyForCurrentActor`. Waiver is not available to credit officers.

## FIX-04 — Approval authority and governance

- `GET /api/lending/admin/loans/{loanId}/approval-authority`
- `GET/POST /api/lending/admin/loans/{loanId}/governance-decisions`

Handle `409 APPROVAL_AUTHORITY_NOT_CONFIGURED` and `403` authority/governance codes. Do not hardcode amount thresholds. Governance is an offline evidence record, not in-app voting.

## FIX-05 — Product underwriting

`GET /api/lending/admin/loans/{loanId}/underwriting` is read-only.

Collect product evidence the API checks:

- Mortgage: accepted collateral valuation with positive market value
- Leasing: verified `ASSET_QUOTATION`
- Business: business pack including verified `DIRECTOR_ID`
- Salary: verified `EMPLOYMENT_CONFIRMATION`

New document types: `EMPLOYMENT_CONFIRMATION`, `ASSET_QUOTATION`.

## FIX-06 — KFS, agreement, final terms

- Offer: `GET /api/lending/loans/{loanId}/offer` (borrower open only)
- Accept body: `{ "agreementVersion", "termsHash" }`
- Stale accept: `409 AGREEMENT_VERSION_MISMATCH` — reload and review; do not auto-retry
- Same version and hash submitted again after accept is idempotent
- Accept requires the KFS to have been presented (`409 KFS_NOT_PRESENTED` otherwise)
- Accept does **not** set KFS `ACKNOWLEDGED`
- Explicit ack, if the screen needs it: `POST .../key-facts/acknowledge`
- Rate unit on the offer: `PERCENT_PER_MONTH` (`3.0` = 3% per month)
- Display fee totals from the payload only. Do not add 1% or 5%

## STORAGE-01 — Document bytes

Upload still returns metadata. Download is binary:

- `GET /api/lending/loans/{loanId}/documents/{documentId}/content`
- `GET /api/lending/admin/loans/{loanId}/documents/{documentId}/content`

PDF, JPEG, PNG, GIF. Max 10 MB. `413 PAYLOAD_TOO_LARGE` when larger.

## PROD-01 — Disbursement value path

`POST .../disburse` confirms an external bank or mobile-money payout that already happened. The ledger entry does not credit the borrower wallet. Do not show wallet balance increasing by principal.

## PROD-02 — Pindo secrets

**No frontend contract change.**

## Not in this contract

PROD-03 notification endpoint security is not implemented. Keep notification sends off the frontend.
