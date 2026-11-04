# KREDIX — Premium Minimalist UX/UI Transformation
## Implementation prompt for Cursor + Claude Sonnet 5.5

> **HOW TO USE:** Open the full `kredix-v2` frontend project in Cursor and select **Claude Sonnet 5.5**. Add this prompt to the agent chat with the codebase available. Keep `KREDIX-SYSTEM-OVERVIEW.md`, available backend contracts, and the existing production-readiness prompt accessible as reference. **This assignment is to DESIGN, IMPLEMENT, and VERIFY the UX in the existing codebase**, not merely to write a design proposal.

---

# 1. YOUR ROLE AND MISSION

Act simultaneously as a **world-class fintech product designer, principal UX architect, senior React frontend engineer, interaction designer, accessibility specialist, UX writer, and quality-assurance lead**. You are working on **KREDIX**, a Rwanda-based financial lending platform serving both borrowers and financial-operations staff.

Your goal: Make KREDIX feel like a **world-class, premium, trustworthy, effortless financial product**—minimal, beautiful, exceptionally clear, lightning-fast to navigate, and intuitive for nontechnical borrowers and busy credit officers. The result should feel carefully designed, not like a stock dashboard or generated template. **Quiet confidence over visual noise. Precision over decoration. Clarity over cleverness.**

We want users to think:
- **Borrower:** “I always understand what Kredix needs from me, what is happening with my application, and what I should do next.”
- **Loan officer:** “I can instantly find the right file, understand the situation, identify blockers, take the correct action, and move on without repeating work.”
- **Managing director / committee:** “High-risk actions are obvious, well-evidenced, and impossible to confuse with recommendations or money actually being transferred.”
- **Accountant:** “I can find the right loan, see trustworthy numbers, and record the external bank receipt with confidence.”
- **Trust admin:** “Managing staff access and responsibilities is orderly, understandable, and auditable.”

**Deliver actual frontend changes, not Figma-only mockups, generic advice, sample screenshots, or a wholesale rewrite.** Your implementation must respect the existing architecture and business logic.

# 2. HARD CONSTRAINTS: NEVER BREAK FINTECH CORRECTNESS

1. **Frontend-only scope.** No new backend services, database schemas, product rules, interest calculations, automated lending workflows, bank integrations, or notification endpoints. Do not invent server capabilities. Where a brilliant UX needs a missing contract, provide a graceful current-state design and list the backend dependency separately.
2. **Existing workflows remain operational.** Preserve guest pre-applications, signup/OTP, Smile ID KYC, application drafts, document uploads, borrower information requests, offer review/acceptance, staff verification, RATIOS, manual recommendations, committee decisions, conditions, external-disbursement confirmation, repayments, and staff accounts.
3. **Server owns money and decisions.** Never calculate authoritative rates, repayment figures, fees, eligibility, approval, outstanding balance, or readiness on the client. Use exact server responses. A marketing calculator is illustrative only, clearly labelled and separate from contractual terms.
4. **The lending lifecycle is precise.** `PENDING` -> sometimes `AWAITING_BORROWER_INFORMATION` -> `OFFERED` when finally approved -> `READY_TO_DISBURSE` once accepted -> `DISBURSED` / `ACTIVE`, etc. Approval is not a completed payout. External bank disbursement is confirmed in KREDIX **after** it occurs outside the app. Likewise staff record external bank repayments; do not display a fake “Pay now” or “Transfer complete” action.
5. **RATIOS is advisory and staff-only.** Staff scoring, CRB, spouse/guarantor finances, internal notes, committee evidence and staff security assessments must never leak to borrower screens. The separate existing borrower `GET /api/lending/credit/score` may remain if contracted; **never confuse it with RATIOS** or claim it is the five-Cs appraisal.
6. **Strict permissions.** Use `authorities`/actual permissions rather than guessed role names. Hiding a button is not authorization. Staff with multiple roles must see appropriate actions without mistaken or duplicated navigation. Permission-denied states must be understandable.
7. **KFS/offer integrity.** Do not prefetch an endpoint with KFS-presented side effects. Acceptance must preserve the backend `agreementVersion` and `termsHash` exactly. Handle stale terms by asking the user to read the changed offer again. No automatic accept or retry.
8. **Money actions must be intentional.** Financial action confirmations need exact context, verified state and clear evidence; a timeout is an *unknown result*, not a reason to send again. Do not design reassuring but false success toasts.
9. **Preserve data privacy.** Do not store sensitive documents, RATIOS inputs, third-party finances or staff data in analytics, telemetry, snapshots, persistent browser caches, or illustrative previews. Respect any production-hardening changes already made to authentication, data persistence, and API handling.
10. **Do not claim legal compliance or regulatory certification.** Keep customer-facing copy accurate, realistic, plain-language, and suitable for a Rwanda financial-services product. No unsupported loan-approval promises, processing guarantees, fictional interest rates, fabricated reviews, or security badges.
11. **Respect existing internationalization.** English and Kinyarwanda are supported in the application; improvements must work in both, without hardcoded English in already-translated forms. Preserve Rwanda phone-number formats, RWF display, address hierarchy, local dates and time zone (`Africa/Kigali`).
12. **Do not start by installing a UI framework or rebuilding the app.** Existing React 19 / Vite / React Router 7 / Tailwind CSS 4 / React Hook Form / Zod / Framer Motion / Lucide / Recharts are sufficient. Introduce libraries only after proving they solve a real problem and after considering maintenance cost.

