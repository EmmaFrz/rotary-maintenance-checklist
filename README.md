# Maintenance Checklist (Rotary)

Web app that replaces the paper "Maintenance Checklist – ROTARY" form. Technical spec: [SPEC.md](SPEC.md). Task plan: [ROADMAP.md](ROADMAP.md).

## Local development

Requirements: Node.js 24 LTS and Docker.

```bash
npm install
cp .env.example .env        # values already point to the docker services
docker compose up -d --wait # Postgres (5432) + Mailpit (SMTP 1025, inbox 8025)
npm run dev                 # http://localhost:3000
```

- Mailpit inbox (every email the app sends locally lands here): http://localhost:8025
- Stop the services with `docker compose down` (add `-v` to also delete the database).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Starts the local server |
| `npm run lint` / `npm run typecheck` | Code quality checks |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | E2E tests (Playwright; starts `npm run dev` if it is not running). First time: `npx playwright install chromium webkit` |
| `npm run format` | Formats the code with Prettier |
