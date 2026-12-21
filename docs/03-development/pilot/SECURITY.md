# ParqNest local pilot security review

The release decision is **local testing only**. This review covers the runnable demo code on the branch based on `e56ca53`. The offline design prototype, third-party infrastructure and future integrations are outside this review.

| Finding | Change | Verification |
| --- | --- | --- |
| A shared code let anyone choose staff or either driver | The operator issues per-account codes locally. Salted scrypt verifiers expire in five minutes, allow five misses and are consumed once. Sign-in requests have a process-wide limit. | Check wrong account, code reuse, time limits and HTTP 429 in the API suite. |
| The phone forwarded staff operations | Expo defaults to loopback and excludes gate entry from its forwarded routes. The server denies staff sessions over the mobile channel. Sessions are bound to that channel. | API tests cover wrong-channel and wrong-role use. |
| Reusable browser credentials and stale passes | Keep session tokens in memory. Revoke on sign-out or replacement. Poll trip state on mobile and web and clear stale passes on connection failure. | Check both roles in separate browser tabs. Refresh both after admission. |
| Staff could receive unnecessary payment fields | Omit fees, totals and PINs from staff trip responses. | API tests assert these fields are absent. |
| The gate key could be replaced silently | Refuse startup when the key is absent beside an existing database, malformed or inconsistent with the latest pass. Verify the stored HMAC on entry with a constant-time comparison. | Recovery tests cover missing and malformed keys. Repeat entry and three misses are rejected. |
| Missed arrivals remained confirmed | On trip reads and reservations, close expired confirmations, revoke passes and expire allocations together. Deny stale cancellation. | For a time-based acceptance check, leave a 30-minute booking unused and refresh after the end. A parked vehicle must remain parked until checkout. |
| Browser response policy was missing | Apply per-request script nonces, deny framing, and limit origin, referrer and browser permissions. | Run the browser flow on both routes and check CSP headers. |
| Expo tooling had three moderate npm findings | Override the affected minimatch dependency for Expo fingerprinting. Keep the lockfile and retest bundle exports on upgrades. | Run `npm audit` and `npm run build:mobile`. |

## Operating limits

- Treat the local operator as trusted. Anyone who can run commands under this OS account can issue codes. The CLI displays the code in terminal history. Keep that terminal private. Login throttling is local to a single server process. There is no phone identity proof or staff MFA.
- Only use the synthetic records. The embedded database is not encrypted by the app. The local gate key is stored beside it in a Git-ignored directory. Protect the directory and backups with OS access controls and disk encryption. Restore database and key together. Never regenerate a lost key to open existing bookings.
- Browser and USB testing use loopback HTTP. Optional Wi-Fi exposes development assets and driver traffic to the network. The mobile channel label restricts the proxy and does not establish device identity.
- The API declines production mode. Before real use, integrate verified identities, staff MFA and site permissions, TLS across all network boundaries, managed and rotated keys, encrypted personal fields and backups, a verified payment provider, auditable gate recovery and operator monitoring. Test physical devices, restore procedures, load and multi-process contention before release.

## Recheck

Run `npm run check`, `npm audit`, `npm run build:admin` and `npm run build:mobile`. Follow [the booking walkthrough](../../../DEVELOPMENT.md). Confirm the staff screen never shows a driver's entry PIN or price. Check that a cancellation releases the bay and that a second admission is refused. Keep credentials, OTP files, developer logs and databases out of commits.
