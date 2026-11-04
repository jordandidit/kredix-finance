# Frontend production audit

**Date:** 2026-10-29  
**Codebase:** Kredix frontend (`src/`), Node v20.15.0, npm 10.8.2  
**Git:** this working copy is **not** a git repository, so branch `feat/frontend-production-readiness` could not be created.  
**Baseline tests before change:** `node --test tests/` — 45 RATIOS tests passing.  
**This pass:** implement Phase 0 inventory + Phase 1 P0/P1 safety fixes with regression tests. Not a go-live certification.

## Threat assumptions

Shared staff PCs, mobile borrowers, intermittent connectivity, third-party document files, `localStorage` XSS, session/role revocation, concurrent reviewers, network timeouts after money mutations.

## Feature inventory (routes)

| Surface | Routes | Gate |
|---|---|---|
| Public | `/`, `/login`, `/register`, `/verify-otp`, `/reset-password`, `/apply`, `/apply/claim`, `/staff/activate` | none / public token |
| Borrower | `/loans`, `/loans/:id/*`, `/kyc`, `/profile` | `BorrowerRoute` |
| Staff | `/staff/*` | `StaffRoute` + page-level permissions |

## P0 findings — reproduced and status

| ID | Evidence | Impact | Outcome |
|---|---|---|---|
| P0-JWT | `src/auth/tokenStorage.js` stored JWT + refresh in `localStorage`; `AuthContext` stored session profile under `kredix.auth.session.v1` | XSS / shared PC | **Mitigated, not eliminated.** Tokens and session profile moved to `sessionStorage` + memory; legacy `localStorage` keys are cleared. **Residual:** same-origin script can still read tokens. HttpOnly cookies need backend. |
| P0-DRAFT | `src/utils/applicationDraft.js` + `Apply.jsx` watchers wrote full form (PII/financial) to `localStorage` every keystroke | PII on disk | **Fixed.** Browser now stores only `{ lang, step, serverDraftId }`. Legacy `values` payloads are wiped on load. Server draft is authoritative. |
| P0-LEGACY | `submitLoanApplication` caught any 404/405 from the whole ensure→PATCH→upload→submit chain and called `POST /loans/apply` | Duplicate loans | **Fixed.** Legacy apply only if GET current returns **405** before any draft mutation. Submit/PATCH 404 after a save does **not** create a second application. |
| P0-CONFLICT | `syncApplicationDraft` retried PATCH with `currentVersion` and the local form | Silent overwrite | **Fixed.** Reloads server draft and throws `DraftConflictError`. UI offers Keep my edits / Use saved copy. |
| P0-REFRESH | `POST /api/auth/open/refresh-token?refreshToken=` | Token in access logs | **Not changeable in frontend.** Contract is query param (`docs/KREDIX-API-ENDPOINTS.md`). Documented as backend/security blocker. Tokens are not logged by this client. |

## P1 findings — this pass

| ID | Outcome |
|---|---|
| HTTP abort/timeout | `apiRequest` supports `AbortSignal`, 30s GET / 45s mutation timeouts. Mutations that abort/network-fail are `UNCERTAIN_MUTATION` — UI must reconcile, not blindly retry. |
| Staff search | Labelled **search this page**. Admin list API has no `q` param. Credit scoring paginates (`page`/`limit` 50). |
| Export | Label **Export current page (N records)**; SpreadsheetML `.xls` (not `.xlsx`); exports the visible page rows. |
| Documents | Removed `downloadUrl`/`fileUrl`/`url` fallback. Authenticated `/content` only. |
| Calculator | Stronger non-offer disclosure; monthly vs annual; 1–12 month Get started vs 6–120 month illustration. |
| Domain | Contact/OG updated to `kredixfinance.rw` / `hello@kredixfinance.rw` — **mailbox not independently verified**. |
| Return URL | `sanitizeReturnPath` + portal-matched `postLoginPathFor`. |
| Offer GET | `GET /offer` only when status is `OFFERED` (KFS presentation side effect). |
| Payout/repay | Uncertain errors reconcile via reload; repayment form is not cleared on failure; disbursement button says “Confirm external payout already made”. |
| 404 / crash | `NotFound` catch-all + `ErrorBoundary`. |

## Tests added

- `tests/applicationSafety.test.js` — no legacy apply after draft mutation; 405-only legacy; no silent conflict overwrite
- `tests/authAndDraftStorage.test.js` — open-redirect rejection, pointer-only drafts, legacy PII wipe, uncertain POST vs GET timeout

## Unverified / not completed

- No live staging OpenAPI call in this session
- No Playwright E2E (tooling not in `package.json`)
- No IIS/CSP header deployment
- MFA challenge UX beyond existing `mfaCode: null` first sign-in (backend-dependent)
- Full bilingual staff/borrower portal (apply wizard only)
- RATIOS live product-list confirmation vs older one-product contracts

**Frontend complete ≠ production go-live.** Backend cookie sessions, legal copy, and ops HTTPS/CSP remain required.
