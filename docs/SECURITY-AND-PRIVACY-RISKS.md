# Security and privacy risks (frontend)

This is a residual-risk register, not a penetration-test report and not a legal opinion (including BNR / Rwanda data-protection).

## Session tokens

| Control | Status |
|---|---|
| Access + refresh JWTs | `sessionStorage` + in-memory (`src/auth/tokenStorage.js`). Cleared on logout and 401. Legacy `localStorage` keys removed. |
| Session profile (roles/authorities) | `sessionStorage` only |
| HttpOnly cookies | **Not implemented — backend/BFF required** |
| Refresh token in URL | **Still required by current API** (`?refreshToken=`). Frontend does not log the URL. |

**Residual:** any XSS in this origin can read tokens until cookie sessions exist. Shared-device risk is reduced (session ends with the tab/browser) but not removed.

## Browser storage of PII

| Store | What remains |
|---|---|
| Application draft | Pointer only: language, step, server draft id. **No** national ID, income, or documents. |
| Guest Get started intent | Amount, tenure, product in `sessionStorage` (`applyIntent.js`) |
| KYC images | Not persisted (upload only) |

A refresh while **offline** cannot restore unsynced apply answers. That is the accepted privacy trade-off.

## Permissions

UI gates on `authorities` (`src/auth/roles.js`). **The server remains enforcement.** 403 is shown as a user message; the client does not retry as another role.

Borrower routes never load RATIOS, CRB, or staff assessments.

## Files

Authenticated `/content` only. Object URLs are revoked after 60s. Untrusted `downloadUrl`/`fileUrl` are not opened.

## Headers / IIS

CSP, HSTS, and cookie flags are **infrastructure**. React cannot set them. Vite proxy/`ngrok-skip-browser-warning` is **dev only** and must not be a production dependency.

## Logging / exports

Do not log JWTs, refresh tokens, claim tokens, or document bytes. Staff Excel export is the **current page**, SpreadsheetML `.xls`, and still contains names/phones from that page — treat as PII and restrict who can export.

## XSS / HTML

Do not introduce `dangerouslySetInnerHTML` for agreements or errors. Treat borrower names, filenames, and API messages as untrusted (existing `sanitizeMessage` / `isTechnicalDisplayText`).
