// Simulates the first production setup (SPEC 18 steps 2 and 5) on a fresh local database:
// create the database, run the migrations, create the user and set the first form number.
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import {
  ADMIN_DATABASE_URL,
  MOCK_DATABASE_URL,
  MOCK_FIRST_FORM_NUMBER,
  MOCK_PASSWORD,
  MOCK_USERNAME,
} from "./mock-env";

async function main() {
  const reset = process.argv.includes("--reset");
  const admin = new Pool({ connectionString: ADMIN_DATABASE_URL });
  if (reset) await admin.query("DROP DATABASE IF EXISTS rotary_mock WITH (FORCE)");
  const { rowCount } = await admin.query("SELECT 1 FROM pg_database WHERE datname = 'rotary_mock'");
  if (!rowCount) await admin.query("CREATE DATABASE rotary_mock");
  await admin.end();
  console.log(`Database rotary_mock ${rowCount ? "already exists" : "created"}.`);

  const mockPool = new Pool({ connectionString: MOCK_DATABASE_URL });
  await migrate(drizzle(mockPool), { migrationsFolder: "drizzle" });
  console.log("Migrations applied.");
  const { rows } = await mockPool.query<{ n: string }>("SELECT count(*) AS n FROM reports");
  await mockPool.end();

  // lib/env reads DATABASE_URL when first imported: point it at the mock database first.
  process.env.DATABASE_URL = MOCK_DATABASE_URL;
  const { hashPassword } = await import("@/lib/auth/password");
  const { setNextFormNumber, upsertUser } = await import("@/lib/db/queries");
  const { pool } = await import("@/lib/db/client");

  await upsertUser(MOCK_USERNAME, await hashPassword(MOCK_PASSWORD));
  console.log(`User "${MOCK_USERNAME}" saved.`);
  if (Number(rows[0].n) === 0) {
    await setNextFormNumber(MOCK_FIRST_FORM_NUMBER);
    console.log(`The first report will be number ${MOCK_FIRST_FORM_NUMBER}.`);
  }
  await pool.end();
}

main();
