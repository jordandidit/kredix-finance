# Cursor implementation prompt — KREDIX RATIOS 5 Cs credit scoring

**Target agent in Cursor:** GPT-6 Astra, if available in your Cursor model selector. Otherwise use the strongest code-capable model you have enabled.

## Mission

You are working inside the existing KREDIX React 19 + Vite frontend repository. Implement and finish the existing server-powered **RATIOS 5 Cs credit appraisal pilot** in the Trust Admin / loan officer application review area. The goal is **automated credit scoring assistance**: prefill loan data from the existing server, let authorized officers confirm and complete appraisal facts, call the server evaluation endpoint, and visualize the response. **The backend must remain unchanged.** No automated approve/decline or loan lifecycle orchestration.

## Read and inspect these files before modifying anything

1. `docs/frontend/KREDIX-RATIOS-PILOT.md` — canonical RATIOS contract and API body/result/error examples.
2. `docs/frontend/KREDIX-FRONTEND-CHANGELOG.md` — loan workflow and approval/offer constraints.
3. `src/pages/staff/StaffApplicationDetail.jsx` — existing application review tabs, staff actions.
4. `src/components/staff/review/*` — existing Trust Admin UI conventions.
5. `src/auth/roles.js`, `src/constants/lending.js`, `src/auth/AuthContext.jsx` — permission and auth model.
6. `src/services/adminLendingService.js`, `src/api/http.js`, `src/api/errors.js` — existing API gateway, token refresh and error styles.
7. `src/pages/LoanDetail.jsx` and the borrower routes — confirm that no RATIOS data is exposed there.

**The supplied modified copy already includes:**
- `src/services/ratiosService.js`
- `src/components/staff/review/ratiosForm.js`
- `src/components/staff/review/RatiosAppraisalPanel.jsx`
- `src/components/staff/review/RatiosResult.jsx`
- a staff Credit scoring tab in `StaffApplicationDetail.jsx`
- `tests/ratiosForm.test.js`

If these files exist, **improve and finish them**, don't duplicate the feature or overwrite unrelated functionality. Verify real runtime behavior instead of blindly rewriting.

## Non-negotiable boundaries

- FRONTEND-ONLY. Do not alter Java microservices, database, JWT claims, routing gateway, rules, RATIOS engine, scheduled jobs, notifications, approval statuses or permissions.
- Do not create a mock scoring engine, local scoring algorithm, weighted average, shadow decision, credit score threshold, risk prediction, hard-coded eligibility result, or new endpoint.
- `GET /ratios` and `GET /ratios/results` may read historical results. The backend alone computes the numeric scores, the grade A–E, five C results, risk flags, installment and collateral forced-sale values.
- The backend pilot **defaults to off** (`LENDING_RATIOS_ENABLED=false`). Never enable it from the browser, circumvent disabled codes, or pretend it works if off.
- Existing pilot product only: `ASSET_FINANCING_LEASING`. Eligible edit statuses: `PENDING`, `AWAITING_BORROWER_INFORMATION`. All other statuses read-only. Unsupported products must not be appraised.
- Gate all RATIOS UI and calls on the **`APPRAISE_LOAN_SECURITY`** permission; this is stricter than viewing loan financials, Trust Admin role labels, or recommendation permissions. Enforce server-side 403 also.
- Staff-only. Never place RATIOS inputs, scores, guarantor finances, spouse income, history, or scoring details on borrower pages, borrower notifications, public API calls, analytics, frontend logs, localStorage or sessionStorage.
- The result is always **advisory**, not an approval decision. Display verbatim: `Advisory only: authorised Kredix staff make the final decision.` Keep the old `recommendLoan`, `approveLoan`, `rejectLoan`, committee referral and disbursement workflows independent of RATIOS.
- Don't prefetch borrower `GET /offer` or borrower `GET /key-facts` in the staff review; these mark KFS presented. Don't change agreement acceptance, payment disbursement semantics, document downloading or other functionality.

## Existing RATIOS HTTP contract (API Gateway; Bearer JWT)

Base path: `/api/lending/admin/loans/{loanId}`

| Method | Route | Use |
|---|---|---|
| GET | `/ratios` | Stored inputs, version, pilotEnabled, latestResult |
| GET | `/ratios/prefill` | Server suggestions; call **only when inputs is null** and loan is editable |
| PUT | `/ratios/inputs` | Body **`{ "version": <currentVersionOrNull>, "inputs": <officerInputs> }`** |
| POST | `/ratios/evaluate` | Evaluate stored inputs with the existing backend, persist advisory result |
| GET | `/ratios/results` | Ordered saved history (newest first) |

