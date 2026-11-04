# Release checklist

**GO/NO-GO cannot be granted by a frontend review alone.**

## Automated (this repo)

- [ ] `npm ci`
- [ ] `npm test` (RATIOS + new safety tests)
- [ ] `npm run build`
- [ ] Node LTS recorded (this pass: v20.15.0)

## P0 safety

- [ ] No duplicate loan after apply timeout (reconcile via My loans)
- [ ] Draft 409 shows conflict UI; no silent overwrite
- [ ] Tokens cleared on logout / 401
- [ ] No full application form in `localStorage`
- [ ] Refresh-token-in-query accepted as **known blocker** or backend has moved it

## Financial / legal UI

- [ ] Offer accept uses server `agreementVersion` + `termsHash`; no auto-accept; no `GET /offer` prefetch
- [ ] Disbursement copy is “already made”; maker-checker respected
- [ ] Repayment does not optimistic-update balances
- [ ] Calculator not treated as an offer
- [ ] RATIOS labelled advisory

## Deployment / IIS

- [ ] SPA fallback: unknown paths serve `index.html` except `/api`
- [ ] `VITE_API_BASE_URL` is the gateway, HTTPS
- [ ] No Vite proxy or ngrok headers in production
- [ ] CSP / HSTS / cookie flags set on the reverse proxy
- [ ] `og-image` and `hello@kredixfinance.rw` confirmed by ops/legal

## Privacy

- [ ] Production build does not contain secrets
- [ ] Staff export procedure (page-limited PII)
- [ ] Shared-PC guidance: close the browser after use until cookie sessions exist

## Rollback

1. Redeploy previous `dist`.
2. Do not “retry” financial POSTs as part of rollback.
3. If apply submit was uncertain, check loans in admin before asking the borrower to submit again.

## Sign-off owners

| Area | Owner | Status |
|---|---|---|
| Frontend | Engineering | Partial (P0/P1 this pass) |
| Auth cookies / refresh | Backend / security | **NO-GO until scheduled** |
| Legal / KFS / bilingual disclosures | Legal | Open |
| IIS / TLS / CSP | Ops | Open |
| Credit policy / RATIOS pilot products | Credit + backend | Confirm live contract |

**NO-GO** if refresh tokens remain in query strings on a production gateway **and** security has not accepted that residual, or if cookie sessions were a release gate.