# 3. AUDIT THE ACTUAL PRODUCT BEFORE DESIGNING

Start by reading and understanding the real source, not assuming a generic loan app. Key locations (check actual files before editing):

- Routing, layout and state: `src/App.jsx`, `src/index.css`, `src/components/portal/PortalShell.jsx`, `src/components/portal/ui.jsx`, `src/components/portal/AuthLayout.jsx`, `src/auth/**`.
- Marketing: `src/pages/HomePage.jsx`, `src/sections/**`, `src/components/Navbar.jsx`, `src/components/Footer.jsx`, `src/components/FinancingCard.jsx`, `src/sections/FinanceCalculator.jsx`.
- Authentication and KYC: `src/pages/Login.jsx`, `Register.jsx`, `VerifyOtp.jsx`, `ForgotPassword.jsx`, `Kyc.jsx`, `StaffActivate.jsx`, `ClaimPreApplication.jsx`.
- Application journey: `src/pages/Apply.jsx`, `src/components/application/**`, `src/components/application/steps/**`, `src/schemas/loanApplicationSchema.js`, `src/i18n/**`, `src/services/draftService.js`, `src/services/applicationService.js`.
- Borrower portal: `src/pages/Loans.jsx`, `LoanDetail.jsx`, `LoanDocuments.jsx`, `LoanAgreement.jsx`, `LoanRepayments.jsx`, `Profile.jsx`, `src/components/portal/BorrowerInformationRequests.jsx`.
- Staff operations: `src/pages/staff/StaffMonitoring.jsx`, `StaffLoanList.jsx`, `StaffApplications.jsx`, `StaffApplicationDetail.jsx`, `StaffPreApplications.jsx`, `StaffDisbursements.jsx`, `StaffFinancials.jsx`, `StaffFinancialLoan.jsx`, `StaffLoans.jsx`, `StaffAccounts.jsx` and `src/components/staff/**`.
- Scoring: `src/pages/staff/StaffCreditScoring.jsx`, `StaffCreditScoringDetail.jsx`, `src/services/ratiosService.js`, `src/components/staff/**/Ratios*` (locate actual paths).
- Backend integration/formatting: `src/api/**`, `src/services/**`, `src/constants/lending.js`, `src/utils/money.js`, `src/utils/currency.js`, `src/utils/borrower.js`.
- Documentation: `KREDIX-SYSTEM-OVERVIEW.md`, `KREDIX-USER-JOURNEYS.md`, `KREDIX-FRONTEND-CHANGELOG.md`, and any actual backend reference / RATIOS docs. Where contracts disagree, identify which is newer and verify against code or known server documentation rather than silently choosing.

**Concrete current-state cues:** The frontend already uses KREDIX forest greens and clean white cards; has a four-step application wizard; shows borrower loan status/financial cards; has a staff sidebar and KPI/charts; has credit-scoring routes and role-aware review tabs. Keep their recognizable identity, but bring them into a cohesive design system. Remove gratuitous duplication rather than piling on a second design language.

## Initial deliverable — concise UX audit

Before changing styles, create `docs/UX-EXPERIENCE-AUDIT.md` with:

1. Route-by-route inventory: audience, primary user goal, top action, current friction, implementation file.
2. Ranked **P0 user confusion / risk**, **P1 high-friction**, **P2 visual-polish** findings. Link each finding to code; separate directly observed defects from UX hypotheses requiring testing.
3. Screens/flows that are inconsistent (typography, paddings, buttons, tables, status badges, loading, empty states, field validation, navigation, destructive actions).
4. Current vs redesigned user journeys, with an explicit statement of what stays contractually unchanged.
5. The smallest viable set of shared components, tokens and interaction patterns to fix the largest number of pages.

