# Backend handoff from the staff-portal UX fixes

**From:** frontend agents A, B and C (staff portal, `kredix-finance` repo)
**Date:** 2026-12-15
**Scope:** API changes the frontend needs. The frontend works today without them, using the workarounds described below. Remove each workaround once its item ships.

How we know: items marked **Seen live** were observed on 2026-12-15 against `api.kredixfinance.com`, using real staff accounts (officer, MD, committee) on GET requests only. The other items come from the UX audit and code reading.

## Priority summary

| # | Item | Priority | Why |
|---|---|---|---|
| 10 | Loan list returns `currentRecommendation: null` for every loan | **High** | Role queues are wrong without it; the frontend now makes one extra request per pending loan |
| 3 | Governance evidence accepted without a referral; `authorityLevel` not validated | **High** | Governance control enforced only in the UI |
| 11 | `sortBy=requestedAmount` returns 500 | Medium | Should be a sort or a 400, never a 500 |
| 1 | Score not readable by MD and committee | Medium | Decision makers can't see the credit score |
| 5 | `totalOutstanding` includes undisbursed offers | Medium | Dashboard figure is overstated |
| 13 | KYC status returns 403 for MD and committee | Medium | KYC card fails on the application page |
| 9 | Checklist and conflict-of-interest policy not enforced | Medium | Recommendation submitted with 0 checklist answers |
| 2, 4, 6, 7, 8, 12, 14 | See below | Low or medium | |

---

## New items found in the live check

### 10. `currentRecommendation` is always `null` on the loan list (Seen live)

- `GET /api/lending/admin/loans?status=PENDING…` returns `"currentRecommendation": null` for every loan, including one with an active `RECOMMEND_DECLINE`.
- `GET /api/lending/admin/loans/{id}` returns the full object for the same loan (`id`, `reviewType`, `recommendation`, `reviewerName`, `notes`, `recommendedAmount`, `createdAt`, …).
- **Impact:** the officer queue ("needs your recommendation") and the MD queue ("awaiting referral") are built from the list.
- **Current workaround:** the frontend treats `null` as unknown and calls `GET /admin/loans/{id}` for each pending loan, at most 20 per load, then shows "Queue may be incomplete". See `src/utils/staffQueues.js` (`loadStaffQueues`, `getLoan`).
- **Ask:** populate `currentRecommendation` on the list response, with the same shape as the detail response, or at least `recommendation` and `createdAt`. A stale indicator would also help (`recommendationStale` or a status).

### 11. Sorting by `requestedAmount` returns 500 (Seen live)

- `GET /api/lending/admin/loans?page=0&limit=20&sortBy=requestedAmount&order=desc` returns **500 Internal Server Error**. `sortBy=createdAt` works.
- **Current workaround:** the Applications list sorts by amount only within the loaded page (`src/utils/applicationList.js`, `APPLICATION_SORTS`).
- **Ask:** support `requestedAmount` as a sort field, or reject unsupported `sortBy` values with a **400** that lists the allowed fields. Please also check other unsupported fields for the same 500.

### 12. CORS no longer allows localhost (Seen live)

- The preflight for `POST /api/auth/open/signin` from origin `http://localhost:3000` fails ("does not have HTTP ok status").
- `docs/BACKEND-CORS-VERCEL-HANDOFF.md` expects `http://localhost:3000` and `http://localhost:5173` to be allowed.
- We worked around it with a temporary local Vite proxy for a read-only check. It wasn't committed.
- **Ask:** confirm whether removing localhost was intentional. If local development against this gateway is expected, restore the localhost origins; otherwise, point us to a staging gateway.

### 13. KYC status returns 403 for MD and committee (Seen live)

- `GET /api/auth/kyc/status/{userId}` returns **403** for the managing director and credit committee accounts when they open an application. The officer's response wasn't captured.
- It's called by `src/components/staff/review/StaffKycStatusCard.jsx`.
- **Ask:** grant read access to staff who can `VIEW_ALL_LOANS`, or tell us which permission is intended so the frontend can hide the card for other roles.

### 14. Pre-application: required documents and link to the loan

- **Current workaround:** the frontend matches a pre-app to its application by the same borrower account, product and amount, and uses its own required-documents list (`src/utils/preAppMatch.js`).
- **Ask:** add `requiredDocuments` and `loanId` (the resulting application, when one exists) to the pre-application response.

---

## Existing items (numbering from `docs/agent-briefs/README.md`)

