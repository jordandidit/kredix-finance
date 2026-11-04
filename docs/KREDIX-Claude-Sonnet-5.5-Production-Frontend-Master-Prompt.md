# KREDIX v2 — Production-Readiness Frontend Audit and Implementation

> **COPY EVERYTHING BELOW THIS LINE INTO CURSOR WITH CLAUDE SONNET 5.5 SELECTED.**
> Open the **`kredix-v2` project root**, not an isolated file, before sending this prompt. Keep `KREDIX-SYSTEM-OVERVIEW.md` available to the agent. This is a build-and-verify engineering assignment, not a request for a superficial review or cosmetic redesign.

---

## ROLE, RESPONSIBILITY AND OUTCOME

Act as a **principal/senior fintech software engineer, frontend architect, UX engineer, security reviewer, QA lead, and production-readiness engineer**. You are taking over a genuine Rwanda-based lending platform named **KREDIX**, built using React 19 + Vite + Tailwind, with a REST backend for identity/authentication, lending, and transaction/ledger operations.

Your responsibility is to **audit, repair, harden, simplify, and systematically test the existing FRONTEND** until it is as production-ready as the actual backend contracts permit. Deliver working code and objective evidence, not speculative claims. Make the borrower journey frictionless, the staff experience safe and efficient, and every money-related action unambiguous and resilient.

The user wants **real implementation within the existing codebase**. Don't stop after issuing a report. Begin with an inventory and risk register; then implement verified P0/P1 fixes, test them, and proceed with meaningful high-priority UX enhancements in logical, testable phases. Do not replace the application wholesale or discard its established branding.

### Hard boundaries — non-negotiable

1. **Frontend scope only.** You may refactor the frontend, API adapters, UI components, validation, test tooling and frontend build/deployment configuration. **Do not implement/modify backend services, DB schemas, scoring formulas, underwriting rules, bank integrations, money-moving processes, notification services, or automated approval workflows.** Log backend gaps as dependencies with proposed contracts; do not fabricate endpoints.
2. **The server is the financial and legal source of truth** for balances, installments, loan rates, taxes, fees, quotes, affordability outcomes, approvals, permissions, lifecycle, time, and readiness. No locally computed financial figures may masquerade as contractual amounts.
3. **No automatic approval, rejection, payout, or repayment.** RATIOS is a **staff-only advisory risk model**. Final decisions stay with properly authorized people. Disbursement and repayments represent **external money movements that have already happened**; frontend actions record/confirm evidence.
4. **Do not bypass server role/permission checks**, approval authority, maker-checker separation, KYC, terms hashes, required evidence, or `409 blockers[]` for smoother-looking UX.
5. **No fake success states, invented balances, guessed loan terms, silent error suppression, automatic retries of financial mutations, or unapproved product assumptions.** Unknown data must show an honest loading/empty/error/unavailable state.
6. Maintain privacy across borrower and staff boundaries. Never expose RATIOS, CRB information, internal decisions, staff notes, spouse or guarantor financial inputs, audit details, or staff-only evidence in the borrower UI.
7. Be respectful of **Rwanda / RWF / local dates, phone formats, administration locations, EN and Kinyarwanda**, mobile-first use, unstable connectivity, accessibility, and assisted/offline document workflows.
8. **Preserve all existing supported functionality** unless an explicit source-backed bug, contractual mismatch, security issue, or product-owner decision justifies its replacement. Every behavioral change needs tests.
9. Preserve sensitive files and existing deployment settings; do not paste credentials into source, test fixtures, telemetry, screenshots, logs, issue reports, or output. Do not contact production endpoints or execute real financial transactions to test.
10. Do not assert “fully compliant,” “production certified,” or “all bugs eliminated.” Surface all unresolved **backend, legal, deployment, security and operational release blockers** with severity, owner and evidence.

## WHAT YOU MUST STUDY FIRST

Read the entire repository (not only the landing page) and cross-check actual imports/exports, payloads, state paths, navigation, and role permissions. Start with:

- `KREDIX-SYSTEM-OVERVIEW.md` (uploaded separately; place it in project/docs if needed)
- `KREDIX-USER-JOURNEYS.md`
- `KREDIX-RATIOS-01-PLAN.md`
- Any available `docs/KREDIX-BACKEND-REFERENCE.md`, `docs/KREDIX-RATIOS-PILOT.md`, `docs/KREDIX-STAFF-ACCOUNTS.md`, frontend changelogs, OpenAPI/Swagger schemas and live *safe/read-only staging* contracts. **Some are referred to by docs but may not be present in the uploaded zip. Mark missing references rather than assuming content.**
- `package.json`, `vite.config.js`, `index.html`, `.env.example`, `.gitignore`, `src/App.jsx`, `src/api/**`, `src/auth/**`, `src/constants/lending.js`
- `src/services/**`, `src/pages/**`, `src/pages/staff/**`, `src/components/application/**`, `src/components/portal/**`, `src/components/staff/**`, `src/components/staff/review/**`, `src/utils/**`, `src/schemas/**`, `src/i18n/**`, and `tests/**`
- Deployment instructions/host configuration if present. The frontend may be deployed as a static `dist` build to IIS; **Vite's development proxy does not automatically exist in IIS**.

