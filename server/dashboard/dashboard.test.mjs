// Integration test: needs a migrated + seeded DATABASE_URL
// (npm run migrate && npm run db:seed && npm run test:server).
// Uses the seed data from db/dev/seed.sql; tokens come from the real /api/auth/login.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { app } from "../app.mjs";
import { pool } from "../db.mjs";

const server = app.listen(0);
const base = `http://localhost:${server.address().port}/api`;
after(async () => {
  server.close();
  await pool.end();
});

const { rows } = await pool.query("SELECT to_regclass('bookings') IS NOT NULL AS ok");
const seeded = rows[0].ok;

async function tokenFor(phone) {
  const res = await fetch(`${base}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ phone, password: "parol123" }),
  });
  assert.equal(res.status, 200, `login ${phone}`);
  return (await res.json()).accessToken;
}

const dashboard = (token) =>
  fetch(`${base}/owner/dashboard`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });

test("owner dashboard: 401 / 403 / 404 / 200 + numbers", { skip: !seeded && "run npm run db:seed first" }, async () => {
  assert.equal((await dashboard()).status, 401);
  assert.equal((await dashboard("garbage")).status, 401);
  assert.equal((await dashboard(await tokenFor("+998901110003"))).status, 403); // client
  assert.equal((await dashboard(await tokenFor("+998901110002"))).status, 404); // owner, no business

  const res = await dashboard(await tokenFor("+998901110001"));
  assert.equal(res.status, 200);
  const d = await res.json();
  assert.deepEqual(d.businesses.map((b) => b.name), ["Barber Pro", "Barber Pro Chilonzor"]);
  assert.equal(d.today.count, 5);
  assert.equal(d.today.bookings.length, 5);
  assert.equal(d.weeklyRevenue.daily.length, 7);
  // today 80k+120k+60k+50k (14:00 cancelled excluded) + rest of week 80k+50k+120k
  assert.equal(d.weeklyRevenue.total, 560000);
  assert.equal(d.topService.name, "Soch olish");
  assert.equal(d.topService.bookingCount, 5);
  assert.deepEqual(d.cancellation, { total: 12, cancelled: 3, rate: 25 });

  // Another owner's data stays isolated.
  const other = await (await dashboard(await tokenFor("+998901110004"))).json();
  assert.equal(other.today.count, 2);
  assert.equal(other.weeklyRevenue.total, 450000);
  assert.equal(other.cancellation.total, 3);
});
