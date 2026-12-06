# Maintenance Checklist (Rotary)

Web app that replaces the paper "Maintenance Checklist – ROTARY" form. The technician fills it in on a tablet, the technician and the customer sign on screen, and the app emails a PDF that looks like the paper form to the customer, with a copy to the company. Reports stay on the Dashboard for 90 days.

- Technical spec: [SPEC.md](SPEC.md) · Task plan: [ROADMAP.md](ROADMAP.md) · Security review: [docs/security-review.md](docs/security-review.md) · Try it locally as in production: [docs/mock-production.md](docs/mock-production.md)
- Stack: Next.js (App Router) + TypeScript, PostgreSQL (Neon in production) with Drizzle, pdf-lib, nodemailer (SMTP), hosted on Vercel.

## Test deployment

**https://rotary-maintenance-checklist.vercel.app**: a demo deployment on Vercel with a Neon database. Its email goes to an [Ethereal](https://ethereal.email) test inbox, so messages are captured and never delivered. Login credentials are shared privately and are not in this repository.

On Vercel the build runs `npm run vercel-build` ([scripts/vercel-build.ts](scripts/vercel-build.ts)). It applies the database migrations and, when the optional `BOOTSTRAP_USERNAME` / `BOOTSTRAP_PASSWORD` / `BOOTSTRAP_FORM_NUMBER` variables exist, creates the user and sets the first form number. Each deploy re-applies them, which also clears a login lock. To check a deployment end to end:

```bash
SMOKE_BASE_URL=https://<deployment> SMOKE_USERNAME=<user> SMOKE_PASSWORD=<password> \
SMOKE_CRON_SECRET=<cron secret> npm run test:smoke
```

---

## 1. Operation guide

Most operations below run one command on **your computer** against the **production database**. Do this setup once:

1. Install Node.js 24 LTS and Git, then download the project and install it:
   ```bash
   git clone <repository-url> rotary-checklist
   cd rotary-checklist
   npm install
   cp .env.example .env
   ```
   (The `.env` copy only fills in values the scripts require. It is never uploaded anywhere.)
2. Get the production database address: Neon console → the project → **Connection Details** → copy the connection string (it starts with `postgres://` and ends with `sslmode=require`).

In the commands below, replace `<NEON_URL>` with that address. Keep the quotes.

### Change the password (or the username)

Bash (macOS, Linux, Git Bash):
```bash
DATABASE_URL="<NEON_URL>" npm run user:set -- --username tech --password "new-password"
```
PowerShell (Windows):
```powershell
$env:DATABASE_URL="<NEON_URL>"; npm run user:set -- --username tech --password "new-password"; Remove-Item Env:DATABASE_URL
```

- If the username exists, its password changes and any login lock (5 failed attempts = 15 minutes) is cleared. If it does not exist, the user is created.
- The password is stored only as a bcrypt hash. Users who are logged in stay logged in until their 24 hours run out.

### Change the form number

The next report gets number `n`:
```bash
DATABASE_URL="<NEON_URL>" npm run form-number:set -- 291052
```
(PowerShell: same `$env:DATABASE_URL=...;` prefix as above.) The number must be greater than every number already used; otherwise the script refuses and tells you the highest one. Numbers are only taken when a report is sent, so abandoned reports never use one.

### Environment variables: where they are

Vercel → the project → **Settings → Environment Variables** (Production). After changing any value, go to **Deployments**, open the latest one and choose **Redeploy**. Changes do not apply until you redeploy.

| Variable | What it is |
|---|---|
| `DATABASE_URL` | Neon connection string (pooled) |
| `SESSION_SECRET` | 32+ random characters that sign the login cookie. Changing it logs everyone out |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` | Mail server. `SMTP_SECURE=true` for port 465 (TLS), `false` for 587 (STARTTLS) |
| `SMTP_USER`, `SMTP_PASS` | Login of the sending mailbox |
| `MAIL_FROM` | Sender shown to customers, e.g. `"Compressed Air Equipment and Parts <service@company.com>"` |
| `COMPANY_EMAIL` | Receives a copy (Cc) of every report and the customer's replies (Reply-To) |
| `CRON_SECRET` | Random value that protects the daily deletion of old reports |

If a variable is missing or invalid, the app refuses to start, and the deployment log names the variable.

### Change the email account

Step-by-step guide in Spanish for a non-technical person, using a free Gmail account and an app password: [docs/configurar-correo-gmail.md](docs/configurar-correo-gmail.md).

1. Get the new account's SMTP settings from the email provider (server, port, TLS, user and password, or an "app password").
2. In Vercel, update `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` and, if the address changes, `MAIL_FROM` and `COMPANY_EMAIL`. Then **Redeploy**.
3. Send a test report to yourself. If it shows as **Failed**, the Dashboard detail shows a short error code (for example `EAUTH` = wrong user or password, `ESOCKET`/`ETIMEDOUT` = wrong server, port or TLS setting). Fix the values, redeploy and use **Resend**.

Gmail / Google Workspace usually needs an "app password". Microsoft 365 may have SMTP login switched off for the tenant. In that case, either an administrator enables "Authenticated SMTP" for the mailbox, or a developer replaces the sending method in `lib/email/send.ts` (every email goes through `sendReportEmail()`).

### View the logs

- **App logs:** Vercel → the project → **Logs** (filter by time or by `/api/reports`). Each sent report writes one line, such as `Report <id> #291052 saved, email sent`. Logs never contain customer data.
- **Daily deletion:** Vercel → **Settings → Cron Jobs** shows the schedule (09:00 UTC) and its runs. The log line reads `Purge: deleted N reports …`.
- **Database:** Neon console → **Tables** (read-only browsing) and **Monitoring**.

