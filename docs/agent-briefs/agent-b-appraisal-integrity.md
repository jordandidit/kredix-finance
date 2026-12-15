# Agent B: appraisal data integrity

Read [README.md](README.md) first. Its rules apply, especially **no write actions against the API**.

## Goal

The facts an officer, MD or committee relies on are consistent across tabs, readable, and hard to verify carelessly.

## Files you own

- `src/lib/format.js`, `src/utils/displayLabels.js` (**shared formatters; only you edit them**)
- `src/components/staff/review/DocumentsSection.jsx`
- `src/components/staff/review/AppraisalChecklistPanel.jsx`, `src/utils/appraisalChecklist.js`
- `src/components/staff/review/FinancialAssessmentSection.jsx`, `UnderwritingSection.jsx`, `ApplicationReadinessPanel.jsx`, `CrbRecordCard.jsx`
- `src/components/staff/review/CreditScoringStudio.jsx`, `RatiosAppraisalPanel.jsx`, `RatiosResult.jsx`, `CreditScoreBoard.jsx`, `CreditScoreSummary.jsx`, `UnansweredQuestions.jsx`, `ratiosForm.js`
- `src/components/staff/review/OverviewSection.jsx`, `SecuritySection.jsx` (masking and formatting only)
- New: `src/utils/documentIntegrity.js`, `src/utils/affordability.js`, `src/utils/maskId.js`, plus tests

You may **not** edit `StaffApplicationDetail.jsx`; send Agent A a handoff patch if a prop needs wiring.

## Steps

### B1. Readable values (do first, since Agent C depends on it)

Production showed raw values:
- `2026-12-14T15:00:25.682825Z` (`FinancialAssessmentSection.jsx:228`)
- `ASSET_FINANCE`, `REQUESTED`, `MONTHLY`, `LEASING_ASSET_QUOTATION` and an unformatted `500000` (`UnderwritingSection.jsx`)

- Add or extend formatters for date-time, enum labels (a label map with a readable fallback) and money. Reuse `src/utils/money.js` and `humanizeIdentifier` where they already fit; don't duplicate them.
- Apply them throughout your files.
- **Tests:** formatter cases, including null and unknown enum values.
- Tell Agent C in your report when this is ready.

### B2. Duplicate-document warning (critical)

In production, all 6 required documents on one file were the same `WhatsApp_Image_…jpeg` and all were "Verified". The API sends only `originalFileName` and `contentType` (backend dependency 2 asks for a hash).

- `src/utils/documentIntegrity.js` → `findDuplicateDocuments(documents)` groups documents across **different document types** by a key:
  - `contentHash` when present, otherwise `fileSize + originalFileName`, otherwise `originalFileName`.
  - It reports which key was used so the UI can say "same file name" rather than "same file".
- In `DocumentsSection.jsx`:
  - Show a warning on each affected row and a summary at the top.
  - **Before verifying a flagged document, require confirmation** with `ConfirmDialog`, e.g. "This file is also attached as Proof of income. Verify anyway?". It's a warning, not a block.
- Export the helper for Agent A's decision brief.
- **Tests:** no duplicates; same name in different types; same name within one type (not flagged); hash key preferred.

### B3. Fix the stale documents banner

`DocumentsSection.jsx:270` says "Documents approved successfully. Next step: run credit scoring" even after scoring and the recommendation are done. It also tells the committee to "continue with review and recommendation". Show the "next step" part only while scoring hasn't run and the user can score. Otherwise just say "All required documents verified."

### B4. Make the appraisal checklist manageable

Production: 55 questions, 0 answered, while the recommendation was already submitted. Items showing "System record: done" still need a manual Yes/No, and the salaried and self-employed sections both appear.

In `src/utils/appraisalChecklist.js` (pure, tested):
- `suggestedAnswer(item)`: `SATISFIED` suggests YES, `NOT_SATISFIED` suggests NO, anything else gives no suggestion.
- `applicableSections(items, { employmentStatus })`: hides the self-employed section for salaried applicants and the reverse. Sections 8–9 ("Done after appraisal") collapse into one line.
- `completion(items, drafts)` returns `{ answered, total }`.

In the panel:
- Show suggestions as pre-selected draft values with a visible "Suggested from system record" tag. **They must not save until the officer presses Save.** Keep the existing "disagrees with system" remark rule.
- Show completion at the top.

### B5. One consistent affordability picture

Production, one file:
- Financial tab: disposable income **RWF 0** (income 200k, expenses 200k).
- Scoring: "instalment is 70.5% of net income", which implies about 80k. The difference is a **spouse income of 100k** entered only in the scoring form; the application says other income is "Not provided".
- Readiness: "No outstanding package gaps".
- Underwriting: "READY: Yes. No underwriting blockers."

Do this:
- `src/utils/affordability.js` → `compareDeclaredVsScoring(application, ratiosInputs)` returns the differences (income lines present in only one source, or differing by more than 10%). Show them as a warning in the scoring studio, e.g. "Spouse income 100,000 is not in the application".
- `ApplicationReadinessPanel`: add an Affordability row (disposable income vs expected instalment) so "no gaps" can't appear next to a negative affordability flag.
- `UnderwritingSection`: rename "Ready" to "Product rules met", and add a line saying affordability is assessed separately and showing its result.
- **Tests:** for `compareDeclaredVsScoring`.

### B6. No default CRB entries

`CrbRecordCard.jsx` opens with "Clear" pre-selected and the reference optional. Start with no status selected, require a reference when the status is Clear or Flagged, and show who recorded it and when, if the data has it.

### B7. Plain language in scoring

In `CreditScoringStudio` and the ratios components:
- Lead with one plain sentence: the outcome and its main reason.
- Remove internal names: "RATIOS", "pilot", "(R4)", single-letter codes such as "(E)" and "(C)", "computed by the server".
- Keep the summary card and the detail in agreement. "Installment (pilot) —" appeared next to "RWF 56,413".
- Show "Total score —" with its reason ("Capacity can't be scored until household members are added").
- Mark guarantor details "optional" when the application says guarantors are optional.

### B8. Mask the national ID

Add `src/utils/maskId.js` with a test, showing only the last 4 digits. Apply it in `OverviewSection.jsx` and `CreditScoringStudio.jsx`, with a "Show" toggle. No logging.

## Out of scope

Backend changes, scoring rules or weights, and changing payloads.

## Done when

- Duplicates are flagged and need confirmation before verifying.
- No raw ISO dates or enum names remain in your screens.
- Checklist suggestions show and only save when the officer saves.
- Declared and scoring differences are flagged.
- Readiness includes affordability.
- `npm test` and `npm run build` pass.
- Read-only browser check done as the officer and committee.