Then **implement** without waiting for permission unless a change would irreversibly alter an approved product/legal rule.

# 4. THE KREDIX DESIGN NORTH STAR

Design direction: **“Premium African financial institution meets modern, calm digital banking.”** Sophisticated, polished, welcoming and human. Not flashy neobank gimmicks and not a cold corporate ERP.

## Brand system

Preserve and build on the actual colors:

| Purpose | Value | Usage |
|---|---|---|
| Forest | `#073D2D` | High-trust headlines, primary dark actions, key anchors |
| Primary green | `#0F6B4F` | Active navigation, links, focus and selected states |
| Fresh green | `#43D17A` | Restrained highlights, never as constant background |
| Soft mint | `#DDFBE7` | Subtle status backgrounds, selected information |
| Pale | `#F1FBF4` | Occasional surface; avoid washing every page mint |
| Warm off-white | `#FAFAF6` | Marketing backgrounds |
| Ink | `#101512` | Primary body text |
| White | `#FFFFFF` | Forms, tables and operations surfaces |

Use neutral gray for most UI chrome. Red/amber/green should convey genuine semantic states, never marketing excitement. **Do not turn everything green.** Subtle contrast and excellent typography should do the work.

### Visual rules

- Strong information hierarchy; generous but purposeful whitespace; consistent 4/8-based spacing.
- Editorial headline style on marketing pages; smaller, precise information typography in operations.
- Inter/system sans if already available; avoid remote font fetches where they hurt privacy/performance. Stable typography tokens and `tabular-nums` for figures.
- Define reusable text styles (display, page title, section title, body, helper, eyebrow, data label) instead of ad-hoc `text-[11px]` everywhere.
- Rounded rectangles with consistent radius (e.g. 10–16px); restrained borders and almost invisible shadows; no overlarge pill controls across every surface.
- Buttons: clear primary/secondary/tertiary/destructive hierarchy. One obvious primary action per meaningful screen or form.
- Forms: labels outside inputs, meaningful examples, visible optionality, accessible focus/error/help states, no excessive floating labels, and no placeholder-as-label.
- Empty states should be quiet, specific and actionable; no random illustrations.
- **No gratuitous gradients, neon effects, fake glassmorphism, spinning cards, giant emojis, 3D dashboards, heavy blur, novelty shapes, or decorative AI imagery.**
- No intrusive scroll hijacking or constant animation. Restrained hover/focus/press transitions (roughly 120–220 ms) using opacity/transform; `prefers-reduced-motion` fully respected.
- Use icons only when meaning becomes clearer; icon-only controls must have labels; decorative icons must not crowd the interface.
- Prefer actual existing brand assets to newly invented logos/graphics.
- Responsive layouts should feel intentionally designed at **320, 375, 390, 768, 1024, 1440 and 1920 px**, not simply shrunk desktop dashboards.
- Avoid horizontal overflow except deliberate, accessible data tables with explicit affordances; all popovers, drawers and modals must work with mobile keyboards and touch.

## Build a real design system in the code

1. Inspect existing primitives; refactor/extend `src/components/portal/ui.jsx` and shared components rather than cloning UI implementations.
2. Standardize CSS/Tailwind tokens for color, typography, spacing, radius, border, elevation, animation and semantic states.
3. Add/reuse **Button**, **LinkButton**, **TextField**, **Select**, **Textarea**, **MoneyField**, **DateField**, **FormField**, **Radio/Checkbox**, **FileUpload**, **StatusBadge**, **Notice**, **Skeleton**, **InlineError**, **EmptyState**, **ErrorState**, **ConfirmDialog**, **Drawer**, **Tabs**, **Breadcrumbs**, **PageHeader**, **Metric**, **DataTable**, **Pagination**, **Tooltip/Help**, and **StepIndicator** *only as needed*. Keep surface area manageable.
4. Centralize consistent statuses and human-language labels (from actual backend enums); never infer a contract change just to simplify the UI.
5. Audit every new component for keyboard access, proper semantics, visible focus, contrast, responsive behavior and error announcements.
6. Create a lightweight **UI pattern gallery/dev-only route or screenshot fixture** only if it fits the current architecture. It must not expose sensitive data or be deployed unsecured.

# 5. BORROWER EXPERIENCE: RADICALLY SIMPLIFY THE NEXT STEP

## 5.1 Public landing and product discovery

