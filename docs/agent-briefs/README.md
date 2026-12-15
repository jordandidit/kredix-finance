# Staff portal usability fixes: agent briefs

These briefs turn the December 2026 staff-portal usability audit (loan officer, credit committee and managing director roles) into three parallel frontend workstreams.

| Brief | Agent | Theme | Start |
|---|---|---|---|
| [agent-a-decision-workflow.md](agent-a-decision-workflow.md) | A | Decision workflow, governance, role-aware guidance | Immediately: steps A1–A2 first |
| [agent-b-appraisal-integrity.md](agent-b-appraisal-integrity.md) | B | Documents, checklist, affordability, scoring, formatting | Immediately: step B1 (formatters) first |
| [agent-c-navigation-queues.md](agent-c-navigation-queues.md) | C | Dashboard, queues, lists, search, pre-apps, repayments | Immediately: reads B's formatters once merged |
| [codex-borrower-portal.md](codex-borrower-portal.md) | Codex | Borrower portal: identity, offer acceptance, repayment, messages, apply form | Separate audit (borrower role); P0 items first |
| [codex-application-data-gaps.md](codex-application-data-gaps.md) | Codex | Apply form: data lost on save, API fields not sent, scoring inputs not collected | Section A bugs first; overlaps P1-9 of the borrower brief |

## Scope

- **Frontend only.** This repo is the React + Vite app. The API (`api.kredixfinance.com`) is a separate service and **must not be changed or worked around**.
- Where a finding needs a backend change, build the frontend side so it works today and switches on when the API adds the field. List the dependency in your final report. See [Backend dependencies](#backend-dependencies).
- Don't reimplement server rules. The server decides readiness and returns `409` with `blockers[]`, so show those blockers, don't recreate them (`docs/KREDIX-USER-JOURNEYS.md:35`).

## Rules for every agent

1. **No write actions against the API.** By default local dev talks to **production** (`src/api/config.js`, `.env.example`). In the browser, never click Save, Submit, Send, Refer, Recommend, Approve, Decline, Verify, Reject, Upload, Close, Disburse or Record repayment. Verify write paths with unit tests and by reading the request payload in code.
2. **Stick to your own files.** Each brief lists the files you own. To change a file you don't own, write the exact change (file, location, code) in your final report under "Handoff requests" and leave the file alone.
   - `src/pages/staff/StaffApplicationDetail.jsx` is owned by **Agent A** only.
   - The shared formatters (`src/lib/format.js`, `src/utils/displayLabels.js`) are owned by **Agent B** only.
3. **Logic goes in plain `.js` modules** so the Node test runner can test it (`npm test` runs `node --test tests`, and JSX can't be imported there). Components stay thin.
4. **Follow existing patterns:**
   - permission checks through `src/auth/roles.js` helpers (permissions, not role names)
   - UI primitives from `src/components/portal/ui.jsx`
   - confirmations through `src/components/portal/ConfirmDialog.jsx`
   - money and dates through `src/utils/money.js`
5. **Don't add dependencies.**
6. **Branching:** work on `feat/ux-audit-<a|b|c>` branched from `feat/site-refresh`. Commit only when the user asks.
7. **Privacy:** never put real borrower names, phone numbers, IDs or emails into tests, fixtures, commit messages or reports. Use synthetic data.
8. **Keep the baseline passing.** 113 tests pass today; all of them must still pass, plus your new ones.

## Finishing checklist (each agent)

- [ ] `npm test` passes; new tests cover every pure function you added or changed
- [ ] `npm run build` succeeds
- [ ] Diff reviewed: no unrelated refactors, no files outside your ownership
- [ ] Browser check, **read-only**, of the screens you changed, for each relevant role (the user signs in; you never type credentials)
- [ ] Final report: what changed, files, tests added, what was verified and how, what wasn't verified, handoff requests, backend dependencies hit

## Sequencing and handoffs

```
A1, A2 ─────────────► A3 … A7 (A also merges handoff patches from B and C into StaffApplicationDetail.jsx)
B1 (formatters) ─────► B2 … B8
                └────► C uses formatters after B1 lands
B2 exports findDuplicateDocuments ───► A4 shows it in the decision brief
C6 sends the legacy-panel removal patch ───► A applies it
```

## Decisions made for the open questions

The user confirmed **frontend only**. For the questions not yet answered, use these defaults until told otherwise:

| Question | Default |
|---|---|
| Should the MD and committee see the score? | Build the slot. Show "Score not available to your role yet" when the score can't be read. **Never** call `GET …/ratios` without `APPRAISE_LOAN_SECURITY`. |
| Must the checklist be complete before recommending? | **Warn, don't block.** The server is the policy authority. |
| Can the MD decline or return a file? | Not built: it needs a backend action. Fix the copy so nothing promises it. |
| Is a staging environment available? | Assume none. Test no write paths in the browser. |

## Backend dependencies

Collect these for the backend team; don't build workarounds that bypass the API.

| # | Needed | Used by |
|---|---|---|
| 1 | Ratios result readable with `VIEW_ALL_LOANS`, or a score summary on the loan response | A4 |
| 2 | Content hash and file size on `LoanDocumentResponse` | B2 |
| 3 | Reject governance evidence with no current referral; validate `authorityLevel` against the loan's required authority | A1, A2 |
| 4 | MD "return to officer" action (and possibly an MD decision within limits) | A3 copy |
| 5 | `totalOutstanding` excludes loans that haven't been disbursed (OFFERED) | C3 |
| 6 | Key Fact Statement tenure and fees, plus approver and approval time, populated before an offer is issued | A7 |
| 7 | Queue filters on the loan list (e.g. `hasCurrentReferral`) | C1 |
| 8 | A committee-minutes document type for `evidenceDocumentId` | A2 |
| 9 | Policy enforcement: checklist complete before recommendation; conflict-of-interest block | B3 |
