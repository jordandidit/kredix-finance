# Agent A: decision workflow and governance

Read [README.md](README.md) first. Its rules apply, especially **no write actions against the API**.

## Goal

Each role sees only its current task, in the order the server enforces: officer recommendation, then MD referral, then committee evidence, then approve or reject (`docs/KREDIX-USER-JOURNEYS.md:314`). Decision forms have no risky defaults, and the MD and committee decide with a summary of the facts in front of them.

## Files you own

- `src/utils/decisionWorkspaceCore.js`, `src/utils/decisionWorkspace.js`
- `src/utils/staffNextStep.js`
- `src/components/staff/review/decision/*`
- `src/components/staff/review/ApiContractPanels.jsx` (the governance panel; don't change the other panels' behaviour)
- `src/components/staff/review/DecisionTimeline.jsx`, `DecisionStageSummary.jsx`
- `src/components/staff/review/MdDecisionBrief.jsx`, `CommitteeReferralCard.jsx` (both exist but are unused today)
- `src/components/staff/review/OfferEvidenceSection.jsx`, `ApplicationHero.jsx`, `OfficerAttentionBanner.jsx`
- `src/pages/staff/StaffApplicationDetail.jsx` (**only you edit this**; apply B's and C's handoff patches)
- New: `src/utils/governanceForm.js`, `src/utils/decisionBrief.js`, plus tests under `tests/`

## Steps

### A1. Enforce the referral before committee actions (critical, do first)

**Bug:** in `resolveDecisionWorkspace`, the COMMITTEE branch's condition `(referralDone || !caps.refer)` lets any user without refer permission (the committee) into the COMMITTEE stage with no referral. I saw this in production: the committee saw "Action required: record governance evidence" while the MD still saw "Action required: refer to credit committee" on the same file.

- Require `referralDone` for the COMMITTEE stage.
- When the recommendation is done, there's no referral and the user can't refer, return a read-only stage titled "Awaiting MD referral" with a short explanation and no actions.
- Keep the existing behaviour for users who hold several permissions (see the test "keeps multi-permission users able to access authorized actions").
- **Tests** (`tests/decisionWorkspace.test.js`):
  - committee permissions with no referral give no GOVERNANCE, APPROVE or REJECT action
  - the same user with a referral gets GOVERNANCE
  - the MD with no referral gets REFER
  - a stale recommendation still asks for re-recommendation

### A2. Make the governance form safe (critical)

Today `ApiContractPanels.jsx:388-389` sets `useState('MANAGING_DIRECTOR')` and `useState('APPROVED')`.

Move the form rules into `src/utils/governanceForm.js` (pure functions):
- `initialGovernanceForm({ approvalAuthority, referral })`: authority level is pre-set **only** to the loan's required authority from `GET …/approval-authority` when that's known, otherwise empty. Decision is always empty.
- `allowedDecisions({ referral, creditReview })`: if the referred recommendation is a decline, only `DECLINED` is allowed (the server rejects anything else, `KREDIX-USER-JOURNEYS.md:316`).
- `validateGovernanceForm(form, ctx)`: requires authority, decision, decision reference and **decision date**. If the chosen authority differs from the required authority, return a blocking message naming the required level. If the decision goes against the officer's recommendation, require notes of at least 20 characters.
- `governanceSummary(form)`: one sentence for the confirm dialog, e.g. "Credit committee: DECLINED on 2026-12-15, ref CC-14".

In the panel:
- Use those functions.
- Show the required authority next to the field.
- Open `ConfirmDialog` with the summary before calling `onCreate`.
- Label the evidence document field "Committee minutes or resolution (if uploaded)" and list backend dependency 8 in your report.
- **Don't** change the request payload shape.

**Tests:** `tests/governanceForm.test.js`, covering the initial state for each case, the decline-only rule, validation messages and the summary text.

### A3. One role-aware next-step message