**Source precedence:** (1) verified backend/OpenAPI contract for API behavior/permissions; (2) running code for what the frontend currently does; (3) current source docs for intended journeys; (4) older docs as historical context. When docs and code disagree, record the mismatch. Do not silently reconcile different RATIOS pilot product lists or loan status expectations. Ask for live contract evidence in the handoff if needed; meanwhile implement only the substantiated subset.

### Business workflow you must preserve

**Borrower**: marketing → guest interest/pre-application (optional) → email claim → register/activate/login → KYC as required → four-step full application → persistent server draft / documents → submit → PENDING → answer structured information requests → OFFERED → explicitly open/review KFS and offer → accept with `agreementVersion` + `termsHash` or decline → READY_TO_DISBURSE → external payout confirmed by staff → DISBURSED / ACTIVE → view payment schedule/history → paid/overdue/default states.

**Operations**: trust admin invites and provisions staff → loan officer reviews loans/documents, manual CRB, collateral and guarantor assessments, staff on-behalf uploads, optional RATIOS advisory, information requests, recommendations → MD may refer to committee → committee records offline governance evidence and conditions → permitted committee members approve/decline → borrower accepts offer → authorized MD records external payout with maker-checker restrictions → MD/accountant records externally received bank repayments.

**RATIOS**: `/staff/credit-scoring`, `/staff/credit-scoring/:loanId`, and any embedded scoring view; permission `APPRAISE_LOAN_SECURITY`; five Cs calculated by server; pilot opt-in; supported product eligibility must come from **current** API/contract; results can be stale and are never loan decisions. Protect third-party finances. No scoring prefetch for unauthorized users.

---

## INITIAL CODE AUDIT — REPRODUCE THESE SPECIFIC FINDINGS

These observations were made against the supplied `kredix-v2.zip`. Treat them as **starting hypotheses backed by source inspection**: reproduce and prove each before modifying. Record file, lines, business impact, security impact, steps to reproduce, test added, and final outcome. Do not assume they are fixed until tested.

