# Security review (T8.2)

Date: 2026-12-02 · Scope: SPEC §16.3 checklist, `npm audit`, production build.

## Checklist (SPEC §16.3)

| Requirement | Status | Evidence |
|---|---|---|
| HTTPS only | ✅ Provided by Vercel | All Vercel deployments are HTTPS-only. |
| Cookie `httpOnly`, `secure`, `sameSite=lax` | ✅ | `lib/auth/session.ts`. Verified against `next start`: `Secure; HttpOnly; SameSite=lax`. `secure` is turned off only in development, because WebKit drops Secure cookies on `http://localhost`. |
| `Origin` checked on every POST | ✅ | `isSameOrigin()` in login, logout, `POST /api/reports` and resend. A foreign or missing `Origin` gets 403 (unit tests plus a check against the production server). |
| Every page and API protected except login and cron | ✅ | `proxy.ts`, and each report route checks the session again. Tests: `tests/unit/proxy.test.ts`, `tests/e2e/route-protection.spec.ts`, AC-03. |
| bcrypt cost 12, lockout, generic error | ✅ | `lib/auth/password.ts`, `lib/auth/rate-limit.ts`; AC-01. |
| Secrets only in env vars; `.env` not in git | ✅ | `.gitignore` covers `.env*` except `.env.example`; `git ls-files` lists only `.env.example`. `lib/env.ts` validates them at startup. |
| No personal data in logs | ✅ | Logs contain only the report id, the form number, field ids for truncated PDF values and error class names. `email_error` stores SMTP codes only (`describeEmailError`). |
| `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff` | ✅ | `next.config.ts`; checked on the production server and in `tests/e2e/layout.spec.ts`. |
| The server validates everything it receives | ✅ | The shared zod schemas (`lib/form-schema.ts`) run on the server, including the PNG header check and the 500 KB limit on signatures. The body is capped at 2 MB (413), and route ids are checked as UUIDs. |
| `npm audit`: no high or critical vulnerabilities | ✅ | `npm audit --omit=dev`: 0 vulnerabilities. Full audit: 4 **moderate** findings, see below. |

## Accepted risks

1. **Moderate advisory in dev tooling (GHSA-67mh-4wv8-2f99, esbuild ≤ 0.24.2 via `drizzle-kit`).** The bug is in esbuild's development server, which this project never runs. `drizzle-kit` is a dev dependency used only to generate and apply migrations, and it is not part of the deployed app. `npm audit fix --force` would downgrade `drizzle-kit` to 0.18 (a breaking change). Revisit when `drizzle-kit` updates the dependency.
2. **The report in progress is stored on the tablet (`localStorage`, PROVISIONAL D5).** Customer data and signatures stay on the device until the server confirms it received the report. Anyone with the unlocked tablet and an open browser could read them. Mitigation: the copy is deleted on confirmation, and the device should have a screen lock.
3. **Login lockout is per existing user.** Wrong attempts against unknown usernames are not counted. With a single user and a generic error message this does not reveal anything. Vercel's platform protections apply to the rest.
4. **No full Content-Security-Policy.** SPEC §16.3 only asks for `X-Frame-Options` (or `frame-ancestors`), which is in place. A strict CSP can be added later if required.