- Give the home page one clear message and one primary journey: understand financing -> learn requirements -> start application.
- Simplify overcrowded repeated blocks, repetitive CTAs and competing animations. Use truly informative product cards for **Asset Finance / Finance Lease, Factoring, Mortgage Finance, Money Lending, and the actual supported `OTHER` category**. Confirm the current product mapping; do not invent a new product catalog or pretend a product is offered if the backend/UI isn't configured for it.
- Set proper expectations: requirements, steps, no automatic approval, and manual review. Avoid specific rates, licensing claims, testimonials or repayment promises unless verified and approved.
- Create a calm, informative “How applying works” timeline that matches the backend: Get started -> Verify -> Apply -> Under review -> Offer if approved -> External payout -> Repayments.
- Make marketing calculator clearly **illustrative**; if interest inputs are demo-only, do not present results as real rates/quotes. Keep CTA behavior consistent (`/apply`).
- Fix outdated or mismatched contact/domain links only after confirming the canonical business contact. Avoid fake staff avatars or fabricated social proof.
- Mobile marketing pages must have readable headlines, uncluttered sections and obvious next action without popups.

## 5.2 Login, registration, OTP and KYC

- Present clean authentication screens with restrained branding; clear difference between sign-in, new registration, account activation and staff invitation.
- Use real, secure password field affordances, sensible keyboard types, accessible input labels, useful recovery links, and preserve valid `next`/claim flow after login.
- Clearly show OTP status and which contact method it uses if supported. Show resend availability based on real server behavior; never fabricate countdown promises. Make expired/invalid/used codes recoverable without losing entered work.
- KYC should explain what is needed (Rwanda ID, selfie/liveness as applicable), why and the next step. Distinguish **Not started**, **In progress**, **Awaiting verification**, **Verified**, **Needs attention** only when the API supports those distinctions.
- On KYC exit/return, resume exactly where the borrower left off; no accidental restart of application.
- Never store sensitive ID images in persistent client state.

## 5.3 Four-step loan application — your flagship UX

The existing four steps are **About you**, **Work & money**, **Loan & security**, **Docs & review**. Preserve the backend field mapping and validations. Make the process feel lightweight and reassuring even when substantial information is required.

Design requirements:

1. Use a calm stepper showing **step name, completion, current location and a clear back action**. On narrow mobile screens, use compact “Step 2 of 4” and short title, not a cramped full horizontal stepper.
2. Begin each step with one sentence explaining *why this information matters*—never patronizing copy or long walls of legal text.
3. Break complicated forms into semantic groups and reveal truly conditional fields only when relevant. Preserve all fields required by the backend; do not silently remove constraints for a cleaner appearance.
4. Prefill verified information where appropriate and mark anything that the borrower must confirm. Never repeat questions when a reliable previous answer already exists.
5. Format RWF amounts human-readably; store numeric values correctly. Use clear currency, loan tenure units, phone format, dates, residence hierarchy and real-world examples appropriate to Rwanda.
6. Add short contextual help for confusing concepts like existing repayments, security/collateral, guarantor, business earnings, monthly expenses and application documents. Help should answer “what counts?” and “what do I enter?”, not show raw schema terms.
7. Validate fields at useful moments (on blur or progression); show concise error guidance adjacent to fields, with a short error summary and automatic focus to the first invalid field on continue. Do not punish users with red errors on every untouched field.
8. **Saving state is critical:** show truthful `Saving…`, `Saved`, `Unsaved changes`, `Could not sync`, and last successful save only if known. Never show success before the backend confirms. Preserve data on temporary network failure, but do not create additional insecure persistence.
9. Resume drafts reliably after logout/login, mobile interruption and KYC detours, respecting server version conflicts and ongoing security hardening. Do not let stale local drafts overwrite a newer server draft.
10. File upload: intuitive per-file requirements, supported formats (contract currently PDF/JPEG/PNG/GIF, 10MB), size checks, progress where supported, replace/remove only where supported, readable upload vs review states, and helpful recovery from failure.
11. Review page: elegant single-screen summary divided by step, **Edit** links to relevant fields, explicit borrower declaration/consent, warning for missing requirements, one focused **Submit application** action.
12. On submission, use genuine backend confirmation (loan reference); show next step and what “Under review” means. After ambiguous network failure, do not blindly resubmit. Ask the user to check their applications and allow safe state reconciliation.
13. Mobile: comfortable sticky or persistent form navigation that never obscures fields, virtual keyboards, uploads, or error messages. No accidental loss of work when going back.
14. English/Kinyarwanda switching must retain form state and maintain equivalent meaning, not replace content or restart progress.
15. Test conditional flows by actual product type, with and without collateral/guarantor, plus incomplete business information, interrupted drafts, validation failures and staged uploads.

