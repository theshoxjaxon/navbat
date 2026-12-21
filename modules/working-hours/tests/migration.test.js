/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { newDb } = require("pg-mem");

test("migration creates tables and database constraints", () => {
  const db = newDb();
  db.public.none("CREATE TABLE users (id BIGINT PRIMARY KEY)");
  db.public.none("INSERT INTO users (id) VALUES (1)");

  const migrationPath = path.join(__dirname, "..", "migrations", "001_create_working_hours.sql");
  const fullMigration = fs.readFileSync(migrationPath, "utf8");
  const coreMigration = fullMigration.split("CREATE OR REPLACE FUNCTION")[0];
  db.public.none(coreMigration);

  db.public.none(
    "INSERT INTO working_hours (staff_id, weekday, start_time, end_time) " +
    "VALUES (1, 1, '09:00', '18:00')"
  );

  assert.throws(
    () => db.public.none(
      "INSERT INTO working_hours (staff_id, weekday, start_time, end_time) " +
      "VALUES (1, 1, '18:00', '09:00')"
    ),
    /violat|constraint|check/i
  );

  assert.throws(
    () => db.public.none(
      "INSERT INTO working_hours (staff_id, weekday, start_time, end_time) " +
      "VALUES (1, 7, '09:00', '18:00')"
    ),
    /violat|constraint|check/i
  );

  db.public.none("INSERT INTO days_off (staff_id, date) VALUES (1, '2026-12-25')");
  assert.throws(
    () => db.public.none(
      "INSERT INTO days_off (staff_id, date) VALUES (1, '2026-12-25')"
    ),
    /duplicate|unique|constraint/i
  );
});
