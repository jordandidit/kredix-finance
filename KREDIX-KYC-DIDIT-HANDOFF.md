# KYC moved from Smile ID to Didit: frontend changes

**Breaking change.** The old identity-verification screens stop working once this backend is deployed.

## In short

- **Before:** the app captured a selfie, liveness frames and ID photos, and uploaded them to `POST /api/auth/kyc/start` as multipart.
- **Now:** the app calls `POST /api/auth/kyc/start` with **no body** and gets back a Didit link. It opens that link with Didit's web SDK, and Didit runs the camera and document flow. The app never handles images.
- The result arrives at the backend from Didit, not from the browser. The app polls `GET /api/auth/kyc/status` to learn the outcome.

## What to remove

- The in-app camera, selfie, liveness and document capture screens built for Smile ID.
- The multipart upload to `/kyc/start`.
- Any Smile ID SDK or script.

## What to add

```bash
npm install @didit-protocol/sdk-web
```

The SDK uses `window` and `document`, so import it on the client only. In Next.js, use a dynamic `import()` inside an event handler or effect.

## Endpoints

All of them need the borrower's JWT, as before.

| Method | Path | Change |
|---|---|---|
| POST | `/api/auth/kyc/start` | **Changed.** No body. Returns `verificationUrl` |
| GET | `/api/auth/kyc/status` | Same shape. `provider` is now `DIDIT`, and there are new `resultCode` values |
| GET | `/api/auth/kyc/details` | Unchanged |

### `POST /api/auth/kyc/start`

Request: no body.

```json
{
  "success": true,
  "data": {
    "verificationId": "uuid",
    "status": "PENDING",
    "provider": "DIDIT",
    "partnerJobId": "kx_j_…",
    "providerJobId": "didit-session-id",
    "verificationUrl": "https://verify.didit.me/session/…",
    "expiresAt": "2026-12-04T10:00:00Z",
    "message": "Verification session created; complete it in the Didit flow"
  }
}
```

- You can safely call it again. If the borrower has an unfinished session, it returns the **same** link. Use this for a "Continue verification" button.
- Treat `verificationUrl` like a password: don't log it, store it, or send it to analytics.
- If Didit is switched off or unavailable, the endpoint returns 400. Show "Verification is temporarily unavailable."

### `GET /api/auth/kyc/status`

```json
{
  "success": true,
  "data": {
    "kycVerified": false,
    "status": "PENDING",
    "provider": "DIDIT",
    "resultCode": null,
    "resultText": null,
    "startedAt": "…",
    "completedAt": null
  }
}
```

## What to show

| `status` | UI |
|---|---|
| `NOT_STARTED` | "Verify my ID" button |
| `PENDING` | "Verification in progress", plus a "Continue verification" button (calls `/start` again) |
| `UNDER_REVIEW` | "We're reviewing your documents. This can take a little while." No button |
| `VERIFIED` | Verified badge |
| `FAILED` | Message based on `resultCode`, plus a "Try again" button |

When `status` is `FAILED`:

| `resultCode` | Message |
|---|---|
| `DECLINED` | "We couldn't verify your identity. Please try again with a clear photo of a valid ID." |
| `ABANDONED` | "Your verification wasn't finished. Start again when you're ready." |
| `EXPIRED` | "Your verification link expired. Start again." |
| `KYC_EXPIRED` | "Your ID document has expired. Verify again with a valid document." |
| `PROVIDER_ERROR` or anything else | "Verification is temporarily unavailable. Please try again." |

You may also see `APPROVED` (with `VERIFIED`) and `IN_REVIEW` (with `UNDER_REVIEW`). They need no special message.

## Important rules

1. **Never treat the SDK result as approval.** In the SDK, `completed` only means the borrower finished the steps. Only `GET /kyc/status` returning `VERIFIED` means verified.
2. **Poll after completion.** Didit's result can reach the backend a few seconds after the borrower finishes. Poll `/kyc/status` every 3 seconds for up to about 2 minutes. If it's still `PENDING`, show "Still checking, we'll update this shortly."
3. **Refresh the access token once `kycVerified` is `true`.** The loan screens read `kycVerified` from the JWT, so without a refresh the borrower stays blocked until their next login.
4. **Handle camera denial.** The SDK reports `error.type === 'cameraAccessDenied'`. Tell the borrower to allow camera access in their browser settings.
5. Camera access only works over https (or localhost).

## Reference component (React / Next.js)

Replace `apiFetch` and `refreshAccessToken` with the app's own helpers. `apiFetch` must attach the JWT and return `ApiResponse.data`.