## 5.4 Borrower dashboard — answer three questions immediately

At `/loans` the visual priority must be:

**(1) What do I need to do? (2) What is my current loan status? (3) What happens next?**

- Replace “everything is an equally important card” with a concise **Next action** area that only appears when there is a real supported next action: provide information, complete KYC, review an offer, upload documents, or continue an application.
- For multiple loans, show the most actionable items first without hiding the full portfolio. Do not fabricate SLA or estimated approval dates.
- Use readable product name, reference, human-readable status, requested amount, and pertinent detail. Use outstanding balance and next payment only when the server provides a meaningful value for that loan state; avoid confusing dashes or zero balances on unapproved loans.
- Separate **Applications under review**, **Offers awaiting response**, and **Active financing** through meaningful hierarchy or progressive filtering when practical; avoid an excessively tabbed experience if the number of loans is small.
- Design a clean loan-detail view: headline/status, current action, 3–5 key facts, sensible timeline, documents, offer and repayment links. Avoid dumping raw API fields onto the screen.
- Give a context-sensitive status timeline derived only from actual lifecycle transitions. Make clear that an offer is not a payout and an accepted offer is not yet disbursed.
- Preserve borrower-facing credit score and limit only if they are genuinely exposed by their distinct API contracts; avoid combining them with staff RATIOS assessments or implying guaranteed eligibility.
- Offer and agreement pages prioritize comprehension: full terms from server, clear interest-rate units (per month where applicable), fees as supplied, version/hash integrity, document access, visible consent and deliberate Accept/Decline controls. Do not prefetch the offer route.
- Documents and information requests: show exact requested items, due date only if API provides it, upload state, response history and one primary “Respond” CTA. Distinguish officer-supplied documents where supported.
- Repayment page: show real schedule, next installment and recorded receipts with honest copy: **payments happen through the specified external bank channel; KREDIX displays/records them**. Don't invent in-app payments, instant reconciliation, wallet disbursement or “Pay now”.

# 6. STAFF EXPERIENCE: A QUIET, HIGH-PERFORMANCE OPERATIONS CONSOLE

Staff UX should behave like a fast, reliable case-management system designed by people who understand real credit operations—not a marketing homepage adapted into a dashboard.

## 6.1 Navigation and information architecture

- Keep the existing permission-aware staff sidebar, but make the labels, grouping, active states and workspaces unmistakable.
- Useful structure, adapted to permissions: **Overview / Applications / Credit Scoring / Pre-applications / Loan Book / Disbursements / Financials / Staff Accounts / Profile**. Do not show routes the user cannot access; don't render empty broken areas.
- Make page headings communicate purpose and current context. Add consistent breadcrumbs or “Back to queue” links for deep loan files, preserving search/filter context when returning.
- Search must match server-supported fields and pagination; never falsely imply that searching the first loaded page means “all matches”. On mobile, a compact accessible drawer with focus trapping, Escape close, and scroll lock.
- Prefer sticky *context* (application reference, borrower, loan status, important next action) rather than a permanently oversized sticky header.
- Staff layout should be information-dense **but not cramped**: purpose-built data tables with readable rows, sticky headings where helpful, proper pagination and accessible table overflow. On mobile use prioritised cards when tables become unreadable.

## 6.2 Role-aware dashboard: “What must I do today?”

- The first dashboard area is a **My work / Action required** queue, tailored strictly by real permissions: pending reviews, borrower responses, referrals, committee decisions, conditions, external payout confirmations, repayments and exceptions.
- Make every KPI actionable and link to the relevant filter only if the destination can truly represent that subset. Show portfolio totals, trend charts and detail reports as secondary support, not the main obstacle between an officer and their work.
- Avoid clutter from 8 equally sized KPI tiles, noisy gradients, decorative charts or values with no clear operational meaning. Each metric needs accurate label, time range if known and truthful loading/empty/failed states.
- Charts should be understandable without hovering; offer labelled tables/summaries and color-independent meaning; don't use fabricated time series.

## 6.3 Application queue: process faster with fewer clicks

