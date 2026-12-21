/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");

const {
  app,
  validateSchedule,
  validateStaffId,
  validateTime,
  validateDate,
} = require("../server");

test("validates staff id", () => {
  assert.equal(validateStaffId("12"), 12);
  assert.equal(validateStaffId("0"), null);
  assert.equal(validateStaffId("abc"), null);
  assert.equal(validateStaffId("-1"), null);
});

test("validates time format", () => {
  assert.equal(validateTime("09:30"), true);
  assert.equal(validateTime("23:59"), true);
  assert.equal(validateTime("24:00"), false);
  assert.equal(validateTime("9:30"), false);
});

test("validates real calendar dates", () => {
  assert.equal(validateDate("2026-12-21"), true);
  assert.equal(validateDate("2024-02-29"), true);
  assert.equal(validateDate("2026-02-30"), false);
  assert.equal(validateDate("21-12-2026"), false);
});

test("accepts valid schedule and empty schedule", () => {
  assert.equal(validateSchedule([]), null);
  assert.equal(validateSchedule([
    { weekday: 0, start_time: "09:00", end_time: "12:00" },
    { weekday: 0, start_time: "13:00", end_time: "18:00" },
  ]), null);
});

test("rejects weekday, time order and overlapping intervals", () => {
  assert.match(validateSchedule([
    { weekday: 7, start_time: "09:00", end_time: "18:00" },
  ]), /weekday/);

  assert.match(validateSchedule([
    { weekday: 1, start_time: "18:00", end_time: "09:00" },
  ]), /earlier/);

  assert.match(validateSchedule([
    { weekday: 1, start_time: "09:00", end_time: "13:00" },
    { weekday: 1, start_time: "12:00", end_time: "18:00" },
  ]), /overlapping/);
});

test("API serves health and validation responses", async (context) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  context.after(() => new Promise((resolve) => server.close(resolve)));

  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const health = await fetch(`${baseUrl}/health`);
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: "ok" });

  const overlap = await fetch(`${baseUrl}/api/staff/1/working-hours`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      schedule: [
        { weekday: 1, start_time: "09:00", end_time: "13:00" },
        { weekday: 1, start_time: "12:00", end_time: "18:00" },
      ],
    }),
  });
  assert.equal(overlap.status, 400);
  assert.match((await overlap.json()).error, /overlapping/);

  const invalidDate = await fetch(`${baseUrl}/api/staff/1/days-off`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ date: "2026-02-30" }),
  });
  assert.equal(invalidDate.status, 400);

  const missingRoute = await fetch(`${baseUrl}/api/unknown`);
  assert.equal(missingRoute.status, 404);
});

test("API requires bearer auth when auth mode is enabled", async (context) => {
  process.env.WORKING_HOURS_AUTH_REQUIRED = "true";
  process.env.JWT_SECRET = "test-secret";

  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  context.after(() => new Promise((resolve) => server.close(resolve)));

  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const response = await fetch(`${baseUrl}/api/staff/1/working-hours`);
  assert.equal(response.status, 401);
  assert.match((await response.json()).error, /Authorization/);

  process.env.WORKING_HOURS_AUTH_REQUIRED = "false";
});