```tsx
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

type KycStatus = 'NOT_STARTED' | 'PENDING' | 'UNDER_REVIEW' | 'VERIFIED' | 'FAILED';

interface KycStatusResponse {
  kycVerified: boolean;
  status: KycStatus;
  resultCode?: string | null;
}

interface KycStartResponse {
  verificationUrl: string;
  status: KycStatus;
}

declare function apiFetch<T>(path: string, init?: RequestInit): Promise<T>;
declare function refreshAccessToken(): Promise<void>;

const POLL_MS = 3000;
const POLL_TIMEOUT_MS = 2 * 60 * 1000;

export function VerifyIdentity() {
  const [status, setStatus] = useState<KycStatusResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadStatus = useCallback(async () => {
    const s = await apiFetch<KycStatusResponse>('/api/auth/kyc/status');
    setStatus(s);
    return s;
  }, []);

  useEffect(() => {
    loadStatus().catch(() => setError('Could not load verification status.'));
    return () => {
      if (pollTimer.current) clearTimeout(pollTimer.current);
    };
  }, [loadStatus]);

  const pollUntilSettled = useCallback(async () => {
    const startedAt = Date.now();
    const tick = async () => {
      const s = await loadStatus().catch(() => null);
      if (s && s.status !== 'PENDING') {
        if (s.kycVerified) await refreshAccessToken();
        setBusy(false);
        return;
      }
      if (Date.now() - startedAt > POLL_TIMEOUT_MS) {
        setBusy(false);
        return;
      }
      pollTimer.current = setTimeout(tick, POLL_MS);
    };
    await tick();
  }, [loadStatus]);

  const start = useCallback(async () => {
    setError(null);
    setBusy(true);
    try {
      const { verificationUrl } = await apiFetch<KycStartResponse>('/api/auth/kyc/start', {
        method: 'POST',
      });

      const { DiditSdk } = await import('@didit-protocol/sdk-web');
      DiditSdk.shared.onComplete = (result) => {
        if (result.type === 'completed') {
          void pollUntilSettled(); // the server decides, not the SDK
        } else if (result.type === 'cancelled') {
          setBusy(false);
          void loadStatus();
        } else {
          setBusy(false);
          setError(
            result.error?.type === 'cameraAccessDenied'
              ? 'Camera access is needed to verify your ID. Allow it in your browser settings and try again.'
              : 'Verification could not be completed. Please try again.',
          );
        }
      };
      await DiditSdk.shared.startVerification({
        url: verificationUrl,
        configuration: { closeModalOnComplete: true },
      });
    } catch {
      setBusy(false);
      setError('Verification is temporarily unavailable. Please try again.');
    }
  }, [loadStatus, pollUntilSettled]);

  if (!status) return <p>Loading…</p>;

  switch (status.status) {
    case 'VERIFIED':
      return <p>✅ Identity verified</p>;
    case 'UNDER_REVIEW':
      return <p>We're reviewing your documents. This can take a little while.</p>;
    default:
      return (
        <div>
          {status.status === 'FAILED' && <p>{failureMessage(status.resultCode)}</p>}
          {status.status === 'PENDING' && !busy && <p>Your verification is in progress.</p>}
          {busy && <p>Checking your verification…</p>}
          {error && <p role="alert">{error}</p>}
          <button onClick={start} disabled={busy}>
            {status.status === 'PENDING'
              ? 'Continue verification'
              : status.status === 'FAILED'
                ? 'Try again'
                : 'Verify my ID'}
          </button>
        </div>
      );
  }
}

function failureMessage(code?: string | null): string {
  switch (code) {
    case 'DECLINED':
      return "We couldn't verify your identity. Please try again with a clear photo of a valid ID.";
    case 'ABANDONED':
      return "Your verification wasn't finished. Start again when you're ready.";
    case 'EXPIRED':
      return 'Your verification link expired. Start again.';
    case 'KYC_EXPIRED':
      return 'Your ID document has expired. Verify again with a valid document.';
    default:
      return 'Verification is temporarily unavailable. Please try again.';
  }
}
```

### Other ways to open the flow

- **Embedded in the page instead of a modal:** pass `configuration: { embedded: true, embeddedContainerId: 'didit-container' }` and render `<div id="didit-container" style={{ height: 640 }} />`. The container must have a height.
- **Full redirect** (useful on phones or if the camera fails inside the modal): `window.location.href = verificationUrl`. Tell the backend which page Didit should send the borrower back to, and that page should poll `/kyc/status`. Didit adds `verificationSessionId` and `status` to the return URL. Use them for display only, never as the result.

## Content-Security-Policy

If the app sets a CSP, add `https://verify.didit.me` to `frame-src`. Didit doesn't document its full CSP needs, so test in their sandbox.

## Nothing else changes

- Loan screens still read `kycVerified` the same way.
- `UNDER_REVIEW` does not count as verified.

## Checklist

- [x] Remove the Smile ID capture screens and the multipart upload
- [x] Install `@didit-protocol/sdk-web` and add the verify component
- [x] Show the status and `resultCode` messages above
- [x] Poll `/kyc/status` after the SDK reports completion
- [x] Refresh the token when `kycVerified` becomes `true`
- [x] Handle camera denial
- [x] Update the CSP if there is one _(no app CSP configured; none required yet)_
- [ ] Test against the Didit sandbox once the backend is deployed with Didit enabled

SDK version checked: `0.6.0`. Backend details: `docs/DIDIT_KYC.md`.

Frontend implementation: `src/pages/Kyc.jsx`, `src/services/kycService.js`, `src/utils/kycDisplay.js` (package `@didit-protocol/sdk-web@0.6.0`).
