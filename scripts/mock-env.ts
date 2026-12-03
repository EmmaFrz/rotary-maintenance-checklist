// Local stand-in for production (docs/mock-production.md):
// Neon → a fresh "rotary_mock" database in the docker Postgres, SMTP → Mailpit,
// Vercel → `next build` + `next start` on MOCK_PORT. Never used by the real deployment.
import "./load-env";

export const MOCK_PORT = 3100;
export const MOCK_HTTPS_PORT = 3443;
export const MOCK_USERNAME = "demo";
export const MOCK_PASSWORD = "demo-password";
export const MOCK_FIRST_FORM_NUMBER = 291052;

const devUrl = new URL(process.env.DATABASE_URL!);
export const ADMIN_DATABASE_URL = devUrl.toString();
devUrl.pathname = "/rotary_mock";
export const MOCK_DATABASE_URL = devUrl.toString();