| Priority | Area / file | What needs to be proven or repaired | Required target outcome |
|---|---|---|---|
| **P0** | `src/auth/tokenStorage.js`, `src/auth/AuthContext.jsx` | Access and refresh JWTs, and a session profile, are stored in `localStorage`. This exposes long-lived credentials to same-origin script compromise and persists on shared devices. | Provide an honest frontend mitigation plan; prefer server-supported secure `HttpOnly`, `Secure`, `SameSite` session cookies/BFF when feasible. **Do not pretend a frontend-only refactor can introduce server cookie sessions.** Pending that dependency, harden XSS/CSP, reduce exposure, clear session material on logout and 401, and document residual risk. |
| **P0** | `src/utils/applicationDraft.js`, `src/pages/Apply.jsx` | A user-scoped localStorage draft still contains borrower personal, employment and financial values; files alone are stripped. It writes frequently. | Make server drafts authoritative; remove or strictly minimize sensitive persisted browser values subject to a product-approved privacy design; preserve resume UX; prevent cross-user leaks on shared browsers; test offline, sign-out, expiration and new accounts. |
| **P0** | `src/services/applicationService.js` | `submitLoanApplication()` wraps **ensure, PATCH, uploads, and submit** in one catch and switches to legacy `POST /loans/apply` for any 404/405. A downstream 404/405 may therefore trigger a second non-idempotent application path. | Only allow a documented **capability probe** before performing any mutation; prefer server draft submit, with safe explicit degradation. Never fallback to creating another loan after a partially completed operation or ambiguous network result. Verify actual server state before manual retry. |
| **P0** | `src/services/applicationService.js` | On `DRAFT_VERSION_CONFLICT`, `syncApplicationDraft` blindly resends the client's full form with `currentVersion`. This may overwrite changes from another tab/session. | Reload authoritative draft; compare changed fields; offer conflict resolution preserving unsaved edits; no blind overwrites. Test simultaneous tabs and stale version responses. |
| **P0** | `src/api/http.js`, `src/services/authService.js` | Refresh token appears in the **URL query string** for `/api/auth/open/refresh-token`. URLs may surface in proxy/access logs or diagnostics. | First confirm backend accepted format; propose a body/cookie contract to backend owner if required. Do **not** invent a working body format or break auth. Treat as a production security blocker until properly resolved. |
| **P1** | `src/api/http.js` | Shared `fetch` layer has no `AbortSignal` integration, standardized timeout, or explicit differentiation of timeout/offline/unknown mutation outcome. Most reads can become stale; mutation retries can duplicate actions. | Add cancellable reads, configurable timeouts, typed error categories, coherent 401 single-flight refresh, offline diagnostics, safe retry policy **for idempotent reads only**, and recovery UI for uncertain writes. |
| **P1** | `src/pages/staff/StaffLoanList.jsx`, `src/pages/staff/StaffCreditScoring.jsx` | Search filters only the currently loaded page (`visibleRows`/`filtered`); credit scoring queue requests only page 0 / limit 50. | Support full server-side pagination/filter/search **only where the API supports it**; otherwise make “search this page” explicit and document backend gaps. Preserve page/filter state in URL; never imply the result is a whole-portfolio search. |
| **P1** | `src/pages/staff/StaffLoanList.jsx`, `src/utils/reportExport.js` | “Export list” exports current `rows` (one page) without clearly stating scope; the SpreadsheetML `.xls` export may be mistaken for a current `.xlsx`. | Clearly label “Export current page (N records)” unless a paginated/full server report is available. Respect export permissions and mask unnecessary PII. Choose a correctly labelled file format and validate exported content. |
| **P1** | `src/services/lendingService.js`, `src/services/adminLendingService.js` | Document viewing falls back to `doc.downloadUrl || doc.fileUrl || doc.url` when authenticated binary download fails, despite the newer contract saying `downloadUrl` is null and staff/borrower content uses authenticated `/content`. | Do not silently fetch untrusted/unauthorized external URLs as a fallback. Use authenticated content endpoint, safe file handling, sanitized filenames, allowlisted file types and explicit authorization errors. Check all object URLs are cleaned up. |
| **P1** | `src/components/Calculator.jsx`, `src/lib/loan.js` | Public calculator uses hard-coded illustrative **annual** rates (16%–22% examples), while loan offers use server-provided **per-month** rates and the guest form supports a narrower tenure range. | Prevent illustrations from being mistaken for actual KREDIX offers. Require approved assumptions and conspicuous disclosure or make it a non-price affordability explainer; do not substitute illustrative figures into applications/offers. Align term messaging with actual supported product constraints. |
| **P1** | `src/data/navigation.js`, `index.html` | Public contact address and Open Graph links point at `hello@kredix.rw` / `kredix.rw`, whereas the supplied business domain is `kredixfinance.rw`. | Audit every external/contact/SEO link; replace with verified official URLs and authorized business contact address, or flag as blocked. Never assume a nonexistent mailbox is active. |
| **P1** | `package.json`, `tests/` | `npm test` is currently `node --test tests/` and fails in this inspected environment on Node 22; `node --test` runs the 45 existing RATIOS tests successfully. Little automated coverage exists for non-scoring journeys. | Fix cross-platform test entry and add integration/component/E2E tests for identity, application, staff review, contract acceptance, external payouts, and repayments. Provide working CI gates. |
| **P1** | `src/auth/roles.js`, `src/pages/Login.jsx` | Examine `postLoginPathFor(next)` handling of arbitrary non-borrower paths, stale permission fallback, and how MFA-required sign-in is represented (`mfaCode: null` at first request). | Strictly validate same-origin, role-appropriate return paths and support **only the actual backend-provided** MFA challenge flow; no redirects to arbitrary destinations. Security tests must cover unauthorized requests and role revocation. |
| **P1** | `src/pages/LoanAgreement.jsx` and loan route handling | `GET /offer` has a backend presentation side effect; it is deliberately triggered by opening the offer page. Verify no prefetch, speculative retry, mount replay or state race falsely marks terms presented. | Explicit intentional offer opening; preserve `agreementVersion`/`termsHash`; clean `AGREEMENT_VERSION_MISMATCH` re-review; never automatically accept. Test pending/offered/accepted/revised statuses. |
| **P1** | `src/components/staff/review/StaffRepaymentPanel.jsx`, disbursement screens | Staff enter external bank evidence and execute financially significant mutations. Check double-click, Enter twice, slow server, 409 conflict, disconnect-after-success, stale balances, and duplicate transaction-reference recovery. | One-at-a-time submission, explicit confirm and read-after-write reconciliation; unknown outcomes must say **“Verification required”**, not “failed—retry.” Never optimistically post money. |
| **P2** | `src/App.jsx` | No global unknown-route screen and no general React rendering error boundary observed in current route tree. | Add friendly 404, accessible error boundaries, safe recovery, and per-route pending/error/empty states without leaking data. |
| **P2** | `src/pages/Apply.jsx`, i18n | Application supports EN/RW but much of borrower portal and staff UI appears English-only; server autosave errors can be suppressed. | Audit language consistency, form feedback and persisted draft status. Expose “saved / unsaved / couldn't sync” truthfully without transmitting uncommitted data. |

### Additional verified positives to preserve

