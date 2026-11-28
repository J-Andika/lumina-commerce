# Security review — OWASP Top 10 (2021)

Scope: the application this repository owns (`https://95-111-212-87.sslip.io`), tested by the
author. Method: black-box probe (`scripts/security/probe.mjs`) plus a read of the code paths it
touches. The probe is read-only except for one checkout whose customer name is an XSS payload,
which is how stored-output escaping gets tested.

## Result

`node scripts/security/probe.mjs` before the fixes: **9/11**. After: **11/11**, and the same checks
now run in CI as `e2e/security.spec.ts` (6 tests).

```
PASS  headers.hardening                  CSP, XCTO, frame-ancestors, HSTS, Permissions-Policy
PASS  transport.http-redirect            http → https, 308
PASS  xss.reflected-search               payload rendered as text
PASS  xss.stored-receipt                 payload escaped in the order page
PASS  receipt.noindex                    robots=noindex, nofollow
PASS  receipt.unknown-id                 404 for ids that do not exist
PASS  admin.requires-auth                401 with WWW-Authenticate
PASS  admin.throttles-guesses            12 bad attempts → 429
PASS  exposure.secrets                   .env, .git, prisma schema, server.js all 404
PASS  webhook.rejects-unsigned           503 without a configured secret
PASS  api.health-post                    405
```

Two findings were real and are fixed in the same commit that added the probe:

| Finding | Before | Fix |
| --- | --- | --- |
| No CSP, `X-Frame-Options`, `Permissions-Policy` | clickjacking possible; no script confinement | headers set in `src/middleware.ts` for every HTML response |
| Basic-auth guesses were unlimited | password list could run forever | 10 failures/minute per IP → 429 with `Retry-After`, in-memory |

## Category by category

| OWASP 2021 | What this app does | Evidence | Residual |
| --- | --- | --- | --- |
| **A01 Broken access control** | `/admin` behind HTTP Basic; order pages are capability URLs with cuid ids; no listing endpoint | `admin.requires-auth`, `receipt.unknown-id` | Order link is the whole secret — anyone who gets it (screenshot, log, referrer) can read the address. Mitigation would be a signed token in the URL |
| **A02 Cryptographic failures** | TLS 1.2/1.3 only (1.0/1.1 refused), HSTS one year, no secrets in the client bundle | `openssl s_client -tls1` → no cipher; grep of `.next/static` | No account passwords exist; admin credential is a shared basic-auth secret |
| **A03 Injection** | Prisma parameterises every query; React escapes output | `xss.reflected-search`, `xss.stored-receipt` | SQL injection surface is limited to Prisma's query API |
| **A04 Insecure design** | Server re-prices the cart, re-checks stock, applies promos in a transaction; promo `usedCount` is capped | `src/server/orders.ts` + its tests | No rate limit on checkout itself: a script could create many `PENDING` orders |
| **A05 Security misconfiguration** | Hardening headers, `nosniff`, no directory listing, container runs as uid 1001, `.env` is `600` on the host | `headers.hardening`, `exposure.secrets` | `script-src 'unsafe-inline'` is required by Next's inline bootstrap, so CSP blocks third-party scripts but not inline ones |
| **A06 Vulnerable components** | `npm audit` on production output | 3 high, all in the `prisma` CLI (`effect` ReDoS) | Dev-time only, not in the runtime image; fixing needs a Prisma 6 downgrade, so it is tracked rather than forced |
| **A07 Auth failures** | Constant-time comparison, throttle, single credential | `admin.throttles-guesses` | No MFA and no per-user accounts; adequate for one operator, not for a team |
| **A08 Integrity failures** | `main` is protected, only squash merges, CI runs types/lint/unit/E2E/axe | branch protection + `docs/qa.md` | Images are not signed; deploy pulls whatever `main` is at that moment |
| **A09 Logging & monitoring** | Health probe every 5 min into `/opt/lumina/health.log`, container logs retained | `docs/runbook.md` | No structured security log and no alerting on 401/429 spikes |
| **A10 SSRF** | No user-supplied URL is fetched at runtime; the image pipeline runs at build time | code review | none at runtime |

## Not tested (honest list)

- **Load/DoS** beyond the admin throttle. No WAF; a single 4-vCPU box is the ceiling.
- **CSRF** was not attacked directly; Server Actions in Next 16 reject cross-origin POSTs by
  comparing `Origin`, but this review did not prove it end to end.
- **Third-party JS**: none, which is why `default-src 'self'` fits.
- **Availability of the host** (SSH keys, firewall) — out of scope for the app review.

## Reproduce

```bash
BASE_URL=https://95-111-212-87.sslip.io node scripts/security/probe.mjs
npx playwright test e2e/security.spec.ts
```
