# Next steps (frontend production readiness)

Completed in this pass: P0 apply/draft/session mitigations, HTTP timeouts/uncertain mutations, document URL lockdown, staff search/export honesty, offer GET scoping, 404/error boundary, calculator/domain copy, regression tests, audit docs.

Workspace has **no git repo**, so nothing was committed or branched.

## File-level follow-ups

| Priority | Task | Tests |
|---|---|---|
| P1 | Playwright (or equivalent) E2E: register→draft→submit; info request; offer accept; MD disburse; accountant repay; 403 RATIOS | Mocked gateway only |
| P1 | Apply: debounce server PATCH while typing (still no local PII) | Conflict + offline |
| P1 | Staff file: “data changed since you opened this” banner using `updatedAt` | Two officers |
| P1 | Disbursement: extra confirm dialog before POST | Double-click + timeout |
| P2 | My loans next-action timeline from server status only | All lifecycle statuses |
| P2 | EN/RW dictionary for portal chrome; legal review | Form errors 320px |
| P2 | Lazy-load jspdf/recharts if bundle budget requires | `npm run build` |
| Backend | Cookie sessions; refresh body/cookie; idempotency keys; admin `q` | Contract tests |

## Do not do

- Invent a refresh-token JSON body
- Store application answers in `localStorage` again
- Auto-retry POST/PUT/PATCH/DELETE
- Prefetch `GET /offer`
- Claim production certification from this frontend pass
