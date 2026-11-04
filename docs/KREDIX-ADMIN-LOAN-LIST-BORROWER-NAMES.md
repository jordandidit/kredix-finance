# Admin loan list: borrower names now populated

**Date:** 2026-10-26
**Affects:** Staff portal → admin loan list
**Frontend action needed:** None required. A small optional clean-up is listed below.

## What was wrong

`GET /api/lending/admin/loans` was returning every loan with `firstName` and `lastName` set to `null`.

The response was still `200 OK`, so nothing looked broken on the frontend. Columns for borrower names were simply empty, or showed whatever fallback the UI uses (user ID, "—", etc.).

The cause was entirely on the backend. lending-service was asking authentication-service for borrower names without valid service credentials, so the request was rejected and lending quietly returned the list without names.

## What changed

The backend now fetches borrower names through an internal service-to-service call. The fix:

- does not change the public API
- adds no new endpoint for the frontend
- adds no new request parameters
- leaves the response shape the same

## Endpoint (unchanged)

```
GET /api/lending/admin/loans
Authorization: Bearer <staff token>
Permission: VIEW_ALL_LOANS
```

Query params are unchanged: `page`, `limit`, `sortBy`, `order`, `status`, `userId`, `assessmentOutcome`, `productType`, `dueBefore`, `dueAfter`, `overdueOnly`, `defaultedOnly`, `outstandingOnly`, `referredToCommittee`, `informationResponseReceived`.

## Fields that now come back filled in

Per item in the page `content`:

| Field       | Type          | Before   | After                   |
|-------------|---------------|----------|-------------------------|
| `firstName` | string / null | always `null` | borrower's first name |
| `lastName`  | string / null | always `null` | borrower's last name  |

`walletId` and `walletNumber` were not affected by this bug.

## Things to keep in mind

- **Keep handling `null`.** Names can still be `null` in these cases:
  - authentication-service is unavailable
  - the user record no longer exists
  - the backend's internal key is misconfigured in an environment

  The loan list is still returned in these cases. Please keep a fallback display such as "Unknown borrower" or the short user ID.
- **No new frontend permissions.** Staff don't need `VIEW_USERS` to see names in this list.
- **Don't call internal endpoints.** Anything under `/api/auth/internal/...` is blocked at the gateway and returns `404` from the browser. That's intentional.

## Optional clean-up

You may have added a workaround: a second call per row to fetch user details, or a "name unavailable" placeholder that appears every time. If so, you can remove it now. Names come back in the loan list response itself.

## How to verify

1. Log in to the staff portal as a user with `VIEW_ALL_LOANS`.
2. Open the admin loan list.
3. Borrower names should appear for existing loans.
4. In DevTools → Network, the `GET /api/lending/admin/loans` response items should have non-null `firstName` and `lastName`.

If names are still empty after the backend is deployed, tell the backend team. The likely cause is that `KREDIX_INTERNAL_API_KEY` isn't set to the same value in lending-service and authentication-service in that environment.
