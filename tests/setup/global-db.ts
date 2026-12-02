import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

// Wipe the test database and apply every migration from scratch before the test run.
export default async function setup() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  await pool.query("DROP SCHEMA IF EXISTS public CASCADE; DROP SCHEMA IF EXISTS drizzle CASCADE;");
  await pool.query("CREATE SCHEMA public;");
  await migrate(drizzle(pool), { migrationsFolder: "drizzle" });
  await pool.end();
}