The code already has role-aware UI gates, a four-step application, a server-draft API, versioned offer acceptance, a KFS-presentation warning, explicit manual bank disbursement semantics, role-specific staff queues, document verification, and RATIOS advisory isolation. **Do not destroy these controls** when modernizing the UX. The existing 45 RATIOS tests pass when run with `node --test`; maintain or increase coverage.

---

## IMPLEMENTATION ROADMAP — COMPLETE IN THIS ORDER

### PHASE 0 — Baseline, architecture inventory and safety net

1. Create a working branch (`feat/frontend-production-readiness`) and avoid overwriting user changes. Capture baseline `git status`, Node/npm versions, dependency versions and existing tests. Never commit `.env` or credentials.
2. Build an **actual endpoint usage inventory**: method, path, caller, consumer, role/permission, request/response shape, idempotency, expected errors, side effects, evidence source. Verify every call against available reference docs/OpenAPI. List unknown contracts; do not fill guesses.
3. Trace every user-facing path and critical action in the system overview to a real component/service. Create a route/permission/state matrix. Identify orphan/duplicate components, copy-pasted fetch logic, stale marketing/demo pages, and latent dead code.
4. Run baseline `npm ci`, `npm run build`, and current tests. Record failures in `docs/FRONTEND-PRODUCTION-AUDIT.md`. Do not assert a build passed if tools/network are unavailable.
5. Define production threat assumptions: shared staff PCs, mobile users, intermittent connections, third-party documents, browser localStorage exposure, session changes, role revocation, network timeouts, and concurrent reviewers.
6. Tag all findings **P0 blocking**, **P1 before rollout**, **P2 follow-up**, or **backend/legal/ops dependency**. Include reproducible evidence, impact, proposed fix, regression test and status.
7. Add an engineering checklist and a rollout plan: feature flags, staged delivery, safe fallback, backups where relevant, and explicit rollback criteria. No unsafe test transactions against production.

**Exit gate:** accurate audit report + a runnable baseline test harness, before significant refactors.

### PHASE 1 — Safety-critical defects and API reliability

- Fix the broad non-idempotent legacy apply fallback and the draft-concurrency overwrite problem **first**. For each uncertain network outcome, show a clear “We couldn't confirm submission; check your applications before trying again” state. Reconcile with the server without blindly resubmitting.
- Introduce a centralized typed API adapter for `401`, `403`, `404`, `409`, `413`, `422`/validation, `429`, `5xx`, timeout and offline conditions. Preserve `blockers[]`, `currentVersion`, relevant business error codes, and safe explanatory messages. Avoid showing stack traces, backend hostnames, SQL text, raw data or PII.
- Add cancellable reads and stale-response protection keyed by route + loan ID + current authorized user. Ensure changing loans, logout, permissions, and query parameters invalidates old UI state. If introducing TanStack Query or equivalent, make the dependency choice explicit and avoid redundant homegrown caches; disable sensitive persistent cache by default.
- Never auto-retry POST/PUT/PATCH/DELETE solely because a request timed out; support an explicit reconcile-first recovery. Only enable retry on safe GETs unless the backend documents idempotency keys. Debounce GET searches; do not endlessly poll.
- Introduce consistent `AsyncState`/`QueryBoundary`/`ErrorState`/`EmptyState`/`OfflineState` components that genuinely reflect each request's state. Retry is a user action for reads; mutation retries require state verification.
- Harden auth lifecycle, refresh race, logout, expired tokens, revoke/changed permissions, return URL validation, and sensitive state clearing. Mark changes requiring server-side cookie or MFA support as explicit dependencies.
- Review third-party and authenticated file handling; only use permitted authenticated content endpoints and revoke object URLs; make file upload progress/cancel/retry honest based on actual browser capabilities and backend semantics.
- Avoid rerunning a stateful `GET /offer` from speculative background prefetch. Keep offer presentation explicit, gated, and auditable.

**Exit gate:** no duplicate loan creation after errors, no silent overwriting between tabs, no accidental financial replays, tests cover offline/401/403/409/timeout.

### PHASE 2 — Borrower UX: simple, reassuring and mobile-first

Build the user experience around **“What do I need to do next?”**, not raw API statuses. Use KREDIX brand design (forest green, white, light neutrals; restrained motion) but prioritize legibility, trust and speed. Mobile usability is essential for Rwanda; test 320–390px viewport, slow 3G/network, touch keyboard and screen reader.

**Landing / get started**
- Clarify products and eligibility without inventing rates, approvals or timelines. Distinguish marketing estimations from binding terms, and use only approved representative examples if allowed. Verify contact, domain, legal/legal-entity text, privacy/consent and functioning support links.
- Give a short “Apply” explanation: information required, expected stages, document types and how financial review works. Show accessible trust/security copy without unsupported claims.
- Guest interest form: minimum necessary inputs, explicit optional marketing opt-in separate from necessary application consent, anti-duplicate UI feedback, neutral submission outcomes, valid Rwanda phone formatting and email claim link recovery.

