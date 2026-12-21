import { pool } from "../db.mjs";

export const TIMEZONE = process.env.APP_TIMEZONE || "Asia/Tashkent";
const STEP_MIN = 30; // ponytail: fixed 30-min grid; make it per-staff if shops need other intervals
const LIVE = ["pending", "confirmed"];

export const isDate = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** Free start times for one staff member + service on a local calendar date (APP_TIMEZONE). */
export async function availableSlots(staffId, durationMin, date, db = pool) {
  const [{ rows: [{ day_start }] }, { rows: off }, { rows: hours }] = await Promise.all([
    db.query("SELECT ($1::date::timestamp AT TIME ZONE $2) AS day_start", [date, TIMEZONE]),
    db.query("SELECT 1 FROM days_off WHERE staff_id = $1 AND date = $2::date", [staffId, date]),
    db.query(
      "SELECT start_time::text, end_time::text FROM working_hours WHERE staff_id = $1 AND weekday = EXTRACT(DOW FROM $2::date)::int ORDER BY start_time",
      [staffId, date],
    ),
  ]);
  if (off.length || !hours.length) return [];

  const dayStart = new Date(day_start).getTime();
  const { rows: booked } = await db.query(
    "SELECT start_at, end_at FROM bookings WHERE staff_id = $1 AND status = ANY($2) AND start_at < $3 AND end_at > $4",
    [staffId, LIVE, new Date(dayStart + 864e5), new Date(dayStart)],
  );
  const busy = booked.map((b) => [+new Date(b.start_at), +new Date(b.end_at)]);
  const now = Date.now();

  const slots = [];
  for (const h of hours) {
    for (let m = toMin(h.start_time); m + durationMin <= toMin(h.end_time); m += STEP_MIN) {
      const start = dayStart + m * 60000;
      const end = start + durationMin * 60000;
      if (start <= now || busy.some(([s, e]) => start < e && s < end)) continue;
      slots.push({ time: hhmm(m), start_at: new Date(start).toISOString() });
    }
  }
  return slots;
}
