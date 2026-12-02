# RATIOS missing answers, household help text, and suggestions follow-up — frontend guide

Backend changes of 2026-12-01 (commits `30d92d1`, `bfde61f`, `ec5a335`). All **additive**: nothing that works today breaks. This guide follows on from `KREDIX-FRONTEND-DECLINE-REASONS-AND-ALTERNATIVE-OFFERS.md`.

## Why this exists

A test loan was denied because its monthly payment was too high (99% of the money left over). Its RATIOS appraisal had **no household members**, but nothing on screen said so: the deny hid the gap. Because of that, the alternative-offers panel could find no smaller amount, and said "no amount fits" when the real problem was missing data. Once the household was entered, the panel offered 3,862,000 RWF over 12 months (RECOMMEND).

The backend now reports such gaps. The frontend needs three small changes to show them.

## Checklist

- [ ] **RATIOS result cards:** show `missingInputs` on every C card whenever the list is not empty, including cards with status `DENY` (section 1).
- [ ] **RATIOS form:** add the household help text under the household members field (section 2).
- [ ] **Alternative-offers panel:** for `outcome: INPUTS_INCOMPLETE`, show `blockers` and `notes`, with a link to the RATIOS form (section 3). And if not done yet, put the panel on the loan decision screen (section 4).

---

## 1. Missing answers on a denied C

Applies to `GET .../ratios`, `PUT .../ratios/inputs`, `POST .../ratios/evaluate` and `GET .../ratios/results` (all under `/api/lending/admin/loans/{loanId}`).

**Before:** a C card listed `missingInputs` only when its `status` was `INCOMPLETE`. A `DENY` card always had `missingInputs: []`, even when answers were missing.

**Now:** a `DENY` card also lists them. Example (`result.capacity`):

```json
{
  "name": "C3 Capacity to pay",
  "status": "DENY",
  "score": null,
  "weight": 0.40,
  "minimum": 0.50,
  "meetsMinimum": null,
  "items": [ { "input": "R4 installment / net income", "value": "99.1%", "points": null, "deny": true, "code": "INSTALLMENT_TO_NET_INCOME", "weight": 0.4 } ],
  "missingInputs": ["Household members (age band and sex of each)"]
}
```

The matching `result.explanation` line becomes:

```
C3 Capacity to pay: DENY. Also missing: Household members (age band and sex of each).
```

And in `explanations.components[]` for that C:

- `summary` ends with `Still needed before it can be scored: Household members (age band and sex of each).`
- `nextStep` is no longer `null`: it says what to fill in (e.g. "Enter all monthly income and household costs, and each household member's age group and sex. ...").

**What to change:**

- On each C card, show `missingInputs` as a "Still needed" list **whenever it is not empty**, whatever the `status`. Do not gate it on `status === 'INCOMPLETE'`.
- Show the card's `nextStep` whenever it is not `null` (you may already do this).
- Results saved before this change keep their old output; a new save or evaluate shows the gaps.

Nothing else changed: scores, grades and recommendations are the same as before.

---

## 2. Household members: help text

Field: `householdComposition` in `PUT .../ratios/inputs` (one `{ ageBand, sex }` per person, **including the applicant**, at most 30; `householdMembers`, if sent, must equal the list length). Without it, Capacity (C3) cannot be scored.

Officers were unsure whom to count when the applicant lives with people they do not support. Add this help text under the field:

> Add the applicant and everyone whose living costs this income pays for. Do not add people who live here but pay their own way.

Meaning, for tooltips or a "?" popover if you want more:

| Count | Do not count |
|---|---|
| The applicant | A lodger or tenant |
| A spouse whose income is entered | A working adult (e.g. a sibling) who covers their own costs |
| Children and other dependants | |
| Dependants who live elsewhere but are paid for from this income | |

This rule is proposed under CLAR-043 and awaiting stakeholder confirmation. Keep the text in one place so it is easy to change if stakeholders decide otherwise.

---

## 3. Alternative-offers panel: `INPUTS_INCOMPLETE`

Endpoint unchanged: `GET /api/lending/admin/loans/{loanId}/ratios/term-suggestions` (`APPRAISE_LOAN_SECURITY`).

**Before:** if missing answers blocked every option, the response was `NO_TERMS_FIT` ("no amount or term fits"), which wrongly suggested the borrower could not afford any loan.

**Now:** the response is `INPUTS_INCOMPLETE`, and `blockers` lists the missing answers:

```json
{
  "loanId": "0dc3fb3b-…",
  "outcome": "INPUTS_INCOMPLETE",
  "monthlyRatePercent": 5,
  "maxTenureMonths": 12,
  "requested": { "type": "REQUESTED", "amount": 7000000, "tenureMonths": 12, "installment": 789778, "recommendation": "DENY", "summary": "Requested 7,000,000 RWF over 12 months: 789,778 RWF a month, 9,477,333 RWF in total. RATIOS: DENY." },
  "options": [],
  "blockers": ["Household members (age band and sex of each)"],
  "notes": [
    "Figures use the RATIOS pilot rate of 5% per month, not the rate you will offer. An option becomes an offer only through the normal approval.",
    "The requested terms are denied, which hides these missing answers. Every smaller amount needs them before it can be scored, so no option can be suggested until they are saved."
  ]
}
```

**How to show it:**

| `outcome` | Show |
|---|---|
| `INPUTS_INCOMPLETE` | Heading "Complete the RATIOS appraisal to see alternatives", the `blockers` as a list, the `notes`, and a button that opens this loan's RATIOS form. After the officer saves, call the endpoint again. |
| `NO_TERMS_FIT` | Unchanged: "No amount or term would pass" and the `blockers` (e.g. a credit-bureau default). It now really means the terms cannot help. |

`ALREADY_RECOMMENDED` and `OPTIONS_AVAILABLE` are unchanged.

---

## 4. Reminder: where the panel goes

If the alternative-offers panel is not on screen yet:

- **Screen:** staff portal → loan → the decision area with **Approve** and **Decline**. Put the panel next to **Decline**.
- **When:** loan status `PENDING` or `AWAITING_BORROWER_INFORMATION`, user has `APPRAISE_LOAN_SECURITY`. Call the endpoint when the screen opens and again after a RATIOS save.
- **Option cards:** `summary`, monthly installment, total repayable, and the difference from the request, plus **Offer this option**, which opens the existing approve form with `approvedAmount` = option `amount`, `tenureMonths` = option `tenureMonths`, `repaymentFrequency` = `MONTHLY`.

Full details (types, errors, ordering): `KREDIX-FRONTEND-DECLINE-REASONS-AND-ALTERNATIVE-OFFERS.md`, section 1.

---

## 5. How to test

Use a pending loan whose requested amount RATIOS denies for the monthly payment (e.g. 7,000,000 RWF over 12 months on an income of about 1.2M).

1. Save the RATIOS appraisal **without** household members. The C3 card shows status `DENY` **and** "Still needed: Household members (age band and sex of each)".
2. Open the decision screen. The panel shows "Complete the RATIOS appraisal to see alternatives" with the household listed.
3. Add the household members (the applicant plus dependants) and save. The C3 card no longer lists anything missing.
4. Back on the decision screen, the panel shows option cards, e.g. **Smaller amount: 3,862,000 RWF over the same 12 months**, 435,732 RWF a month, RECOMMEND, grade B.
5. **Offer this option** opens the approve form pre-filled with 3,862,000 and 12 months.