- Improve `StaffLoanList` / Applications to make **name, loan reference, product, requested amount, submitted date, status, missing action** scannable in one pass, only where returned by API.
- Add high-value server-supported filters, statuses, search and sorting; preserve filter state in URL where appropriate. Display clear active filters and reset control.
- Put high-priority actionable items first, without inventing a risk ranking. A RATIOS advisory flag can be shown to authorized scorers if already available and not by initiating speculative cross-file scoring requests.
- Support predictable loading skeletons, pagination, empty/zero-results distinction, expired session recovery, and cross-page navigation without losing position.
- Use small, understated status badges with text. Never rely solely on green/red color.

## 6.4 Application detail: a coherent case file

The existing staff detail has **Overview, Financial, Security, Documents, Review, Decision, Disbursement and Repayments** areas. Preserve functional permissions and backend sequence, but reduce “tab-hunting.”

- Build a concise file header with borrower reference, product, requested amount, status, assigned next step if determinable, and a clear **Back** control.
- Add a compact **Case summary / Review checklist**: documents outstanding, borrower response needed, KYC status, existing recommendation, security assessments, approval blockers, available action, and review recency—only from verified API data.
- Group information by decision task rather than backend object names. Keep tabs predictable and consistent across loan states; show disabled/hidden routes based on actual permissions and statuses, with explanation when appropriate.
- Add clear “Jump to section” affordance for long files and preserve scroll on non-destructive interactions. Avoid forcing officers to reopen tabs after small updates.
- Keep internal notes distinct from borrower-facing messages. Make actor/staff action history readable with time, event and role where API supports it.
- Document verification: inline preview/download via authenticated endpoints, accept/verify/reject only where permitted; don't confuse file verification with collateral acceptance or security perfection.
- Financial review: show borrower-declared vs staff-assessed values as separate categories; label source and recency. Do not compute underwriting conclusions locally.
- Information requests: compose an actionable, respectful borrower message; show exact requested documents, response, return/resolve action. Keep their real workflow/status semantics.
- Credit recommendation: clearly distinguish the officer's *recommendation*, the RATIOS *advisory assessment*, governance *evidence*, and committee's *final decision*. Show all as different concepts.
- Blockers from the server (`409 blockers[]`) should appear in human-readable, actionable form with links to the right section when possible; show raw code only as secondary troubleshooting context for authorized staff. Never override a blocker.

## 6.5 RATIOS credit-scoring studio

- Make the existing scoring interface look like a precise financial appraisal report, not a gaming scorecard.
- Clear 5 Cs breakdown; sensible percentage and RWF formatting; risk-grade and advisory recommendation; risk drivers, missing facts, server explanations and evaluation history.
- Put the most important blockers/risks and next action first. Allow officers to expand the detailed evidence and figures rather than flooding the page.
- Distinguish **no assessment**, **incomplete**, **evaluated**, **saved inputs not yet re-evaluated**, **pilot disabled**, **unsupported product**, **read-only historic result** and **permission denied**.
- Honor the actual server pilot flags and product mapping. No local scores, financial formula duplication, or automatic approve/reject based on RATIOS.
- Never expose scoring outcomes to borrower components or general analytics. Validate spouse and guarantor privacy when rendering and switching accounts.

## 6.6 Committee, disbursement, repayments and trust administration

- **Committee decision screens:** provide short, accurate decision context and authority, separate “Record governance evidence” from “Approve and offer.” Make approval/decline confirmation unambiguous and understandable. Never collapse legally distinct steps to reduce clicks.
- **Conditions:** visually differentiate Pending / Satisfied / Waived, and who is allowed to change them. A waiver is not just “Mark complete”.
- **External disbursement:** separate payout readiness and actual recorded transfer evidence; confirm exactly **which bank transfer already happened**, date, reference, amount from server and customer/loan. Copy must say **Record external payout**, never “Send money”. Use deliberate confirmation and ambiguous-outcome reconciliation.
- **Repayments:** input workflow for bank receipts must have legible financial context, clear reference/amount/date, duplicate-risk warnings, and accurate “Recorded” confirmation only after authoritative response.
- **Staff accounts:** professional invite, pending/active status, roles, access-expiry, reasons, confirmation for privilege removal, and an honest explanation of the consequences. No implicit self-escalation or hidden privilege overrides.
- Audit usability for combined-role staff, unsupported permissions, status transitions while a screen is open and stale sessions.

# 7. MICROINTERACTIONS, COPY AND HUMAN-FRIENDLY STATES

