// Applies db/migrations/*.sql (businesses, services) then server/migrations/*.sql, each in name order.
// shortcut: no migrations table, so every file must be idempotent (IF NOT EXISTS); add tracking once a migration can't be re-run.
import { readdir, readFile } from "node:fs/promises";
import { pool } from "./db.mjs";

for (const dir of [new URL("../db/migrations/", import.meta.url), new URL("./migrations/", import.meta.url)]) {
  for (const file of (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort()) {
    await pool.query(await readFile(new URL(file, dir), "utf8"));
    console.log(`applied ${file}`);
  }
}
await pool.end();
