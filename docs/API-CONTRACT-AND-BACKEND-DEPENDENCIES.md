# API contract and backend dependencies

Verified against `docs/KREDIX-API-ENDPOINTS.md` and `docs/KREDIX-BACKEND-REFERENCE.md` plus current frontend callers. **Do not treat this as a live gateway dump.**

## Confirmed contracts the frontend relies on

| Area | Method / path | Notes |
|---|---|---|
| Refresh | `POST /api/auth/open/refresh-token?refreshToken=` | **Query param only.** Frontend will not send a JSON body until the backend documents it. |
| Drafts | `GET/POST /application-drafts`, `PATCH …/{id}`, `POST …/{id}/submit` | `409 DRAFT_VERSION_CONFLICT` includes `currentVersion` |
| Apply legacy | `POST /api/lending/loans/apply` | Used only if draft GET returns 405 |
| Documents | `GET …/documents/{id}/content` | `downloadUrl` is not used |
| Offer | `GET /loans/{id}/offer` | **Presents KFS** — borrower UI calls only for `OFFERED` |
| Accept | `POST …/accept` `{ agreementVersion, termsHash }` | `409 AGREEMENT_VERSION_MISMATCH` |
| Admin list | `GET /admin/loans` | `page`, `limit`, `status`, flags — **no text `q`** |
| Disburse / repay | `POST …/disburse`, `POST …/repay` | External evidence; 409 `blockers[]` |
| RATIOS | `/admin/loans/{id}/ratios*` | Staff, `APPRAISE_LOAN_SECURITY` |

## Backend / security requests

| Priority | Request | Why |
|---|---|---|
| P0 | HttpOnly + Secure + SameSite session cookies (or BFF); stop returning refresh tokens to JS | XSS can still read `sessionStorage` |
| P0 | Move refresh token off the query string (POST body or cookie) | Proxy/access logs |
| P1 | Global admin search `q` / borrower name | Staff currently search one page |
| P1 | Idempotency keys on apply submit, disburse, repay | Safe retry after uncertain timeout |
| P1 | Confirm `hello@kredixfinance.rw` mailbox and canonical public URL | SEO/contact |
| P2 | Document draft 404 vs “endpoint missing” 405 consistently | Safer capability probe |
| — | Do not add frontend-only cookie sessions | Not implementable without the auth service |

## Known mismatches (docs vs UI)

- Journey docs mention borrower `POST …/repay`; **UI is view-only**. Staff record bank receipts.
- Older RATIOS notes may list only asset leasing; current UI pilot products are Asset Finance / Finance Lease, Mortgage finance, Money Lending — **confirm on live OpenAPI before go-live**.
- Apply wizard is four steps; backend draft sections are finer-grained.

## BLOCKED: BACKEND CONTRACT REQUIRED

- Cookie/BFF session
- Refresh-token body/cookie
- Portfolio-wide text search
- Mutation idempotency keys
