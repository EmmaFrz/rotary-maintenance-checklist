# Mock production (local stand-in for T8.3 / T8.4)

The real deployment needs the client's GitHub, Vercel and Neon accounts (H0.1) and SMTP credentials (H0.2). Until those exist, this mock runs the app on your computer the way production will run it, so it can be tested end to end. It never touches a real account.

| In production | In the mock |
|---|---|
| Vercel (HTTPS) | `next build` + `next start`, behind a local HTTPS proxy with a self-signed certificate: https://localhost:3443 |
| Neon (empty database) | A fresh `rotary_mock` database in the docker Postgres |
| SMTP account | Mailpit. Every email appears at http://localhost:8025 and nothing leaves your computer |
| Vercel Cron | Call `GET /api/cron/purge` with `Authorization: Bearer <CRON_SECRET from .env>` |
| `db:migrate`, `user:set`, `form-number:set` | `npm run mock:setup` (user `demo`, password `demo-password`, first number 291052) |

## Run it

```bash
docker compose up -d --wait   # Postgres + Mailpit
npm run mock:setup            # add --reset to start again from an empty database
npm run mock:start            # builds, then serves https://localhost:3443
```

Open https://localhost:3443, accept the certificate warning (the certificate is self-signed), and log in as `demo` / `demo-password`. Reports you send land in the Mailpit inbox.

You need `openssl` to create the certificate the first time. It comes with Git for Windows (use Git Bash) and with macOS and Linux.

## Automated smoke test

```bash
npm run test:smoke
```

It starts the mock if it is not already running, then on desktop Chrome, an Android tablet viewport and an iPad viewport (WebKit):

- **T8.3:** the app answers, the security headers are set, login works and the session cookie is `Secure` + `HttpOnly`; the purge cron answers only with `CRON_SECRET`.
- **T8.4:** it sends a real report to a test address, checks the email and its PDF in Mailpit, downloads the PDF from the Dashboard (same bytes as the one emailed) and resends it.

Result on 2026-12-03: 9 of 9 passed.

## Trying it on a real tablet (T8.5, not verified)

The HTTPS proxy listens on every network interface. A tablet on the same Wi-Fi can open `https://<your-computer-IP>:3443` after accepting the certificate warning, if the computer's firewall allows port 3443. I have not tested this on a physical device. The real T8.5 check is meant to run on a Vercel preview deployment.

## What the mock does not prove

- That the client's real SMTP provider accepts the login. Microsoft 365, for example, may have SMTP authentication switched off (README, "Change the email account").
- Neon's pooled connection and Vercel's limits (function duration, cron delivery).
- How the app behaves on physical iPad and Android hardware.
