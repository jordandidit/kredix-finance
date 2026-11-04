# UX remaining dependencies (backend / product)

Frontend can only paper over these. Do not invent endpoints.

| Need | Why UX cares | Current graceful behaviour |
|---|---|---|
| Global staff search API | Officers expect ID/phone/name across the book | Header + list filters loaded page only; copy says so |
| HttpOnly cookie / refresh-body auth | Safer sessions | sessionStorage tokens (hardened earlier) |
| Idempotency keys on money mutations | Safer retries after timeout | Uncertain-mutation messaging; no blind retry |
| Push / email when info requested or offer ready | Borrowers otherwise must check portal | Next-action banners when they open the app |
| Official bank channel details on schedule | Clearer “how to pay” | Generic “channel Kredix shared” copy |
| Queue aging / SLA fields | Officer prioritisation | Status + document completeness only |

No change to interest math, approval rules, or disbursement ownership until the server exposes it.