### Deploy a new version

The GitHub repository is connected to Vercel: every push to the `main` branch is built and published automatically, and pull requests get a preview link. To publish by hand: `npx vercel --prod`.

If a change adds a migration (a new file in `drizzle/`), apply it **before** or right after deploying:
```bash
DATABASE_URL="<NEON_URL>" npm run db:migrate
```

### What users can and cannot do

- There is a single user, with no roles, no sign-up and no password recovery in the app (use `user:set`).
- A sent report can never be edited or deleted. Reports are deleted automatically 90 days after they were sent.
- The report being filled in is saved on the tablet itself, so a reload, a closed browser or an expired session does not lose it.

---

## 2. First production setup (SPEC §18)

1. Accounts in the client's name: GitHub (private repository), Vercel and Neon. Invite the developer to each.
2. Neon: create the project and database. Copy the **pooled** connection string.
3. Vercel: import the GitHub repository, then add every variable in the table above for **Production**. Generate `SESSION_SECRET` and `CRON_SECRET` with `openssl rand -base64 48`.
4. Deploy, then run from your computer:
   ```bash
   DATABASE_URL="<NEON_URL>" npm run db:migrate
   DATABASE_URL="<NEON_URL>" npm run user:set -- --username <user> --password "<password>"
   DATABASE_URL="<NEON_URL>" npm run form-number:set -- <first number>
   ```
5. Check that **Settings → Cron Jobs** lists `/api/cron/purge` (from `vercel.json`). Vercel sends `CRON_SECRET` automatically.
6. Smoke test: log in, send a real report to a test address, download it and resend it.
7. Test on a real iPad (Safari) and Android tablet (Chrome): fill in a report, sign with a finger, send it, rotate the screen and check the PDF received.

---

## 3. Development

Requirements: Node.js 24 LTS and Docker.

```bash
npm install
cp .env.example .env        # values already point to the docker services
docker compose up -d --wait # Postgres (5432) + Mailpit (SMTP 1025, inbox 8025)
npm run db:migrate          # creates the tables
npm run user:set -- --username tech --password "choose-a-password"
npm run dev                 # http://localhost:3000
```

- Mailpit inbox (every email the app sends locally lands here): http://localhost:8025
- Docker also creates a `rotary_test` database; `npm test` wipes and migrates it on every run.
- Stop the services with `docker compose down` (add `-v` to also delete the database).

| Command | What it does |
|---|---|
| `npm run dev` | Starts the local server |
| `npm run build` | Production build |
| `npm run lint` / `npm run typecheck` | Code quality checks |
| `npm run db:migrate` | Applies the migrations in `drizzle/` to `DATABASE_URL` |
| `npm run db:generate` | Creates a new migration after changing `lib/db/schema.ts` |
| `npm run user:set -- --username <u> --password <p>` | Creates the app user, or changes its password (bcrypt, cost 12) and clears any login lock |
| `npm run form-number:set -- <n>` | The next report gets form number `n` (must be greater than any number already used) |
| `npm run pdf:sample` | Writes `tmp/sample.pdf` and `tmp/sample-max.pdf` (every field at its maximum length) |
| `npm test` | Unit and API tests (Vitest). Needs `docker compose up` |
| `npm run test:e2e` | E2E tests on iPad and Android tablet viewports (Playwright; starts `npm run dev` if needed). First time: `npx playwright install chromium webkit`. `tests/e2e/acceptance.spec.ts` has one test per SPEC §17 criterion |
| `npm run format` | Formats the code with Prettier |

Where things live:

- `lib/form-schema.ts`: the **only** definition of the form fields (labels, sections, max lengths, validation).
- `lib/business-rules.ts`: pressure limits, retention, session length, timezone, company texts and PDF colors. Values marked PROVISIONAL wait for client confirmation (SPEC §19).
- `lib/email/template.ts`: email subject and body. `lib/pdf/layout.ts`: positions on the PDF page.
- `proxy.ts`: login protection (Next.js 16 name for middleware).
