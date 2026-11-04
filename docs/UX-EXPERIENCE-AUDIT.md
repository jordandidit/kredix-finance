# UX experience audit (before premium pass)

**Date:** 2026-10-29  
**Scope:** Existing Kredix frontend after production-readiness hardening. Observations from code inspection.

## Route inventory (priority surfaces)

| Route | Audience | Primary goal | Top action | Friction | File |
|---|---|---|---|---|---|
| `/` | Guest | Understand Kredix → apply | Get started | Dense marketing sections; competing CTAs | `HomePage.jsx`, `sections/**` |
| `/apply` | Guest / borrower | Pre-app or 4-step apply | Continue / Submit | Save states improved; step “why” still thin | `Apply.jsx` |
| `/loans` | Borrower | Know what to do next | Open actionable loan | **Addressed:** next-action + priority sort | `Loans.jsx` |
| `/loans/:id` | Borrower | Understand status + next step | Offer / docs / schedule | **Addressed:** next-action + timeline | `LoanDetail.jsx` |
| `/loans/:id/agreement` | Borrower | Accept/decline offer | Accept | Solid; terms hash already hidden | `LoanAgreement.jsx` |
| `/loans/:id/repayments` | Borrower | See schedule | None (view-only) | Copy OK; can be calmer | `LoanRepayments.jsx` |
| `/staff/dashboard` | Staff | Today’s work | Open queue | KPI-heavy first impression | `StaffMonitoring.jsx` |
| `/staff/applications` | Officer | Scan queue | Open file | Search-this-page labelled; dense | `StaffLoanList.jsx` |
| `/staff/applications/:id` | Officer | Decide next credit action | Tab hunt | Tabs work; case summary thin | `StaffApplicationDetail.jsx`, `ApplicationHero.jsx` |
| `/staff/credit-scoring/:id` | Appraiser | Advisory 5 Cs | Save & analyse | Already advisory-labelled | `CreditScoringStudio.jsx` |

## Ranked findings

### P0 user confusion / risk
1. **Borrower My loans** — no single “what do I do next?”; offers and info requests compete with inactive cards (`Loans.jsx`).
2. **Outstanding / next payment on unapproved loans** — showing dashes/zeros confuses applicants (`Loans.jsx`).
3. **Staff case file** — next action buried in tabs; officers re-hunt Overview → Review → Decision (`ApplicationHero.jsx`).

### P1 high friction
4. Apply step intros lack “why this matters” (`ApplicationProgress` / i18n).
5. Loan detail lacks a short lifecycle timeline (offer ≠ payout).
6. Staff header search can imply full-portfolio search (mitigated earlier; still quiet).
7. Inconsistent radii/shadows (`rounded-full` buttons vs `rounded-[20px]` cards).

### P2 polish
8. Ad-hoc `text-[11px]` / `text-[12.5px]` instead of tokens.
9. Marketing motion density vs quiet ops console.
10. Large export/chart chunks (performance, not UX copy).

## What stays contractually unchanged

Lifecycle, permissions, RATIOS advisory-only, no client money math, no offer prefetch, no in-app borrower pay, server drafts authoritative, uncertain mutations must reconcile.

## Smallest shared system to fix the most pages

Tokens in `index.css`; extend `portal/ui.jsx` (`Notice`, `NextActionCard`, `Skeleton`, button hierarchy); borrower next-action helper; staff case header “next step”; apply step intro copy EN/RW.
