import "./load-env";

async function main() {
  const arg = process.argv[2];
  const n = Number(arg);
  if (!arg || !Number.isSafeInteger(n) || n < 1) {
    console.error("Usage: npm run form-number:set -- <n>   (n = positive integer)");
    process.exit(1);
  }

  // Imported after load-env so lib/env.ts sees the .env values.
  const { setNextFormNumber } = await import("@/lib/db/queries");
  const { pool } = await import("@/lib/db/client");

  try {
    await setNextFormNumber(n);
    console.log(`The next report will be number ${n}.`);
  } catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

main();
