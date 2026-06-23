/**
 * Apply a .sql file to Neon over its HTTP driver (works where a raw Postgres
 * TCP connection is unavailable). Splits the file into statements on lines that
 * begin a new top-level INSERT/UPDATE/SELECT and runs each over HTTPS.
 *
 *   tsx --env-file=.env scripts/push-sql.ts <file.sql>
 */
import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";

const file = process.argv[2];
if (!file) {
  console.error("usage: tsx --env-file=.env scripts/push-sql.ts <file.sql>");
  process.exit(1);
}
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL not set");
  process.exit(1);
}

const sql = neon(url);
const text = readFileSync(file, "utf8");

// Split into statements terminated by ";" at end-of-line (our generated SQL
// only uses ";" as a statement terminator at line ends).
const statements = text
  .split(/;\s*\n/)
  .map((s) => s.trim())
  .filter((s) => s.length > 0 && !s.startsWith("--"));

const main = async () => {
  for (const [i, stmt] of statements.entries()) {
    const rows = await sql.query(stmt);
    console.log(`statement ${i + 1}/${statements.length}: ok (${Array.isArray(rows) ? rows.length : 0} rows returned)`);
  }
  console.log("done");
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