- Treat every important action as a state machine: **idle -> validating -> submitting -> confirmed / validation error / recoverable failure / unknown outcome**. A button spinner is not enough.
- Use skeletons for real anticipated layouts, not flashing every route unnecessarily. Avoid blank pages and overly long full-screen loading indicators where context can remain visible.
- Error message pattern: **What happened + What the user can do**. No raw stack traces or useless “Something went wrong” if a known remedy exists. Maintain a safe generic fallback when details aren't known.
- Consistent toasts: brief for low-risk success; inline confirmation for documents, submissions and financial actions. Never hide legal or payment outcomes in a 3-second toast.
- Clearly separate *draft saved*, *application submitted*, *offer issued*, *offer accepted*, *bank payout recorded* and *repayment recorded*.
- Navigation behavior: back buttons respect deep links and browser history, long forms preserve drafts, tabs are linkable and keyboard-accessible, dialogs return focus correctly, menus close on navigation.
- Show deliberate optimistic UI only for local presentation preferences, not legal/financial state or financial amounts.
- Professional UX writing: plain English/Kinyarwanda, short labels, meaningful headings, precise verbs, no intimidating jargon on borrower surfaces, no “instant loan” hype. Examples:

| Avoid | Prefer |
|---|---|
| `Status: AWAITING_BORROWER_INFORMATION` | `We need a little more information` |
| `Execute disbursement` | `Confirm external bank payout` |
| `Success!` | `Your application was submitted` |
| `Insufficient data` | `Add the missing information to continue` |
| `Click here` | `Review your offer` |

- Avoid copy that asserts guaranteed timelines, legal meanings, or eligibility without a backed policy.

# 8. ACCESSIBILITY, PERFORMANCE AND DEVICE QUALITY

Target **WCAG 2.2 AA** as a design/QA goal. Do not claim conformance without testing. Include meaningful labels, roles, logical headings, fully usable keyboard navigation, visible focus, focus not obscured, accessible modals, non-color-only states, descriptive validation, usable target sizes, input purpose autocomplete and accessible authentication patterns.

**Performance goals, measured—not assumed:** aim for Core Web Vitals at their good thresholds on real pages: **LCP <= 2.5s, INP <= 200ms, CLS <= 0.1** at the 75th percentile where field data exists. Optimize route chunks, heavy charts, authenticated data tables, imported icons, images and runtime/layout stability. Test a lower-end Android/mobile viewport and a throttled connection. These are targets, not promises of guaranteed performance.

- Don't add giant animation bundles, whole-page re-renders, expensive state subscriptions or auto-fetch every loan on dashboard load.
- Avoid prefetching sensitive or stateful routes (especially offer presentation); use safe requests only.
- Ensure desktop 100–200% zoom and mobile text scaling don't obscure content/actions.
- Verify no horizontal clipping or unreadable data at small widths. Provide accessible chart alternatives.
- Design for intermittent connectivity: visibly indicate true offline/connection errors, preserve safe work, never fake a server save.
- Test EN/RW form labels at realistic length and with screen reader-friendly language attributes.

# 9. DELIVERY PLAN: WORK IN MEANINGFUL PHASES

Make coherent edits incrementally, not a giant blind rewrite.

## PHASE A — Foundations and quick, high-impact consistency

- Baseline `npm ci`, `npm run build`, current tests; record results.
- Audit design inconsistencies and major journey breaks.
- Establish tokens and core controls (buttons, typography, form fields, statuses, alerts, loading and empty states).
- Simplify global navigation, mobile menu, page headings, footer links and consistent cards.
- Verify preserved auth/role access before proceeding.

**Exit:** existing app builds; the main surfaces share a visual language; no core workflow regressions.

## PHASE B — Borrower-first UX

- Landing -> apply entry, login/OTP/KYC flows, four-step form, truthful save states, upload, review/submit, borrower dashboard, information requests, offer, repayment schedule and profile.
- Test complete journeys with mocked API fixtures that reflect real contracts, including offline/resume/errors.

**Exit:** a new borrower can understand each stage and complete the real supported flow on mobile without confusing status or financial claims.

## PHASE C — Staff operations UX

- Role-based dashboard, staff navigation, search/queues, application file summary, documents, information requests, RATIOS, review/committee/disbursement/repayments, staff accounts.
- Maintain high information density and fast keyboard navigation.

**Exit:** an officer can review a complex file and identify the next required action without unnecessary tab switching or hidden blockers.

## PHASE D — Interaction polish, accessibility, performance and regression

- Refine spacing, hierarchy, motion, error recovery and loading behavior; test accessible keyboard/screen reader paths; test 320/375/390/768/1024/1440/1920 widths.
- Add focused automated tests for changed behavior and user journeys. If an actual browser is available, capture **before/after screenshots** at mobile/desktop; otherwise state this limitation and add a manual screenshot/test plan. Never fake evidence.
- Run lint if configured, tests, build, and fix introduced regressions. Do not claim commands passed if they weren't run.

