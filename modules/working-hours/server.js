/* eslint-disable @typescript-eslint/no-require-imports */
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const { Pool } = require("pg");

const app = express();
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

app.use(cors());
app.use(express.json());

function authMiddleware(req, res, next) {
  if (process.env.WORKING_HOURS_AUTH_REQUIRED !== "true") {
    return next();
  }

  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Authorization token is required" });
  }

  try {
    req.user = jwt.verify(header.slice(7), process.env.JWT_SECRET);
    return next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

function validateStaffId(value) {
  const staffId = Number(value);
  return Number.isInteger(staffId) && staffId > 0 ? staffId : null;
}

function validateTime(value) {
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function validateDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
}

function validateSchedule(schedule) {
  if (!Array.isArray(schedule)) {
    return "Schedule must be an array";
  }

  for (const slot of schedule) {
    if (!Number.isInteger(slot.weekday) || slot.weekday < 0 || slot.weekday > 6) {
      return "weekday must be an integer from 0 to 6";
    }
    if (!validateTime(slot.start_time) || !validateTime(slot.end_time)) {
      return "start_time and end_time must use HH:mm format";
    }
    if (slot.start_time >= slot.end_time) {
      return "start_time must be earlier than end_time";
    }
  }

  for (const slot of schedule) {
    const overlaps = schedule.some((other) =>
      other !== slot &&
      other.weekday === slot.weekday &&
      slot.start_time < other.end_time &&
      other.start_time < slot.end_time
    );
    if (overlaps) return "Working hours contain overlapping intervals";
  }

  return null;
}

async function withTransaction(callback) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

app.get("/health", (_req, res) => res.status(200).json({ status: "ok" }));

app.put("/api/staff/:staffId/working-hours", authMiddleware, async (req, res) => {
  const staffId = validateStaffId(req.params.staffId);
  if (!staffId) return res.status(400).json({ error: "staffId must be a positive integer" });

  const error = validateSchedule(req.body?.schedule);
  if (error) return res.status(400).json({ error });

  try {
    const result = await withTransaction(async (client) => {
      await client.query("DELETE FROM working_hours WHERE staff_id = $1", [staffId]);
      for (const slot of req.body.schedule) {
        await client.query(
          `INSERT INTO working_hours (staff_id, weekday, start_time, end_time)
           VALUES ($1, $2, $3::time, $4::time)`,
          [staffId, slot.weekday, slot.start_time, slot.end_time]
        );
      }
      return req.body.schedule;
    });
    return res.status(200).json({ staff_id: staffId, schedule: result });
  } catch (error) {
    if (error.code === "23P01" || error.code === "23505") {
      return res.status(409).json({ error: "Schedule conflicts with an existing interval" });
    }
    return res.status(500).json({ error: "Failed to update working hours" });
  }
});

app.get("/api/staff/:staffId/working-hours", authMiddleware, async (req, res) => {
  const staffId = validateStaffId(req.params.staffId);
  if (!staffId) return res.status(400).json({ error: "staffId must be a positive integer" });

  try {
    const [hours, daysOff] = await Promise.all([
      pool.query(
        `SELECT weekday, start_time::text, end_time::text
         FROM working_hours WHERE staff_id = $1
         ORDER BY weekday, start_time`,
        [staffId]
      ),
      pool.query(
        `SELECT date::text FROM days_off
         WHERE staff_id = $1 ORDER BY date`,
        [staffId]
      ),
    ]);

    return res.status(200).json({
      staff_id: staffId,
      schedule: hours.rows,
      days_off: daysOff.rows.map((row) => row.date),
    });
  } catch {
    return res.status(500).json({ error: "Failed to retrieve working hours" });
  }
});

app.post("/api/staff/:staffId/days-off", authMiddleware, async (req, res) => {
  const staffId = validateStaffId(req.params.staffId);
  if (!staffId) return res.status(400).json({ error: "staffId must be a positive integer" });
  if (!validateDate(req.body?.date)) {
    return res.status(400).json({ error: "date must use valid YYYY-MM-DD format" });
  }

  try {
    const result = await pool.query(
      `INSERT INTO days_off (staff_id, date)
       VALUES ($1, $2::date)
       ON CONFLICT (staff_id, date) DO NOTHING
       RETURNING date::text`,
      [staffId, req.body.date]
    );
    if (result.rowCount === 0) {
      return res.status(409).json({ error: "Day off already exists" });
    }
    return res.status(201).json({ staff_id: staffId, date: result.rows[0].date });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({ error: "Day off already exists" });
    }
    return res.status(500).json({ error: "Failed to add day off" });
  }
});

app.use((req, res) => res.status(404).json({ error: "Route not found" }));

module.exports = {
  app,
  pool,
  validateSchedule,
  validateStaffId,
  validateTime,
  validateDate,
};

if (require.main === module) {
  const port = Number(process.env.PORT) || 4005;
  app.listen(port, () => console.log(`Working-hours API listening on http://localhost:${port}`));
}
