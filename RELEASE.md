# Release readiness

## GitHub

The local repository is initialized on branch `main`. The remote private repository still needs to be created in the owner's GitHub account and added as `origin`. Do not add or force-add `backend/.env`.

## Cloudflare Pages

The static frontend can be deployed from the repository root with no build command and `.` as the output directory. The backend Worker is not production-ready: `backend/src/worker.ts` intentionally returns `501` until durable storage and the Workers adapter are implemented.

## Treasury controls

Treasury withdrawals and market making are disabled. The current API only supports a demo withdrawal from the authenticated user's in-memory balance. A production treasury requires durable balances, an immutable audit log, approval policy, idempotency keys, role separation, daily limits, custody/network integration, and recovery procedures.

Market making must be configured with an explicit budget and cannot use more than the approved treasury allocation. It must never be able to withdraw arbitrary treasury funds or cover losses without a hard limit and audit trail.