`staffNextStep.js:56` tells every role "Escalate to committee or wait for MD decision within your authority", which is wrong for all three roles. A separate resolver already produces role-correct text (`nextStepTitle` / `nextStepBody`).

- While the loan is PENDING and has a recommendation, take the hero's title and body from `resolveDecisionWorkspace(...)` so there's one source of truth. Keep `staffNextStep` for the other statuses.
- Change the officer's "awaiting management review" body so it names who acts next and makes no promise of an MD decision. There's no MD decline or return action (backend dependency 4).
- Show the recommendation itself in the header, e.g. "You recommended DECLINE on 14 Dec".
- **Tests:** give `staffNextStep` (or a new wrapper in `decisionWorkspace.js`) a role and assert different text for officer, MD and committee on the same loan.

### A4. Show the decision brief to the MD and committee

`MdDecisionBrief.jsx` is built but never rendered. Put the data assembly in `src/utils/decisionBrief.js`: `buildDecisionBrief({ loan, documents, checklist, creditReview, committeeReferral, assessment, scoring, duplicateDocuments })`. It returns:
- the recommendation, author and date, and the officer's rationale text
- checklist completion ("0 of 55 answered") from `GET …/appraisal-checklist`, which needs only `VIEW_ALL_LOANS`
- the CRB status and reference ("Reference not provided" as a warning)
- document warnings: unverified, missing, and duplicates from B's `findDuplicateDocuments` (import it once B2 lands; until then pass `[]`)
- affordability: disposable income and expected instalment from the assessment
- score: only if the scoring result was already loaded for this user. Otherwise `{ available: false }`, shown as "Score not available to your role yet". **Never** call ratios without `canAppraiseSecurity`.

Render the brief at the top of the Decision tab for the MD_REFERRAL and COMMITTEE stages. **Tests:** `tests/decisionBrief.test.js`.

### A5. Require a real recommendation rationale

In production the officer's whole rationale was "Could not process this at this time.sorry". In `OfficerRecommendationAction.jsx`:
- Require reason categories (reuse `src/constants/declineReasons.js` for declines).
- Require a justification of at least 40 characters.
- Warn, don't block, when the checklist isn't complete ("12 of 55 answered").

Put the validation in a pure function with tests. Don't change the payload shape beyond the existing fields; if the API has no reasons field, put the reasons in the existing notes text and say so in your report.

### A6. Make the timeline follow the outcome

`DecisionTimeline.jsx` shows "Offer accepted / Disbursed / Active: Upcoming" even after a decline recommendation or a final decline. Stop the timeline at the decline and show who did each step where the data has a name. Put the step logic in a pure function and test it.

### A7. Fill gaps in the offer and decision view

On an issued offer, production showed Approved by "—", Approved at "—", Tenure "—", and Key Fact Statement tenure and fees "Not provided" (`OfferEvidenceSection.jsx:61-74`).

1. First find out whether it's a field-name mismatch. Read the code paths and the docs. If you can't tell from the code, ask the user to capture the `GET …/key-facts` and `GET …/offer` responses for a test loan in the browser's network tab. Don't fetch production data yourself.
2. Fill the approver, authority and reference from the governance-decisions and referral records, which are already loaded.
3. Anything still missing goes on the backend dependency list (item 6). Show "Not recorded" in a warning tone, not a neutral "—".

### A8. Apply handoff patches

Merge C's patch removing the old information-request panel (around `StaffApplicationDetail.jsx:772`) and any props B asks you to wire in. Re-run the tests afterwards.

## Out of scope

Backend changes, an MD decline or return feature (needs backend dependency 4), and redesigning the tab structure.

## Done when

- The committee sees no governance form until the MD has referred the file.
- The governance form opens empty (or at the required authority), and nothing saves without the confirm summary.
- Officer, MD and committee each see role-correct next-step text on the same file.
- The decision brief appears for the MD and committee.
- `npm test` and `npm run build` pass.
- Read-only browser check done for all three roles (the user signs in; click nothing that saves).
