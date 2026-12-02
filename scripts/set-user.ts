import "./load-env";
import { parseArgs } from "node:util";

async function main() {
  const { values } = parseArgs({
    options: { username: { type: "string" }, password: { type: "string" } },
  });
  const username = values.username?.trim();
  const password = values.password;
  if (!username || !password) {
    console.error("Usage: npm run user:set -- --username <username> --password <password>");
    process.exit(1);
  }

  // Imported after load-env so lib/env.ts sees the .env values.
  const { hashPassword } = await import("@/lib/auth/password");
  const { upsertUser } = await import("@/lib/db/queries");
  const { pool } = await import("@/lib/db/client");

  await upsertUser(username, await hashPassword(password));
  await pool.end();
  console.log(`User "${username}" saved.`);
}

main();
