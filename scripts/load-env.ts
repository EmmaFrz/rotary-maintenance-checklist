import { existsSync } from "node:fs";

// Scripts read .env (e.g. from `vercel env pull .env`) unless the variables are already set.
if (existsSync(".env")) process.loadEnvFile(".env");
