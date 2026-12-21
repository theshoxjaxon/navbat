// Integration test: needs a migrated DATABASE_URL (npm run migrate && npm run test:server).
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { app } from "../app.mjs";
import { pool } from "../db.mjs";

const server = app.listen(0);
const base = `http://localhost:${server.address().port}/api/auth`;
const phone = `+99890${Date.now().toString().slice(-7)}`;
after(async () => {
  await pool.query("DELETE FROM users WHERE phone = $1", [phone]);
  server.close();
  await pool.end();
});

const post = (path, body) =>
  fetch(base + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const get = (path, token) => fetch(base + path, { headers: token ? { Authorization: `Bearer ${token}` } : {} });

test("auth flow: 201 / 400 / 409 / 401 / 200 / 403", async () => {
  const user = { full_name: "Test User", phone, password: "cat river moon" };
  assert.equal((await post("/register", { ...user, phone: "bad" })).status, 400);
  assert.equal((await post("/register", { ...user, role: "admin" })).status, 400);
  const weak = await post("/register", { ...user, password: "qwerty123" });
  assert.equal(weak.status, 400);
  assert.equal((await weak.json()).errors.password, "Thrown out: too common. Try 3 or 4 words.");
  const reg = await post("/register", user);
  assert.equal(reg.status, 201);
  assert.equal((await reg.json()).user.role, "client");
  assert.equal((await post("/register", user)).status, 409);

  assert.equal((await post("/login", { phone, password: "wrong" })).status, 401);
  const login = await post("/login", { phone, password: "cat river moon" });
  assert.equal(login.status, 200);
  const { accessToken, refreshToken, user: me } = await login.json();
  assert.equal(me.password_hash, undefined);

  assert.equal((await get("/me")).status, 401);
  assert.equal((await get("/me", refreshToken)).status, 401);
  assert.equal((await get("/me", accessToken)).status, 200);
  assert.equal((await get("/users", accessToken)).status, 403);

  assert.equal((await post("/refresh", { refreshToken: accessToken })).status, 401);
  const refreshed = await post("/refresh", { refreshToken });
  assert.equal(refreshed.status, 200);
  assert.ok((await refreshed.json()).accessToken);
});
