# Backend handoff from the staff-portal UX fixes

**From:** frontend agents A, B and C (staff portal, `kredix-finance` repo)
**Date:** 2026-12-15
**Round 1 shipped** on staging in backend commit `86e7f06` (items 3, 5, 10, 11).

**Round 2 shipped** on staging from `feat/staff-portal-handoff-round-2` (items 1, 2, 4, 6, 7, 8, 9, 12, 13, 14). The `recommendationStale` follow-up for staff list and detail is also deployed. The backend team confirmed deployment. Authenticated frontend checks remain pending.

**Optional backend follow-ups** include confirming container health before marking a deployment successful, reviewing access controls, and preserving the declared authority on committee evidence. The backend currently saves `CREDIT_COMMITTEE` even when the user declares `MANAGING_DIRECTOR`.

**Outstanding backend questions** include a dedicated committee-minutes document type (#8), conflict-of-interest enforcement and structured decline reasons (#9).

## Loan lists and access

### 10. Loan list recommendations (Shipped)

`GET /api/lending/admin/loans` now returns the latest `CREDIT_REVIEW` in `currentRecommendation`, matching loan detail. A null value means no officer recommendation yet.

### 11. Loan list sorting (Shipped)

Both lists accept `createdAt` (default), `updatedAt`, `principal`, `status`, `dueDate`, `disbursedAt`, `offeredAt` and `reference`. Other keys, including `requestedAmount`, return 400 with allowed values in `message`. Applications sort by `principal` across pages, using the requested amount until approval and the approved amount afterwards.

### 12. Local development and CORS (Answered)

Staging shares the production gateway. Localhost origins remain blocked by design. Use a deployed frontend or a local development proxy.

### 13. Borrower KYC (Answered)

`GET /api/auth/kyc/status/{userId}` returns the full record for `VIEW_ALL_LOANS` as well as `VIEW_USERS`. Staff detail uses `loan.userId`.

### 14. Pre-applications (Answered)

Staff and borrower responses include `loanId` once an application is submitted and null beforehand. Use this link directly. `requiredDocuments` covers product and employment status. Collateral and guarantor documents may be added later.

## Review and decision

### 1. Advisory score (Answered)

`GET /api/lending/admin/loans/{id}/ratios/summary` allows `VIEW_ALL_LOANS`. Show the advisory score, grade, recommendation, parameters, evaluation time and stale or unscored state. Full appraisal access still requires `APPRAISE_LOAN_SECURITY`.

### 2. Duplicate files (Answered)

Staff document lists and reviews include the SHA-256 `contentHash` when known. Borrower responses omit it. Matching hashes produce an informational warning and leave verification available.

### 3. Governance evidence checks (Shipped)
- `POST /api/lending/admin/loans/{id}/governance-decisions` already required a current MD referral (409 `REFERRAL_REQUIRED`). The earlier audit description was incorrect.
- Future decision dates now return 400. Approvals and conditional approvals below the required level return 409 `AUTHORITY_LEVEL_INSUFFICIENT`. The form accepts `MANAGING_DIRECTOR` and `CREDIT_COMMITTEE`. Escalation from MD to committee is allowed. Declines skip the minimum authority check.
- Board evidence always returns 409 `UNRESOLVED_APPROVAL_POLICY`. There is no board approval path.
- Staging returns `requiredAuthority: "MANAGING_DIRECTOR"` under one active rule covering all amounts and products.

### 4. Return to officer (Answered)

`POST /api/lending/admin/loans/{id}/return-to-officer` requires `REFER_LOAN_TO_COMMITTEE` and a nonblank `reason` of up to 2,000 characters. The loan stays pending. The current referral is invalidated, the recommendation becomes stale and officers are emailed. A new recommendation clears the stale state. History records `RETURNED_TO_OFFICER` with the reason in `notes`. Only `CREDIT_REVIEW` supplies the current recommendation.

Staff list and detail use `recommendationStale` directly for returns, information requests and checklist changes. The flag is false when there is no recommendation. Review history supplies the return reason only.

### 5. Disbursed portfolio totals (Shipped)
The portfolio summary counts only disbursed loans for outstanding, overdue, due today and due in the next seven days. Upcoming monitoring and the `outstandingOnly`, `dueBefore` and `dueAfter` filters follow the same rule. The dashboard uses `totalOutstanding` directly.

### 6. Key facts and approver (Answered)

Staff detail supplies `approvedBy`, optional `approvedByName` and `approvedAt` (the offer timestamp). They are null before approval. The total cost of credit is `totalInterestPayable + totalFeesAndCharges` from the offer or key facts.

### 7. Referral filter (Answered)

`referredToCommittee=true` selects only `CURRENT` referrals on `PENDING` or `AWAITING_BORROWER_INFORMATION` loans. Superseded, invalidated and consumed referrals are excluded. False applies no filter. The MD queue compares pending files with the current referral list.

### 8. Committee minutes (Answered, dedicated type still open)

No minutes or resolution document type was added. Continue using the existing evidence upload and `evidenceDocumentId`. A separate type would require backend support.

### 9. Recommendation checklist (Answered, policy questions remain)

Both recommendation outcomes require every answerable row in sections 1 to 7, including `S7_02`. On refusal, `POST /api/lending/admin/loans/{id}/recommend` returns 409 `APPRAISAL_CHECKLIST_INCOMPLETE` with the missing codes in `message` and makes no changes. Later checklist edits still make an existing recommendation stale.

Conflict-of-interest enforcement remains unconfirmed. Decline reasons still travel in `notes`. A structured `reasonCategories` field remains a backend request.

---

## Contract notes (no change needed, for your awareness)

- **Governance request unchanged:** governance evidence still sends `{authorityLevel, decision, decisionReference, meetingReference?, decisionDate?, notes?, evidenceDocumentId?}`. The form now requires `decisionDate`.
- **New frontend reads, all GET:**
  - `GET …/appraisal-checklist` for MD and committee (documented as `VIEW_ALL_LOANS`);
  - `GET /api/lending/admin/loans?status=PENDING&referredToCommittee=true` for current referrals.
- **Document upload:** the staff picker will be limited to the types the API accepts. The borrower page `src/pages/LoanDocuments.jsx` still offers values the API rejects (ID front/back, Passport, a 6-month statement option). That's a frontend fix, but please confirm the accepted list.
