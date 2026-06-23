import postgres, { type Sql } from "postgres";

let singleton: Sql | undefined;

/** Lazily-created shared connection pool, driven by DATABASE_URL. */
export function db(): Sql {
  if (singleton) return singleton;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set.");
  singleton = postgres(url, {
    // Neon pooled endpoint handles pooling; keep the local pool modest.
    max: Number(process.env.PG_POOL_MAX ?? 10),
    idle_timeout: 20,
    prepare: false, // required for transaction-mode poolers (Neon -pooler host)
    ssl: "require", // Neon requires TLS; "require" uses TLS without CA verification
  });
  return singleton;
}

export type { Sql };
