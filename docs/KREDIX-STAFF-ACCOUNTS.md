# Kredix staff accounts: frontend guide

How the admin portal creates and manages staff accounts (one per role), and how a new staff member gets in.

## Summary

- Only a `TRUST_ADMIN` can create, revoke or list staff accounts.
- The admin enters an email and a role. The backend creates the account and emails an invite link. The admin never sets or sees a password.
- The staff member accepts the invite, then sets a password with **Forgot password**. There is no MFA step.
- One person can hold several roles. Provision the same email again with another role.
- `POST /api/auth/users/portal/update-user-role/{userId}` **no longer accepts staff roles** (see [Breaking change](#breaking-change)).

## Roles

| `targetRole` | Who |
|---|---|
| `TRUST_ADMIN` | Admin: users, roles, staff accounts, disputes, freezes, audit |
| `PLATFORM_ADMIN` | Platform/marketplace admin |
| `SUPPORT_AGENT` | Tier 1 support |
| `LOAN_OFFICER` | Reviews applications, verifies documents, appraises security, recommends |
| `MANAGING_DIRECTOR` | Refers to committee, confirms guarantees, disburses |
| `CREDIT_COMMITTEE` | Records committee evidence, approves or rejects |
| `ACCOUNTANT` | Records bank repayments, views loan financials |

`USER` (borrower) is not a staff role. Borrowers register themselves. `CREDIT_OFFICER` is legacy and cannot be provisioned.

Gate the UI on `authorities` (permission names) from sign-in, not on role names. See `KREDIX-BACKEND-REFERENCE.md` §3 for each role's permissions.

## Response envelope and errors

Every response is wrapped:

```json
{ "success": true, "message": null, "data": { } }
```

Errors return `success: false` and a readable `message`. Show `message` to the admin.

```json
{ "success": false, "message": "TRUST_ADMIN role is required", "data": null }
```

| Status | When |
|---|---|
| `400` | Not a `TRUST_ADMIN`, validation failure, or a business rule (messages below) |
| `401` | Missing or expired JWT |
| `404` | User or request id not found |

## Admin endpoints

All need `Authorization: Bearer <jwt>` from a `TRUST_ADMIN`. Base path: `/api/auth/users/portal/privileged`.

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/provision` | Create a staff account, or add a role to an existing staff member |
| `GET` | `/dashboard` | List staff, pending approvals, recent activity |
| `POST` | `/invites/resend/{userId}` | Resend the invite to someone who hasn't accepted yet |
| `POST` | `/revoke/{userId}/{role}` | Remove one role from a staff member |

### Create a staff account

`POST /api/auth/users/portal/privileged/provision`

```json
{
  "email": "jane@kredixfinance.rw",
  "targetRole": "LOAN_OFFICER",
  "reasonCode": "NEW_HIRE",
  "reasonDetail": "Joined credit team",
  "ticketReference": "HR-1042",
  "validUntil": null
}
```

| Field | Required | Notes |
|---|---|---|
| `email` | yes | Valid email. Stored lowercase. The invite is sent here |
| `targetRole` | yes | A role from the table above |
| `reasonCode` | yes | Short code, for example `NEW_HIRE`, `ROLE_CHANGE`, `COVER` (max 80 chars) |
| `reasonDetail` | no | Free text, max 500 chars |
| `ticketReference` | no | Max 120 chars |
| `validUntil` | no | ISO-8601 UTC, must be in the future. The role is removed automatically at this time. Omit for permanent |

On `200` the account exists and the invite has been emailed. Show "Invite sent to {email}".

Only read these fields from `data`: `id`, `status` (`APPLIED` on success), `targetRole`, `targetEmail`. Ignore anything else in it; those fields are not part of the contract.

**Adding a second role:** send the same request with the person's email and the new role. They keep their existing roles. No new invite is sent if they've already activated. Their current sessions are signed out so the new role takes effect at next sign-in.

Common `400` messages:

| `message` | Meaning / what to show |
|---|---|
| `TRUST_ADMIN role is required` | Hide this screen for non-admins |
| `Self-assignment is not allowed` | Admins can't provision their own email |
| `Existing active non-privileged accounts cannot be elevated via invite provisioning` | That email belongs to a borrower account. Use a different (work) email |
| `Maximum concurrent TRUST_ADMIN holders reached` | Limit (default 5) reached |
| `validUntil must be in the future` | Fix the date |
| `Privileged operation rate limit exceeded` | Too many provisioning actions this hour (default 10). Try later |

### Staff list

`GET /api/auth/users/portal/privileged/dashboard`

```json
{
  "success": true,
  "data": {
    "currentPrivilegedUsers": [
      {
        "userId": "2b48…",
        "email": "jane@kredixfinance.rw",
        "role": "LOAN_OFFICER",
        "activationStatus": "PENDING_ACTIVATION",
        "grantedBy": "admin@kredixfinance.rw",
        "grantedAt": "2026-10-26T09:12:00Z",
        "validUntil": null
      }
    ],
    "pendingApprovals": [],
    "recentActivity": [
      { "eventType": "PRIVILEGED_ROLE_GRANTED", "actor": "user:…", "target": "user:…", "createdAt": "…" }
    ]
  }
}
```

- There is **one row per role**, so a person with two roles appears twice. Group by `userId` if you want one row per person.
- `activationStatus`: `PENDING_ACTIVATION` means the invite hasn't been accepted, so show **Resend invite**. `ACTIVE` means they're in.
- `grantedBy` is `SYSTEM` for the first admin created at startup.
- `pendingApprovals` is normally empty: provisioning applies immediately.

### Resend invite

`POST /api/auth/users/portal/privileged/invites/resend/{userId}` (no body)

Only for `PENDING_ACTIVATION` users. It issues a new link, and the old one stops working. Limit: 3 resends per invite.

| `message` | Meaning |
|---|---|
| `Invite can only be resent for pending activation users` | Already activated |
| `Invite resend limit reached` | Provision them again instead |
| `No pending invite found` | The invite expired. Provision them again |

### Remove a role

`POST /api/auth/users/portal/privileged/revoke/{userId}/{role}`

```json
{ "reason": "Left the credit team" }
```

`reason` is required. Removes only that role. The user's other roles stay, and they are signed out everywhere. Ask the admin to confirm first.

`400 No active privileged grant found`: the user doesn't hold that role (or it was granted outside this flow).

## New staff member: activation and first sign-in

These screens are public (no JWT).

1. **Invite email** (subject "Accept your Kredix staff invitation") contains a link: `{activationBaseUrl}/api/auth/open/activate-privileged?token=…`. It's valid for **24 hours**.
2. The Kredix frontend opens `/staff/activate?token=…`. On submit it calls:

   `POST /api/auth/open/activate-privileged-invite`
   ```json
   {
     "token": "<token from the invite link>",
     "password": "stringstring",
     "confirmPassword": "stringstring"
   }
   ```
   The invite link token is an **activation** token. It is **not** a forgot-password reset token — do not send it to `POST /api/auth/users/reset-password-by-token` (that returns `Invalid or expired reset link`).
   No second email or OTP is required unless the account is MFA-gated (`mfaCode`).
3. **Sign in** with email and password on the normal staff sign-in (`POST /api/auth/open/signin`, `emailOrPhoneNumber` + `password`). No MFA code is needed.

Before the password is set, sign-in fails with "Your privileged account invitation is pending activation. Complete invite activation first." Show that message and point them to the invite email.

If the invite expires unused, the account loses its role. The admin provisions them again.

## Breaking change

`POST /api/auth/users/portal/update-user-role/{userId}` now returns `400` (`Invalid request!`) if the list includes any staff role: `TRUST_ADMIN`, `PLATFORM_ADMIN`, `SUPPORT_AGENT`, `LOAN_OFFICER`, `MANAGING_DIRECTOR`, `CREDIT_COMMITTEE` or `ACCOUNTANT`. Before, the four lending roles were allowed.

If any screen assigns lending roles through `update-user-role`, switch it to `provision` (to add) and `revoke` (to remove).

Also avoid using `update-user-role` on staff members at all: it **replaces** all roles, so it can silently strip a staff role without recording a revocation.

## The first admin

The frontend doesn't do this. An operator sets `SECURITY_PRIVILEGED_BOOTSTRAP_TRUST_ADMIN_EMAIL` on authentication-service. On startup, if no `TRUST_ADMIN` exists, that email gets a normal invite and follows the activation steps above. After that, the admin creates everyone else from the portal.

## Suggested screens

- **Staff list**: the dashboard rows grouped by person, with role chips, a status badge (Pending / Active), an expiry date if set, and actions: Resend invite (pending only), Add role, Remove role.
- **Add staff** form: email, role (select), reason code (select), optional detail, ticket and expiry.
- **Remove role** dialog: required reason, plus a warning that the person will be signed out.