### 1. Score readable by MD and committee
- `GET …/ratios` requires `APPRAISE_LOAN_SECURITY`, so the MD and committee can't see the score they decide on.
- The frontend no longer calls it for those roles and shows "Score not available to your role yet" (Seen live).
- **Ask:** allow reading the ratios result with `VIEW_ALL_LOANS`, or add a read-only score summary to the loan response (score, band, recommendation, scored at, stale flag).

### 2. Content hash on loan documents
- Duplicate-upload detection currently matches on file name and size. In the live case, one file was attached under six document types and all were marked verified.
- The Key Fact Statement response already has `contentHash`; documents don't.
- **Ask:** add `contentHash` (and keep `fileSize`) on `LoanDocumentResponse`. Consider warning or blocking on verification when the same hash is already verified under another type.

### 3. Governance evidence: referral and authority checks (governance control)
- In the audit, the committee could record governance evidence before the MD referral. The frontend now blocks this and validates the form, but those are UI checks only.
- **Ask:** on `POST …/governance-decisions`:
  - reject the request when there's no current committee referral (409 with a blocker code);
  - reject an `authorityLevel` that differs from `approval-authority.requiredAuthority` when that's configured;
  - reject `decisionDate` in the future.
- Also note that `GET …/approval-authority` returns `requiredAuthority: null` in production, so no authority is configured.

### 4. MD "return to officer"
- The MD can only refer. There's no API action to send a file back to the officer or to decide within MD limits, so the frontend copy no longer promises one.
- **Ask:** add a return-to-officer action if the business wants it.

### 5. `totalOutstanding` includes undisbursed offers (Seen live)
- The portfolio summary counted an OFFERED, undisbursed loan as outstanding.
- **Current workaround:** the frontend shows "Disbursed loans only. Excludes N offers not yet paid out" by computing from `outstandingOnly=true` (one page of up to 100 loans).
- **Ask:** exclude loans that haven't been disbursed from `totalOutstanding`, or return a separate disbursed-only total.

### 6. Key Fact Statement and approver (mostly resolved on the frontend)
- **Resolved:** the frontend now reads the actual field names (Seen live): KFS `loanTenureMonths`, `totalFeesAndCharges`, `loanAmount`, `presentedAt`; loan `approvedTenureMonths`, `approvedPrincipal`.
- **Still open:**
  - Document the `LoanKeyFactsResponse` fields, especially the total cost of credit field, which we couldn't identify.
  - Add `approvedBy` / `approvedByName` / `approvedAt` to the loan response. The approver is currently taken from the governance decision.

### 7. Queue filters on the loan list
- `referredToCommittee=true` appears to filter correctly (Seen live). One pending, unreferred loan became 0 results. The positive case is unconfirmed because no file was referred.
- **Ask:** confirm that it means "has a current, non-superseded referral". See also item 10.

### 8. Committee-minutes document type
- The governance form's `evidenceDocumentId` can only point at borrower documents.
- **Ask:** add a document type for committee minutes or resolutions that staff can upload.

### 9. Policy enforcement
- A recommendation was accepted with 0 of 49 checklist answers saved and a 41-character note.
- The frontend now requires reason categories for a decline and a justification of at least 40 characters, and warns when the checklist is incomplete. These are UI checks only.
- **Ask:** decide and enforce the checklist policy and a conflict-of-interest block (for example, a staff account linked to the applicant) on `POST …/recommend`.
- The request body is unchanged. Decline reasons are sent at the start of `notes` as `"Reasons: …. <text>"`, because `RecommendLoanRequest` has no reason field. A structured `reasonCategories` field would be better.

---

## Contract notes (no change needed, for your awareness)

- **Request bodies unchanged:** governance evidence still sends `{authorityLevel, decision, decisionReference, meetingReference?, decisionDate?, notes?, evidenceDocumentId?}`. The form now requires `decisionDate`.
- **New frontend reads, all GET:**
  - `GET …/appraisal-checklist` for MD and committee (documented as `VIEW_ALL_LOANS`);
  - `GET /admin/loans/{id}` per pending loan for queues (item 10);
  - `GET …/committee-referral` per loan as a fallback when the referral filter looks ignored.
- **Document upload:** the staff picker will be limited to the types the API accepts. The borrower page `src/pages/LoanDocuments.jsx` still offers values the API rejects (ID front/back, Passport, a 6-month statement option). That's a frontend fix, but please confirm the accepted list.
