// LOCAL DEV / TEST ONLY. Prerequisite: `npm run migrate` (users table).
// Applies db/migrations/*.sql (unchanged, idempotent), then db/dev/schema.sql and
// db/dev/seed.sql. Usage: `npm run db:seed`.
import { readdir, readFile } from "node:fs/promises";
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set (see README → Dashboard).");
  process.exit(1);
}

// The seed TRUNCATEs tables, so never let it touch a remote database.
const { hostname } = new URL(url);
if (!["localhost", "127.0.0.1", "[::1]"].includes(hostname)) {
  console.error(`Refusing to seed non-local database host "${hostname}".`);
  process.exit(1);
}

const root = new URL("../db/", import.meta.url);
const client = new pg.Client({ connectionString: url });

try {
  await client.connect();
  await client.query("SELECT set_config('TimeZone', $1, false)", [process.env.APP_TIMEZONE || "Asia/Tashkent"]);

  const { rows } = await client.query("SELECT to_regclass('users') IS NOT NULL AS ok");
  if (!rows[0].ok) throw new Error("users table not found — run `npm run migrate` first");

  const migrations = (await readdir(new URL("migrations/", root))).filter((f) => f.endsWith(".sql")).sort();
  const files = [...migrations.map((f) => `migrations/${f}`), "dev/schema.sql", "dev/seed.sql"];
  for (const file of files) {
    await client.query(await readFile(new URL(file, root), "utf8"));
    console.log(`applied db/${file}`);
  }
  console.log("Seed complete. Test owner: +998901110001 / parol123");
} catch (err) {
  console.error("Seed failed:", err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
