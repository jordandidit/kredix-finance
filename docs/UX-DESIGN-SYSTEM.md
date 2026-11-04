# Kredix UX design system (portal)

Quiet, trustworthy operations UI on the existing forest-green brand. Marketing pages may keep richer motion; portal surfaces stay calm.

## Tokens (`src/index.css`)

| Token | Role |
|---|---|
| `--kredix-forest` `#073D2D` | Primary actions, headlines |
| `--kredix-green` `#0F6B4F` | Links, focus, selected nav |
| `--cream` `#FAFAF6` | Marketing canvas |
| Ops canvas | `#F7F9F8` |
| `--radius-md` `14px` | Buttons, filters, notices |
| `--radius-xl` `18–20px` | Cards |
| `--shadow-quiet` | Soft card elevation |
| `--motion-fast` ~160ms | Opacity / transform only |

Respect `prefers-reduced-motion`. Use `tabular-nums` / `.k-tabular` for money and dates.

## Shared components (`src/components/portal/ui.jsx`)

- **PageHeader** — eyebrow, title, description, optional actions  
- **Card** — white surface, quiet shadow  
- **Notice / NextActionCard** — tones: `info` | `warning` | `success` | `error` | `neutral`  
- **Primary / Secondary / DestructiveButton** — `rounded-[14px]`, one primary per screen  
- **StatusBadge**, **EmptyState**, **Skeleton**, **DefinitionList**, **LoadingScreen**

## Patterns

1. **Next action first** — borrower (`borrowerNextAction`) and staff case (`staffNextStep`) before dense detail.  
2. **Server truth** — never invent balances, ETAs, or payouts.  
3. **Offer ≠ money** — copy must say accept does not disburse.  
4. **No fake Pay now** — repayments are view-only; staff confirm bank receipts.  
5. **RATIOS stays staff-only** — never surface on borrower routes.
