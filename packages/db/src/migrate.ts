import { readdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { db } from "./client.js";

const migrationsDir = join(dirname(fileURLToPath(import.meta.url)), "..", "migrations");

/**
 * Apply every *.sql migration in lexical order, exactly once, recording applied
 * names in `_migrations`. Then ensure the current and next month partitions
 * exist so ingest never lands in the DEFAULT partition.
 */
export async function migrate(): Promise<void> {
  const sql = db();

  await sql`
    CREATE TABLE IF NOT EXISTS _migrations (
      name        text PRIMARY KEY,
      applied_at  timestamptz NOT NULL DEFAULT now()
    )
  `;

  const applied = new Set(
    (await sql<{ name: string }[]>`SELECT name FROM _migrations`).map((r) => r.name),
  );

  const files = (await readdir(migrationsDir)).filter((f) => f.endsWith(".sql")).sort();

  for (const file of files) {
    if (applied.has(file)) {
      console.log(`= skip ${file}`);
      continue;
    }
    const content = await readFile(join(migrationsDir, file), "utf8");
    await sql.begin(async (tx) => {
      await tx.unsafe(content);
      await tx`INSERT INTO _migrations (name) VALUES (${file})`;
    });
    console.log(`+ applied ${file}`);
  }

  // Pre-create current + next month partitions.
  await sql`SELECT ensure_invocation_partition(now()::date)`;
  await sql`SELECT ensure_invocation_partition((now() + interval '1 month')::date)`;
  console.log("+ partitions ensured (current + next month)");
}

// Run directly: `tsx packages/db/src/migrate.ts` (cross-platform entry check)
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  migrate()
    .then(() => {
      console.log("migration complete");
      process.exit(0);
    })
    .catch((err) => {
      console.error("migration failed:", err);
      process.exit(1);
    });
}