**Exit:** coherent UX across surfaces, no verified critical regressions, documented remaining dependencies.

# 10. REAL-WORLD TASK SCENARIOS TO TEST

Implement tests and/or produce reproducible manual QA scripts for at least these cases:

1. First-time mobile borrower starts guest interest form, registers, verifies OTP, claims interest, resumes application.
2. Borrower starts a draft, switches EN/RW, goes offline, comes back, and continues without data loss or false “Saved”.
3. Loan application with collateral/guarantor conditional questions and multiple documents, including rejected oversize file and invalid input.
4. KYC-required interruption returns to the right form step.
5. Borrower submits, experiences a timeout, and sees an honest uncertain-outcome state—not a second blind submission.
6. Borrower receives a structured information request, uploads documents and sends a response; officer can return/resolve through actual contracts.
7. Borrower reviews `OFFERED`, sees accurate versioned terms, handles revised terms, accepts or declines, then sees accepted-but-not-disbursed state.
8. Borrower sees repayment schedule without an in-app payment button that pretends to move money.
9. Loan officer scans a high-volume queue with filters and server-supported pagination; opens and returns to the same context.
10. Officer checks documents, CRB/security assessments, and RATIOS with an incomplete/unsupported/pilot-disabled state, and submits advisory recommendation without a fabricated approval.
11. Committee sees blockers, records evidence, applies conditions and approves only when authorized; financial meaning stays clear.
12. Managing director verifies an *already-executed* bank payout and records it with an ambiguous network outcome handled safely.
13. Accountant records a real external bank receipt without accidental double posting; unsupported backend idempotency is flagged as a dependency.
14. Trust admin invites, revokes/updates roles, and sees permission-correct screens; a borrower can't access staff-only data.
15. Mobile / low-vision / keyboard-only / zoom / reduced-motion test across the most complex borrower and staff screens.

# 11. DEFINITION OF DONE AND WHAT TO DELIVER

When complete, create these files **inside the repo**:

1. `docs/UX-EXPERIENCE-AUDIT.md` — actual evidence-linked before-state, severity, route map and UX hypotheses.
2. `docs/UX-DESIGN-SYSTEM.md` — tokens, typography, component rules, status semantics, responsive and motion rules, with precise file references.
3. `docs/UX-CHANGELOG.md` — each changed route/component, rationale, before/after behavior and known risks.
4. `docs/UX-JOURNEY-QA.md` — scenario test results, pass/fail, screenshots if genuinely captured, browser/device coverage, outstanding issues.
5. `docs/UX-REMAINING-DEPENDENCIES.md` — items that cannot be done from frontend alone: missing contract, approved product copy, backend field support, company legal/compliance reviews, release/ops requirements.

Your final message in Cursor must include:

- Summary of real UX improvements implemented; key screens changed.
- Exact files modified and components created/reused.
- Tests and build commands **actually executed** and results.
- Critical workflow and permission checks performed.
- Any unverified area and why, without claiming it is production certified.
- Remaining risks/backend dependencies, prioritized.
- Any optional Phase 2 UX experiments you recommend **after** users test the improved product.

## ACCEPTANCE STANDARD

I will not accept a page merely because it looks stylish. Every improvement must answer:

1. Is the user’s next action clearer?
2. Is the number of unnecessary clicks, fields and decisions lower?
3. Are errors and interruptions easier to recover from?
4. Are financial state and data provenance *more truthful*, not less?
5. Is it more accessible and usable on a small phone?
6. Is it faster in a measurable way or at least no slower?
7. Does it remain consistent with existing KREDIX workflows, permissions and contracts?
8. Can the improvement be demonstrated in actual running code and tested?

**Design bar:** understated, polished, modern, cohesive, extraordinarily readable and efficient. A real institution should be comfortable putting KREDIX in front of customers and credit officers. **Do not imitate a template. Make this feel unmistakably like KREDIX.**

---

# 12. EXECUTION INSTRUCTION — START NOW

First inspect the codebase and the supplied documentation. Write the UX audit. Then implement the highest-value changes directly in the existing project in small safe phases, validate each phase and continue until the primary borrower/staff journeys have been improved. Do not return only an explanation or a redesign checklist. Do not stop at the homepage. Preserve existing functionality. Document any limits honestly. The goal is an exceptionally simple, beautiful and trustworthy **working KREDIX frontend**, with a minimal premium design and professional real-world UX.
