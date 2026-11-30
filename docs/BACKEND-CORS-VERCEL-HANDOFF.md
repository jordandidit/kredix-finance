# Backend handoff: CORS blocking Vercel loan applications

**Owner:** gateway / API ops  
**Priority:** P0 — borrowers cannot submit applications from production frontend  
**Frontend cannot fix this.** CORS is enforced by the browser against the gateway response.

---

## Symptom

From **`https://kredix-finance.vercel.app`**, submitting a loan application fails in the browser.

Console error (verbatim):

```text
Access to fetch at 'https://fredrick-unsentineled-juliane.ngrok-free.dev/api/lending/...'
from origin 'https://kredix-finance.vercel.app' has been blocked by CORS policy:
Method PATCH is not allowed by Access-Control-Allow-Methods in preflight response.
```

UI shows an uncertain-submit message such as:

> We could not confirm this action. Check the current record before trying again — do not submit twice.

That copy means the browser never got a clean response. It is **not** a double-submit bug on the frontend.

Postman / curl against the same API may still work — CORS only affects browsers.

---

## What the frontend is doing

| Item | Value |
|---|---|
| Frontend origin | `https://kredix-finance.vercel.app` |
| API base (current) | `https://fredrick-unsentineled-juliane.ngrok-free.dev` |
| Failing method | **`PATCH`** |
| Typical failing path | `PATCH /api/lending/application-drafts/{draftId}` (draft save before submit) |
| Auth | `Authorization: Bearer <JWT>` |
| Extra header (ngrok) | `ngrok-skip-browser-warning: true` |

Apply flow requires **PATCH** for draft updates. Other borrower/staff flows also use PATCH (profile, document status, CRB, conditions, etc.).

---

## Root cause

Gateway CORS preflight (`OPTIONS`) does **not** allow `PATCH` for this origin.

Likely gaps (fix both):

1. **`Access-Control-Allow-Methods`** is missing `PATCH`
2. **`Access-Control-Allow-Origin` / origin patterns** do not include the Vercel frontend

Existing docs already expected PATCH to be allowed (`docs/KREDIX_FRONTEND_INTEGRATION_GUIDE.md`), and origin allowlists historically cover localhost / `*.movasafe.com` — **not** `*.vercel.app`.

---

## Required fix (gateway)

### 1. Allowed methods

Preflight must allow at least:

```text
GET, POST, PUT, PATCH, DELETE, OPTIONS
```

Confirm the response to `OPTIONS` includes:

```http
Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS
```

### 2. Allowed origins

Add the production frontend origin (exact match or pattern your gateway supports):

```text
https://kredix-finance.vercel.app
```

If preview deployments are used, also consider:

```text
https://*.vercel.app
```

Keep existing entries (do not remove):

- `http://localhost:3000`
- `http://localhost:5173`
- `https://*.ngrok-free.dev` / `https://*.ngrok-free.app` (local tunnels as needed)
- `https://portal-demo.movasafe.com` / `https://*.movasafe.com` (if still in use)

Config knob in our docs: `GATEWAY_CORS_ALLOWED_ORIGIN_PATTERNS` (or equivalent in gateway `application.yml`).

### 3. Allowed headers

Must include at least:

```text
Authorization, Content-Type, X-Requested-With, Accept, Origin, ngrok-skip-browser-warning
```

### 4. Credentials / reflection

If the gateway uses credentialed CORS:

- Reflect the request `Origin` when it matches the allowlist (do not use `*` with credentials)
- Allow credentials consistently with how cookies/auth are configured

---

## How to verify (ops)

### A. Preflight check

From a machine with curl:

```bash
curl -i -X OPTIONS \
  "https://fredrick-unsentineled-juliane.ngrok-free.dev/api/lending/application-drafts/00000000-0000-0000-0000-000000000000" \
  -H "Origin: https://kredix-finance.vercel.app" \
  -H "Access-Control-Request-Method: PATCH" \
  -H "Access-Control-Request-Headers: authorization,content-type,ngrok-skip-browser-warning"
```

**Expect:**
- HTTP `200` or `204` (not opaque CORS failure)
- `Access-Control-Allow-Origin` includes / reflects `https://kredix-finance.vercel.app`
- `Access-Control-Allow-Methods` includes **`PATCH`**
- `Access-Control-Allow-Headers` includes `authorization`, `content-type`, and `ngrok-skip-browser-warning`

### B. Browser check

1. Open `https://kredix-finance.vercel.app/apply` while signed in as a borrower
2. Complete the wizard and click **Submit Application**
3. In DevTools → Network:
   - `OPTIONS` to the draft/submit URL succeeds
   - Following `PATCH` / `POST` is not blocked by CORS
4. No console line: `Method PATCH is not allowed by Access-Control-Allow-Methods`

### C. Regression

Confirm localhost still works (`http://localhost:5173` or `:3000`) against the same gateway.

---

## Out of scope / not frontend work

- Changing `PATCH` to `POST` on the client to dodge CORS is **not** the correct fix; the API contract uses PATCH for drafts.
- The Vercel app already targets this ngrok gateway via `VITE_API_BASE_URL` / default API base.
- Once CORS is correct, if submit still fails, that would be a separate auth/permission/business-rule issue — only after CORS is green.

---

## Contact context

| Field | Value |
|---|---|
| Reported | 2026-11-30 |
| Frontend | Kredix web on Vercel |
| Failing action | Loan application submit (draft `PATCH`) |
| Evidence | Browser CORS preflight error + uncertain submit UI |

Please confirm when CORS is updated so frontend can retest submit end-to-end.
