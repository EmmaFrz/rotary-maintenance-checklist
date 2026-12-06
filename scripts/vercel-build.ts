// Build command on Vercel ("vercel-build"): applies the database migrations with the
// project's own environment variables, optionally bootstraps the app user and first form
// number, then runs `next build`. Nothing here needs secrets on a developer machine.
//
// Optional variables (set them in Vercel only when needed, e.g. a first or demo deploy):
//   BOOTSTRAP_USERNAME + BOOTSTRAP_PASSWORD  → same as `npm run user:set`
//   BOOTSTRAP_FORM_NUMBER                    → same as `npm run form-number:set`, only while
//                                              the database has no reports yet
//   REMOVE_USERNAME + REASSIGN_REPORTS_TO    → deletes that user after moving its reports to
//                                              the other user (does nothing once it is gone)
import { execSync } from "node:child_process";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

async function main() {
  // Neon recommends the direct (non-pooled) connection for migrations.
  const migrationUrl = process.env.POSTGRES_URL_NON_POOLING || process.env.DATABASE_URL;
  const pool = new Pool({ connectionString: migrationUrl });
  await migrate(drizzle(pool), { migrationsFolder: "drizzle" });
  const { rows } = await pool.query<{ n: string }>("SELECT count(*) AS n FROM reports");
  await pool.end();
  console.log("Database migrations applied.");

  const { BOOTSTRAP_USERNAME, BOOTSTRAP_PASSWORD, BOOTSTRAP_FORM_NUMBER } = process.env;
  if (BOOTSTRAP_USERNAME && BOOTSTRAP_PASSWORD) {
    const { hashPassword } = await import("@/lib/auth/password");
    const { upsertUser } = await import("@/lib/db/queries");
    await upsertUser(BOOTSTRAP_USERNAME, await hashPassword(BOOTSTRAP_PASSWORD));
    console.log("Bootstrap user saved.");
  }
  if (BOOTSTRAP_FORM_NUMBER && Number(rows[0].n) === 0) {
    const { setNextFormNumber } = await import("@/lib/db/queries");
    await setNextFormNumber(Number(BOOTSTRAP_FORM_NUMBER));
    console.log(`First form number set to ${BOOTSTRAP_FORM_NUMBER}.`);
  }
  const { REMOVE_USERNAME, REASSIGN_REPORTS_TO } = process.env;
  if (REMOVE_USERNAME && REASSIGN_REPORTS_TO) {
    const { removeUser } = await import("@/lib/db/queries");
    const removed = await removeUser(REMOVE_USERNAME, REASSIGN_REPORTS_TO);
    console.log(
      removed ? "User removed; its reports were reassigned." : "User to remove not found.",
    );
  }
  if (BOOTSTRAP_USERNAME || BOOTSTRAP_FORM_NUMBER || REMOVE_USERNAME) {
    const { pool: appPool } = await import("@/lib/db/client");
    await appPool.end();
  }

  execSync("next build", { stdio: "inherit" });
}

main().catch((error) => {
  console.error("vercel-build failed:", (error as Error).message);
  process.exit(1);
});
