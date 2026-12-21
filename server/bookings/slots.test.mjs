import test from "node:test";
import assert from "node:assert/strict";

process.env.DATABASE_URL ||= "postgres://unused/unused"; // slots.mjs imports the pool; the fake db below is what runs
const { availableSlots } = await import("./slots.mjs");

// 2099-01-05 is a Monday; Tashkent is UTC+5, so local midnight = 2099-01-04T19:00Z.
const DAY_START = new Date("2099-01-04T19:00:00Z");
const at = (hhmm) => new Date(DAY_START.getTime() + (Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3))) * 60000);

const fakeDb = ({ off = [], hours = [], booked = [] }) => ({
  query: async (sql) =>
    ({ rows: sql.includes("AT TIME ZONE") ? [{ day_start: DAY_START }] : sql.includes("days_off") ? off : sql.includes("working_hours") ? hours : booked }),
});
const times = async (cfg, duration = 60) => (await availableSlots(1, duration, "2099-01-05", fakeDb(cfg))).map((s) => s.time);
const hours = [{ start_time: "09:00:00", end_time: "12:00:00" }];

test("free day: every 30 min where the service still fits before closing", async () => {
  assert.deepEqual(await times({ hours }), ["09:00", "09:30", "10:00", "10:30", "11:00"]);
});

test("an existing booking removes every start that would overlap it", async () => {
  const booked = [{ start_at: at("10:00"), end_at: at("11:00") }];
  assert.deepEqual(await times({ hours, booked }), ["09:00", "11:00"]);
});

test("day off or no working hours means no slots", async () => {
  assert.deepEqual(await times({ hours, off: [{}] }), []);
  assert.deepEqual(await times({}), []);
});
