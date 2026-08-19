# Release readiness

## GitHub

The private repository `aryanoroozi573-coder/football-exchange` is connected as `origin`, and the initial commit is pushed to branch `main`. Do not add or force-add `backend/.env`.

## Cloudflare Pages

The static frontend can be deployed from the repository root with no build command and `.` as the output directory. D1 migration and an initial Worker auth runtime are committed; trading/admin/treasury routes still need completion before production.

## Treasury controls

Treasury withdrawals and market making are disabled. The current API only supports a demo withdrawal from the authenticated user's in-memory balance. A production treasury requires durable balances, an immutable audit log, approval policy, idempotency keys, role separation, daily limits, custody/network integration, and recovery procedures.

Market making must be configured with an explicit budget and cannot use more than the approved treasury allocation. It must never be able to withdraw arbitrary treasury funds or cover losses without a hard limit and audit trail.

The Worker includes a disabled custody webhook boundary with signature verification and event idempotency. It does not send blockchain transactions. A real custody provider, network, legal review, key management policy, and incident response plan are still required before enabling it.

## Backup and restore

Before production, schedule encrypted D1 exports and retain at least one tested restore copy. Restore drills must verify users, wallets, holdings, orders, transactions, audit logs, treasury ledgers, withdrawal requests, and webhook idempotency records.
