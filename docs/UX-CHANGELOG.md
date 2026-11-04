# UX changelog — premium minimalist pass

## Borrower

- **My loans** — priority-sorted list; top `NextActionCard`; balances only after offer/disbursement path; clearer indicative limit / score labels.
- **Loan detail** — next-action banner + lifecycle timeline (“Where you are”); quieter CTAs (`rounded-[14px]`); accurate offer / payout copy.
- **Apply** — EN/RW `stepWhy` intros on progress rail; form nav uses consistent 14px radius + sticky mobile bar.
- **Repayments** — calmer hierarchy, tabular figures, explicit no in-app pay messaging.

## Staff

- **Application hero** — customer-first title; case next-step via `staffNextStep`; scoring CTA aligned to 14px radius.
- **Queues** — filter tabs use rounded rectangles instead of full pills; forest active state.
- **Portal shell** — search control clarifies page-level filter until API global search exists.

## System

- Design tokens + `Notice`/`NextActionCard`/`Skeleton` in portal UI.
- Helpers: `borrowerNextAction`, `borrowerTimeline`, `staffNextStep`.

## Unchanged contracts

Lifecycle, KFS present-on-GET-offer, accept terms hash, permissions, RATIOS advisory, money ownership on server.
