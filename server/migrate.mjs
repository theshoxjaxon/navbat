// Applies server/migrations/*.sql in name order.
// shortcut: no migrations table, so every file must be idempotent (IF NOT EXISTS); add tracking once a migration can't be re-run.
import { readdir, readFile } from "node:fs/promises";
import { pool } from "./db.mjs";

const dir = new URL("./migrations/", import.meta.url);
for (const file of (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort()) {
  await pool.query(await readFile(new URL(file, dir), "utf8"));
  console.log(`applied ${file}`);
}
await pool.end();