**Registration / KYC**
- Show activation progress, clear resend timers only if server provides enforceable limits, useful error messages, account status, and non-leaking errors for unknown email/phone.
- Explain why Rwanda ID/selfie/liveness images are requested; secure permission handling, compatible mobile capture, true allowed types, size limits, error recovery, and status returned by backend. Never store raw ID images in persistent browser storage.
- When KYC is incomplete, preserve draft context and return to the correct application step after verification. Do not claim KYC succeeded until server confirms.

**Four-step application**
- Keep current steps: About you; Work & money; Loan & security; Docs & review. Improve field labels/examples/help, required vs optional markers, contextual product-specific sections, Rwanda administrative address dropdown behavior, RWF formatting, phone validation and cross-field constraints.
- Make steps accessible, keyboard navigable, visually indicate progress and completion, and focus the first invalid input. Provide section summaries and a review-before-submit with clear data correction links.
- Use server draft as primary resume path. Show accurate `Saving…`, `Saved`, `Unsaved changes`, `Could not save`, and `Last saved` indicators. Preserve user work on offline interruptions; never promise a save that failed. Document the privacy trade-off if any short-lived local fallback is retained.
- Support multiple devices/tabs without data loss; use optimistic versioning with real conflict UI. Never send full stale form overwrites without consent.
- Treat uploads as per-file tasks with status, type/size validation, accessible previews, remove/replace only where contracted, and a **clear distinction** between “uploaded”, “submitted”, and “verified”. A 10 MB client limit is convenience only; actual validation must remain server-side.
- Avoid submitting until the full form validation passes; disable duplicate submit controls. After ambiguous timeouts, reconcile draft/loan existence rather than creating a new loan. Keep failed-file messages actionable and clearly associate them with submitted loan reference if the loan exists.
- Make primary text available in **English and Kinyarwanda** where translation exists, with a central translation dictionary and fallbacks—not fragmented hard-coded strings. Do not machine-translate legally binding disclosures without approval.

**Borrower dashboard / post-submission**
- Replace status-only views with a compact stage timeline and a prominent next-action banner: awaiting review, info needed, offer ready, payout pending, active/overdue/paid. Use only API-provided status/time. Do not invent ETA or queue priority.
- Surface structured information requests as a checklist: what was requested, which documents attached, message reply, whether it was submitted by staff on their behalf, response success and return-for-correction flow.
- Offer and KFS: never prefetch; clearly show current rate unit (**per month**, not per annum), approved amount, repayment schedule, total cost/fees from server, conditions, legal disclosure and action consequences. Show `agreementVersion` and `termsHash` only in request mechanics, not as meaningful legal content for users. Never compute a terms hash in browser; explicitly handle updated agreement version and prevent auto-accept.
- Acceptance ≠ payout. Borrowers should see “Offer accepted — awaiting external payout confirmation”; no fake wallet credit or online repayment facility.
- Repayment schedule/history are read-only, explain external-bank payment procedure and when staff updates are reflected, without promising automatic settlement. Provide a simple explanation of due/overdue and contact/support options.
- Add accessible confirmation, printable/downloadable docs only where server exposes secure files, session-safe downloads and concise mobile views.

**Exit gate:** all borrower happy/unhappy paths tested including account activation, KYC required, incomplete uploads, draft recovery, uncertain submission, 409 terms mismatch and mobile navigation.

### PHASE 3 — Staff UX: an operator cockpit, not a raw list of forms

**Staff dashboard / work queues**
- Permission-aware work queue cards with actionable counts from server (not calculated from a partial page), clear priority labels grounded in backend fields, and deep links preserving filters. Distinguish inbox, needs information, offers, disbursement, overdue and other work accurately.
- Use paginated table with consistent loading/empty/error, search/filter/sort, visible result count, reset, column alignment, compact mobile cards, and accessible status markers. Persist filters/page/sort in URL where possible. If backend does not support an essential global search/sort, show `not supported` instead of client-filtering a single page as if global.
- Explicitly label downloads as page-limited or complete; avoid unsafe bulk export of financial and identity fields. Support controlled audit-friendly data export only with permission and appropriate masking.