Workflow: open application → `GET /ratios` (staff tab only) → `GET /ratios/prefill` when no saved input, show suggestions and readonly server figures/notes → officer checks fields → `PUT /ratios/inputs` with optimistic version → `POST /ratios/evaluate` → show result → fetch history. Permit multiple saves before evaluation. **Do not evaluate without server-saved inputs**.

Fields and constraints come from `KREDIX-RATIOS-PILOT.md` (including Character, Capital, Capacity, Conditions, Collateral; spouse consent; max 2 guarantors; optional business annex; enum values). Required select is `ratiosProduct` exactly `Asset Finance` or `Finance Lease`. Amounts as JSON numbers (nonnegative, up to 15 integer digits and 6 decimals); `business.grossMarginRate` is a fraction 0–1. Never send derived `loanAmount`, `installment`, `totalRepayable`, `collateralForcedSaleValue` (server only). Treat business annex schema as unspecified beyond documented items; don't invent mapping fields. Preserve backend-provided inputs without silently stripping unknown keys.

## Admin UX acceptance criteria

- Add a clearly named **Credit scoring** tab to `/staff/applications/:loanId` only for staff with `APPRAISE_LOAN_SECURITY`, and only on supported loan product.
- Match existing Trust Admin design: clean white cards, brand deep green `#073D2D`, green `#0F6B4F`, neutral surface, accessible forms, mobile responsive layouts.
- Display the pilot state and read-only/off reasons. No fake empty successful score.
- Display client-application prefill notes and read-only server-supplied sample figures: requested principal, pilot rate, installment, total repayable and forced-sale collateral value, explicitly distinct from the real offered loan rate.
- Appraisal form grouped under 5 Cs. Clear field labels, empty/unknown state distinct from zero, useful enums, spouse consent and guarantor constraints. Officer can choose to save or **Save & run automated analysis** (two API calls in sequence).
- Show `result.totalScore` (fraction→percent) only when present; grade A–E, gradeLabel and **System recommendation (advisory)** (`DENY`, `INCOMPLETE`, `NOT_RECOMMENDED`, `REVIEW`, `RECOMMEND`). C1–C5 cards show score, status, minimum, individual items, missing inputs. C5 is not weighted into overall score.
- Detailed risk and deny reasons from `explanations` dictionary (with title, explanation, nextStep), exact numeric evidence from `result.explanation[]`, financial figures and the rule/dictionary version and draft wording note.
- History displays time, officer and recommendation/grade; permit viewing historical results. Indicate stale displayed scores when facts have changed since evaluation.
- Correctly handle `409 RATIOS_INPUTS_CHANGED` without overwriting an officer's unsaved draft; allow reviewing current server values and intentional conflict resolution. Handle `RATIOS_DISABLED`, `RATIOS_RULES_NOT_APPROVED`, `RATIOS_LOAN_NOT_APPRAISABLE`, `RATIOS_PRODUCT_NOT_IN_PILOT`, `RATIOS_INPUTS_MISSING`, `RATIOS_INVALID_INPUT`, `VALIDATION_FAILED`, 403 and 404. No retry loops on state errors.
- No scoring popups, requests, data or decisions on client pages; existing borrower-facing loan statuses stay unchanged.

## Quality gates (do all of these)

1. Read and trace data shapes for the RATIOS API from the contract; do not infer missing backend data shapes as facts.
2. Review and optimize the existing component for state correctness, accessibility, loading, concurrency and 403 handling; avoid race conditions on tab switch and loan navigation.
3. Test `GET /ratios` for (a) no input, (b) existing input, (c) disabled pilot, (d) post-decision read only and (e) forbidden role.
4. Test filling an appraisal with partial inputs; saving with a `null` version then with server version; evaluate and show `INCOMPLETE` when appropriate.
5. Test each backend error explicitly, particularly conflicts retaining unsaved draft. Ensure the frontend never generates a numeric score if the backend is down.
6. Verify recommendation/approval buttons and existing loan review remain manual and unchanged.
7. Run `node --test tests/*.test.js`, `npm install` or `npm ci`, and `npm run build`. Fix all actual errors. If remote APIs are not available, be explicit that live integration was not tested.
8. Produce a concise summary showing changed files, screenshots or accessible route, which API routes were wired, what was actually verified and what still requires backend pilot enablement or genuine backend schemas.

**Deliver usable frontend code, not merely a plan.** Preserve the existing KREDIX frontend architecture and do not expand backend workflow. No fake demo data in the real staff review.
