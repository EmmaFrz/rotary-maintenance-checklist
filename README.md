# Maintenance Checklist (Rotary)

Web app that replaces the paper "Maintenance Checklist – ROTARY" form. Technical spec: [SPEC.md](SPEC.md). Task plan: [ROADMAP.md](ROADMAP.md).

## Local development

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

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Starts the local server |
| `npm run lint` / `npm run typecheck` | Code quality checks |
| `npm run db:migrate` | Applies the migrations in `drizzle/` to `DATABASE_URL` |
| `npm run db:generate` | Creates a new migration after changing `lib/db/schema.ts` |
| `npm run user:set -- --username <u> --password <p>` | Creates the app user, or changes its password (bcrypt, cost 12) and clears any login lock |
| `npm run form-number:set -- <n>` | The next report gets form number `n` (must be greater than any number already used) |
| `npm test` | Unit tests (Vitest). Needs `docker compose up` |
| `npm run test:e2e` | E2E tests (Playwright; starts `npm run dev` if it is not running). First time: `npx playwright install chromium webkit` |
| `npm run format` | Formats the code with Prettier |

The `user:set` and `form-number:set` scripts read `.env` (or the variables already set in the shell). To run them against production, use the production `DATABASE_URL` (for example `vercel env pull .env`).