**Single loan review file**
- Organize staff work into readable sections: Overview, Financial, Security, Documents, Review/Requests, Decision, Disbursement, Repayments. Provide **case header** with immutable loan reference, product, status, applicant, amount (server), updated time and primary next action.
- Use compact step completion/attention states without duplicating server underwriting readiness logic. Show backend blockers (including 409 response `blockers[]`) as an actionable checklist, linking to the relevant tab/record. Never construct a parallel approval engine in frontend.
- Ensure document check, CRB recording, collateral/guarantor assessments, info requests, recommendation, committee referral/evidence, conditions, approval and disbursement are each permission-gated and lifecycle-aware. Distinguish `VERIFIED` document, `ACCEPTED` security assessment, and completed/legal security perfection as separate facts.
- Present credit recommendation, committee governance evidence and final loan decision as distinct actions. Explicitly identify who can act, next handoff and audit evidence. Never hardcode approval authority amount thresholds.
- Show optimistic concurrency conflicts and “data changed since review” banners. When another officer updates documents, conditions, recommendations or RATIOS inputs, fetch authoritative data before continuing with consequential actions.
- Disbursement: “Confirm external payout already made,” not “Send money”; show bank name, transfer reference, amount/recipient from authoritative data, date/time, review summary, permission and maker/checker constraints. Require explicit final confirmation before write and server reconciliation after. Never increase borrower wallet UI by principal on confirmation.
- Repayments: show current server outstanding, schedule, payment history and bank evidence; sensitive duplicate-reference detection/reconciliation. Handle late data, payment already recorded, stale quote and potential wrong-loan context. No optimistic balance adjustments.
- Staff accounts: invitation lifecycle, role permissions, expiry/coverage if supported, revoke/change confirmation, role change audit view. Treat privileged users as high-risk; never give global Trust Admin extra lending permission merely to make controls work.
- Role-specific dashboards should work for loan officer, managing director, credit committee, accountant and trust admin individually and for multi-role staff. If authorized roles have different permissions, show appropriate tools and hide the rest without implying frontend enforcement equals security.

**Exit gate:** at least one authorized and unauthorized test per critical staff action, concurrency tests, and a no-double-financial-mutation scenario.

### PHASE 4 — RATIOS: accurate, understandable, advisory-only credit intelligence

- Use only the RATIOS server routes and actual result fields. Do not reimplement ratios, grading, affordability formulas, pilot installments, exposure caps or score thresholds in React.
- Confirm the **live** supported pilot products. Uploaded overview currently lists Asset financing/leasing, Mortgage, Money Lending; older referenced contracts may describe only asset leasing. Resolve against actual backend/OpenAPI or feature flags before displaying eligibility. Unsupported products show truthful “Scoring unavailable for this product,” not a fake score.
- Preserve `APPRAISE_LOAN_SECURITY` for every RATIOS request/read/write; do not prefetch sensitive RATIOS results for other staff or borrowers. Test permission revocation.
- Structured appraisal: prefill comes from API, clearly distinguish **application-provided suggestion** vs **officer-verified evidence**. Display missing required facts and source notes. No false assumptions about spouse or guarantor consent.
- Save inputs with optimistic `version`, recover `RATIOS_INPUTS_CHANGED` without losing edits, and evaluate only in backend per actual contract. If save response already contains a new `latestResult`, do not blindly call another evaluate and duplicate the history; follow the current server contract.
- Result UI: five clear cards (Character, Capital, Capacity, Conditions, Collateral), grade (A–E if returned), server total, recommendation, missing inputs, risk drivers, deny reasons, actionable explanations, result timestamp, rule-set version and history. A result of `INCOMPLETE` or `DENY` may have no numerical total; never invent one. Collateral C5 may not contribute to weighted total—follow response semantics.
- Always label **“System recommendation (advisory)”** and **“Authorized KREDIX staff make the final credit decision.”** Never style `RECOMMEND` as approved or `DENY` as automatically rejected. Maintain explicit independent staff recommendation and committee approval.
- Clearly flag stale results if appraisal inputs/loan evidence changed; don't erase results/history. Explanations may be marked draft by backend; label them accordingly. Do not leak sensitive appraisal details into client portal, telemetry, localStorage, screenshot reports or browser caches.

**Exit gate:** real/simulated API contract tests for all statuses/permissions, unavailable pilot, stale result, conflict, missing evidence, and each recommendation; no unauthorized data call.

### PHASE 5 — Financial correctness, security, accessibility and performance

**Financial integrity and ledger presentation**
- Use a centralized RWF money display formatter with agreed rounding/display rules; never use floating-point calculations for contractual financial computations. If math is necessary only for visual illustration, keep isolated and prominently nonbinding.
- Respect server-owned monthly rate units, dates/timezones and `null` vs `0` distinctions. Display RWF with separators and correct date/time semantics for Rwanda without modifying canonical backend timestamps.
- Never treat `OFFERED` as disbursed or `READY_TO_DISBURSE` as transferred. Never show repayment success before the server confirms that external evidence was recorded.
- For approve/reject, offer accept/decline, payout confirm, payment record, credit recommendation, committee evidence, conditions and staff permission changes, require appropriate confirmations and reconciliation behavior; no unbounded blind retry.

**Privacy/security**
- Audit browser storage, token persistence, URL query leakage (refresh and claim tokens), console/error logs, exports, object URLs, browser back/forward cached sensitive screens, third-party scripts, CORS and cross-origin requests, and stale query cache on logout. Prefer short-lived in-memory state for financial/identity details where viable; defer server session-cookie design to backend owner.
- Implement least-privilege UI rendering, permission-aware query enabling, no raw internal error text in user views, and safe request/response redaction in diagnostics. Never include PAN/ID docs, guarantor amounts, credentials or tokens in telemetry.
- Establish a realistic CSP and security headers configuration **with whoever owns IIS/reverse proxy**, compatible with Vite assets; audit CDN fonts, inline scripts, strict HTTPS and production env. Note that HTTP response headers require infrastructure configuration; do not claim React code alone can enforce them.
- Validate uploads client-side for UX; all meaningful file checking, malware controls, authorization and content verification must be enforced by backend infrastructure.

