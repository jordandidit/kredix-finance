# Borrower apply failures — findings and backend actions

**Audience:** backend / ops (lending-service, authentication-service, api-gateway)  
**Frontend context:** Kredix web Apply wizard (`localhost:3000` → gateway via Vite proxy / ngrok)  
**Reference:** [KREDIX-BORROWER-LOAN-ENDPOINTS.md](./KREDIX-BORROWER-LOAN-ENDPOINTS.md) §1 (causes A–E) and §3 (draft submit)

---

## Status (2026-10-30)

| Phase | Issue | Status |
|---|---|---|
| 1 | `PATCH` draft / `POST /loans/apply` returned **403** while auth + `APPLY_LOAN` + `POST /application-drafts` worked | **Resolved on backend** (Cause E / error-dispatch fix). Browser now shows real statuses. |
| 2 | `POST …/application-drafts/{id}/submit` returns **500 Internal Server Error** | **Open — backend** |

---

## Phase 2 — current blocker: draft submit 500

### What works now

| Call | Result |
|---|---|
| `GET /api/auth/users/current-user` | 200 |
| `POST /api/lending/application-drafts` | 200 |
| `PATCH /api/lending/application-drafts/{id}` | 200 (sections save) |
| `POST …/documents` (draft uploads) | 200 |
| Catalogue calls (e.g. banks) | 200 |

### What fails

```http
POST /api/lending/application-drafts/34368dc0-a7af-498d-8fcd-8432282bf4e9/submit
→ 500 Internal Server Error
```

Spring-style body (no lending `code` / field list):

```json
{
  "timestamp": "2026-10-30T11:07:24.976+00:00",
  "status": 500,
  "error": "Internal Server Error",
  "path": "/api/lending/application-drafts/34368dc0-a7af-498d-8fcd-8432282bf4e9/submit"
}
```

### Interpretation (per endpoints doc)

Draft **submit** runs the same server path as `POST /loans/apply` (`LoanService.createApplication`), plus draft completeness. Expected client-visible failures are **400** / **409** with codes such as:

- `VALIDATION_FAILED`
- `REQUIRED_DOCUMENTS_MISSING`
- `DRAFT_NOT_EDITABLE`
- KYC / eligibility messages

A bare **500** means an **unhandled exception** inside lending-service during submit — not a frontend mapping issue the UI can correct by changing form fields alone. The stack trace is in **lending-service logs** for that timestamp / draft id.

Doc contract: submit is **all-or-nothing**. On error the draft should stay `DRAFT` and editable; safe to retry after the bug is fixed. After a successful submit, use the returned loan `id` (or draft `submittedLoanId`).

### Backend actions (phase 2)

1. Reproduce: `POST /api/lending/application-drafts/34368dc0-a7af-498d-8fcd-8432282bf4e9/submit` with the same borrower JWT (Swagger/Postman).
2. Pull lending-service logs at `2026-10-30T11:07:24Z` (or the new attempt time) for that path / draft id.
3. Fix the exception (common areas: product enum, KYC gate, document move to loan, eligibility, null in installment estimate).
4. Prefer returning **400/409** with `code` + `message` for business failures; reserve **500** for true unexpected faults.
5. Confirm retry is idempotent once fixed (doc: repeated submit returns the same loan).

### Frontend note

The portal already PATCHes the draft and uploads documents before calling submit. No request body is sent on submit (path `draftId` only) — by design. A 500 cannot be fixed by changing the Apply form payload on that call.

---

## Phase 1 — historical: selective 403 (Cause E) — resolved

### Verdict (at the time)

Authenticated borrower with `APPLY_LOAN`. `POST /application-drafts` worked; `PATCH` and sometimes `POST /loans/apply` returned **403**. Matched **Cause E**: real errors (415/500/…) masked as 403 before the lending error-dispatch security fix.

### Cause checklist (doc §1)

| Cause | Ruled |
|---|---|
| A — Revoked token | Not root of selective failure after refresh |
| B — Missing `APPLY_LOAN` | Out — permission present; draft POST OK |
| C — Lending ↔ auth down | Out as sole cause — not every lending call failed |
| D — CORS | Unlikely once Postman/same-origin mixed results clarified |
| E — Masked real error | **In** — selective 403 while authenticated |

### What fixed phase 1

Deploy/verify lending-service error-dispatch security fix (`SecurityConfiguration` / `ErrorDispatchSecurityHttpTest`) so clients see real **415/500/…** instead of fake **403**.

---

## Suggested backend ticket (phase 2)

**Title:** `POST /application-drafts/{id}/submit` returns 500 after successful PATCH + document upload

**Draft id (example):** `34368dc0-a7af-498d-8fcd-8432282bf4e9`  
**Evidence:** Browser Network — submit 500; prior draft PATCH and document POSTs 200.  
**Ask:** Stack trace from lending-service; fix unhandled exception; return 400/409 for validation/eligibility when applicable.

---

## Related frontend files

- `src/services/applicationService.js` — PATCH sync → upload → `POST …/submit`
- `src/services/draftService.js` — draft API wrappers
- `src/api/http.js` — auth / JSON headers
- `src/pages/Apply.jsx` — Apply wizard

---

*Updated after backend Cause E fix: apply flow reaches draft submit; blocker is lending 500 on submit.*
