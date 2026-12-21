import { Router } from "express";
import { pool } from "../db.mjs";
import { authRequired, requireRole } from "../auth/middleware.mjs";

export const workingHoursRouter = Router();

const validateStaffId = (value) => {
  const staffId = Number(value);
  return Number.isInteger(staffId) && staffId > 0 ? staffId : null;
};

const validateTime = (value) =>
  typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

const validateDate = (value) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
};


// Owners may only edit staff of their own businesses (admins: any). 404 for unknown staff.
const ownsStaff = async (req, res, next) => {
  const staffId = validateStaffId(req.params.staffId);
  if (!staffId) return res.status(400).json({ error: "staffId must be a positive integer" });
  const { rows } = await pool.query(
    "SELECT bz.owner_id FROM staff st JOIN businesses bz ON bz.id = st.business_id WHERE st.id = $1", [staffId]);
  if (!rows[0]) return res.status(404).json({ error: "Staff not found" });
  if (req.user.role !== "admin" && rows[0].owner_id !== req.user.id)
    return res.status(403).json({ error: "Ruxsat yo'q" });
  next();
};

export function validateSchedule(schedule) {
  if (!Array.isArray(schedule)) return "Schedule must be an array";

  for (const slot of schedule) {
    if (!Number.isInteger(slot?.weekday) || slot.weekday < 0 || slot.weekday > 6)
      return "weekday must be an integer from 0 to 6";
    if (!validateTime(slot.start_time) || !validateTime(slot.end_time))
      return "start_time and end_time must use HH:mm format";
    if (slot.start_time >= slot.end_time)
      return "start_time must be earlier than end_time";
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

workingHoursRouter.put(
  "/staff/:staffId/working-hours",
  authRequired,
  requireRole("owner", "admin"),
  ownsStaff,
  async (req, res) => {
    const staffId = validateStaffId(req.params.staffId);
    if (!staffId) return res.status(400).json({ error: "staffId must be a positive integer" });

    const error = validateSchedule(req.body?.schedule);
    if (error) return res.status(400).json({ error });

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("DELETE FROM working_hours WHERE staff_id = $1", [staffId]);
      for (const slot of req.body.schedule) {
        await client.query(
          `INSERT INTO working_hours (staff_id, weekday, start_time, end_time)
           VALUES ($1, $2, $3::time, $4::time)`,
          [staffId, slot.weekday, slot.start_time, slot.end_time]
        );
      }
      await client.query("COMMIT");
      res.status(200).json({ staff_id: staffId, schedule: req.body.schedule });
    } catch (error) {
      await client.query("ROLLBACK");
      if (error.code === "23P01" || error.code === "23505" || error.code === "23503")
        return res.status(409).json({ error: "Schedule conflicts with an existing interval" });
      throw error;
    } finally {
      client.release();
    }
  }
);

workingHoursRouter.get(
  "/staff/:staffId/working-hours",
  authRequired,
  async (req, res) => {
    const staffId = validateStaffId(req.params.staffId);
    if (!staffId) return res.status(400).json({ error: "staffId must be a positive integer" });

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

    res.status(200).json({
      staff_id: staffId,
      schedule: hours.rows,
      days_off: daysOff.rows.map((row) => row.date),
    });
  }
);

workingHoursRouter.post(
  "/staff/:staffId/days-off",
  authRequired,
  requireRole("owner", "admin"),
  ownsStaff,
  async (req, res) => {
    const staffId = validateStaffId(req.params.staffId);
    if (!staffId) return res.status(400).json({ error: "staffId must be a positive integer" });
    if (!validateDate(req.body?.date))
      return res.status(400).json({ error: "date must use valid YYYY-MM-DD format" });

    try {
      const result = await pool.query(
        `INSERT INTO days_off (staff_id, date)
         VALUES ($1, $2::date)
         ON CONFLICT (staff_id, date) DO NOTHING
         RETURNING date::text`,
        [staffId, req.body.date]
      );
      if (result.rowCount === 0)
        return res.status(409).json({ error: "Day off already exists" });
      res.status(201).json({ staff_id: staffId, date: result.rows[0].date });
    } catch (error) {
      if (error.code === "23505") return res.status(409).json({ error: "Day off already exists" });
      throw error;
    }
  }
);

workingHoursRouter.delete(
  "/staff/:staffId/days-off/:date",
  authRequired,
  requireRole("owner", "admin"),
  ownsStaff,
  async (req, res) => {
    if (!validateDate(req.params.date))
      return res.status(400).json({ error: "date must use valid YYYY-MM-DD format" });
    const result = await pool.query(
      "DELETE FROM days_off WHERE staff_id = $1 AND date = $2::date",
      [validateStaffId(req.params.staffId), req.params.date]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: "Day off not found" });
    res.status(200).json({ date: req.params.date });
  }
);