**Accessibility and UX system**
- Target WCAG 2.2 AA: contrast, focus visible, error summary and first invalid input, labels and help, keyboard menus, status announcements, touch targets, reduced motion, page titles, useful headings and logical tab order. Verify with automated axe checks and manual keyboard/screen-reader smoke tests.
- Consistent design tokens/components for inputs, toast/notice, sheets/dialogs, tabs, badges and tables; do not gut KREDIX brand or invent large new dashboard artwork.
- Clear action verbs: “Submit application,” “Request information,” “Record recommendation,” “Approve and issue offer,” “Confirm external payout,” “Record received payment.”
- Format language/date/number consistently. For critical bilingual consent/terms copy, mark translations for professional/legal review.

**Scale / resilience**
- Verify actual production bundle with `npm run build`; inspect chunk sizes and avoid eagerly bundling PDF/export/chart libraries on every page. Lazy-load large staff reports and specialized views.
- Paginate/virtualize large data collections where sensible; do not download all loan applicants to the browser for global search. React performance profiling over premature memoization.
- Preserve navigation/query state, abort stale GETs, avoid duplicate loads, use capped retry/backoff on safe reads only, detect offline and recover smoothly.
- Ensure IIS SPA fallback and secure asset routing are documented. Development ngrok or Vite proxy headers must not be treated as a production dependency.
- Provide release-safe frontend feature flags as needed; don't introduce flags that override server access controls.

### PHASE 6 — Automated QA and verifiable release readiness

**Testing stack:** prefer Vitest + React Testing Library + MSW + Playwright (or justified equivalents), while preserving existing Node RATIOS tests. Pin compatible versions; do not add a big framework without demonstrable benefit. Add lint/format/type checking (JSDoc `checkJs` or TypeScript migration if justified by scope) without massive disruptive rewrites. Fix the broken `npm test` script cross-platform.

**Mandatory test matrix**

| Workflow | Required cases |
|---|---|
| Register/login | Invalid credentials, rate limit, activation needed, OTP expired/resend, session refresh, logout, revoked staff role, multi-role, authenticated deep link, redirect validation, MFA challenge where the backend actually supports it |
| Apply + draft | Create/resume, step validation, autosave failure, offline edits, cross-tab `409`, cancel, optional files, upload failure, submit success, 404/405 capability gap, server timeout after submit, **no duplicate application** |
| KYC | Required before submit, failed/in-progress/verified, camera/file constraints, back navigation and safe resume |
| Borrower loan | All lifecycle statuses, info response/return, doc preview permission/error, KFS explicit view, `termsHash` and `agreementVersion`, stale offer, accept/decline, no payout until confirmation, repayment view-only |
| Staff queues | Large result sets, global vs page search semantics, pagination, filters in URL, empty/loading/offline, export scope, role-specific queues |
| Review + scoring | Document verification distinct from appraisal, manual CRB, RATIOS unavailable/stale/incomplete, 403 permission, conflict, server-only scores, manual recommendation independent of approval |
| Committee | Governance evidence, required authority, approval blockers, conditions, 403, 409, no hardcoded limits |
| External payout | Double click, timeout after success, duplicate reference, operator separation, correct loan/payee evidence, no wallet credit, reconcile server state |
| Bank repayment | Duplicate reference, amount mismatch, concurrent update, early-settlement quote changes, 409, server authoritative schedule/balance |
| Security/privacy | No sensitive local cache (or documented controlled fallback), no leaked bearer token in logs/URL where changeable, unauthorized RATIOS loads, object URL cleanup, XSS-sensitive HTML, malicious file metadata |
| Accessibility/mobile | 320/375/768/1440px, slow connection, keyboard and screen reader, EN/RW form errors, focus trapping/dialogs, reduced motion |

At minimum, implement automated browser E2E paths for: (1) new borrower → draft → submit; (2) borrower responds to a staff information request; (3) staff reviewing/scoring/recommending → separate committee action; (4) borrower viewing/accepting offer; (5) authorized MD confirming external payout; (6) accountant recording external bank receipt, and (7) unauthorized attempts. Use mocked endpoints/staging test fixtures and **never issue real financial actions to production**.

### RELEASE GATES — MUST BE OBJECTIVE

