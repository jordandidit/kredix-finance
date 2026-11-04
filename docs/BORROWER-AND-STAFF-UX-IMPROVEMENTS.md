# Borrower and staff UX improvements

Implemented in the 2026-10-29 production-readiness pass, plus planned follow-up.

## Borrower

| Change | Why |
|---|---|
| Server draft is the resume source; browser only keeps step/lang/id | Stop storing national ID, income and phone in `localStorage` |
| Saving… / Saved / Could not save | Honest sync, no fake local “saved on this device” |
| Conflict: keep edits vs use server copy | Two tabs must not silently overwrite |
| Uncertain submit copy: check My loans before retry | Prevents a second application after a timeout |
| Leave-page copy matches server-draft reality | Users are not promised a local full-form backup |
| Offer page does not call `GET /offer` after accept | Avoids re-presenting KFS; “awaiting external payout” |
| Terms hash hidden from the agreement summary | Used only in the accept request |
| Calculator labelled non-binding; monthly vs annual | Marketing estimate ≠ contractual offer |
| Contact domain `kredixfinance.rw` | Align public identity (mailbox still needs ops confirmation) |
| Unknown routes show a simple 404 | No blank router crash |

**Success metrics (manual):** resume after refresh uses server data; two-tab save shows conflict; timeout after submit does not create a second loan; offer accept still requires explicit click.

### Planned

- Next-action timeline on My loans (“what do I do now?”)
- Information-request checklist polish
- EN/RW for portal chrome (legal strings need professional review)
- Mobile 320px pass on apply + offer

## Staff

| Change | Why |
|---|---|
| Search labelled “this page” | API has no global `q`; do not imply portfolio search |
| Credit scoring pagination | Was stuck on page 0 / 50 |
| Export current page + `.xls` wording | Avoid “we exported the book” / fake xlsx |
| No unauthenticated document URL fallback | Stop opening untrusted file URLs |
| Uncertain payout/repay → verification required, reload | Disconnect-after-success must not invite a duplicate post |
| Repayment form kept on failure | Officer can correct and retry after checking the history |
| Disbursement CTA: confirm payout **already made** | Kredix does not send money |

### Planned

- Queue counts from server, not the current page
- Concurrency banner when another officer updates the file
- Two-step confirm modal for disbursement
- Masked exports (drop phone/ID columns unless permitted)