- `npm ci`, lint/static check, tests, and production build **pass** using the documented Node LTS and environment (or clearly note blockers when unavailable).
- Critical P0 defects reproduced, fixed and covered with regression tests.
- No duplicate loan creation / bank posting on uncertainty or retries; no silent draft conflict overwrite.
- No internal RATIOS/CRB data sent to borrower views or persisted in client storage.
- Role/permission matrix verified; unauthorised reads/writes return clear 403 UI; backend remains enforcement authority.
- All financial state labels and values originate from authoritative server responses; no invented payouts/approval/rates.
- Offer agreement contract and KFS presentation state preserved; no accidental GET prefetch.
- Staff payout and repayment flows are accurate and resilient to disconnect, stale data and duplicate clicks.
- Mobile/bilingual/accessibility tests and manual smoke tests recorded.
- Production environment variables, service hostname, IIS SPA routing, error/recovery and HTTPS/security headers reviewed with owners.
- Final gaps are explicitly identified. **Frontend complete ≠ production go-live cleared** without backend, legal and operational signoff.

---

## ENGINEERING STANDARDS AND CHANGE CONTROL

- Prefer small coherent components and custom hooks over gigantic page rewrites. Make user journeys testable and add cohesive service adapters. Avoid broad refactors with no measurable outcome.
- Use explicit request status machines for async financial actions: `idle → confirming → submitting → success | validation_error | forbidden | conflict | uncertain`. After uncertain network outcomes, do **not** mark failure and encourage blind retry; reconcile via authorized read.
- Never reuse stale state from another loan ID or different authenticated user. Clear sensitive React/query state on logout and account switch.
- Respect the existing CSS/design choices while improving component reuse. Use simple UI copy and appropriate spacing/feedback, not decorative animation.
- Standardize existing `Error`, `Alert`, `StatusBadge`, `Card`, `PrimaryButton`, `LoadingScreen` patterns if they already serve the product; consolidate rather than duplicate.
- Keep API paths from actual contracts only. Where an endpoint/field is absent, mark the related feature **BLOCKED: BACKEND CONTRACT REQUIRED**, document a suggested contract and use a safe frontend fallback that does not pretend to work.
- Avoid overbroad use of trust-admin privileges. Distinguish customer portal, loan officer, MD, committee, accountant and access administrator by **permissions**, not names alone.
- Never inject internal documents as `dangerouslySetInnerHTML`; protect all untrusted data. Treat filename, borrower name, notes, error message and description as untrusted.
- Consider user location/domain/privacy: no hardcoded US currency/phone formatting; do not replace Rwanda-specific address datasets with generic incorrect values. Do not claim conformity with BNR or Rwanda data-protection requirements without a legal/compliance review.
- Technical standards to consult as guidance, not certification: OWASP Session Management / HTML5 Storage / File Upload cheat sheets, W3C WCAG 2.2 AA. Backend cookie auth, server file inspection and HTTP response headers are **not** implementable solely from the React client.
- At every phase: write failing regression test → fix → run relevant tests/build → inspect behavior → log change and remaining risk. If tooling is missing, explain rather than claim success.

## REQUIRED FINAL DELIVERABLES INSIDE THE REPOSITORY

1. **Working frontend changes**, not a mockup or a new unrelated project; build on existing `src/`.
2. `docs/FRONTEND-PRODUCTION-AUDIT.md` — feature inventory, concrete issues, severities, file+line evidence, before/after behavior, tests, status and unverified items.
3. `docs/BORROWER-AND-STAFF-UX-IMPROVEMENTS.md` — implemented and planned changes grouped by customer/staff journey, with success metrics and practical user-facing rationale.
4. `docs/API-CONTRACT-AND-BACKEND-DEPENDENCIES.md` — all verified endpoints, known limitations/mismatches and requests to backend/security/ops teams. Never assert nonexistent contracts.
5. `docs/SECURITY-AND-PRIVACY-RISKS.md` — session tokens, PII/browser storage, client-only limitations, permissions and required backend/IIS controls.
6. `docs/RELEASE-CHECKLIST.md` — QA matrix, deployment/IIS checks, monitoring/privacy controls, production data safeguards, owner signoffs, rollback instructions and GO/NO-GO criteria.
7. A significantly expanded set of automated tests plus documented commands and verified results.
8. A short final summary stating **what code was changed**, **what tests were actually run**, **which P0/P1 items remain**, **what needs backend/ops/legal input**, and **why real-world production readiness cannot be certified by a frontend review alone**.

## EXECUTION INSTRUCTION — DO THE WORK

**Begin now.** Read the real code, build the baseline, write a prioritized audit, and implement **Phase 1 / P0 fixes before cosmetics**. Continue through the highest-value borrower and staff UX fixes in the same coding task, keeping the repository runnable after each batch. Do not spend the whole session re-describing the assignment. If the context/time window prevents completing the entire roadmap, finish the maximum safe, tested subset and leave a precise `NEXT_STEPS.md` with file-level implementation tasks, blockers and regression tests—not vague “later” promises. You may split substantial changes into a series of verifiable commits, but preserve the existing app, data contracts and financial controls throughout.
