import { Router } from "express";
import { pool } from "../db.mjs";
import { authRequired, requireRole } from "../auth/middleware.mjs";
import { notifyBookingCreated, notifyBookingCancelled } from "../telegram/index.mjs";
import { availableSlots, isDate, TIMEZONE } from "./slots.mjs";

export const bookingsRouter = Router();
const bad = (res, error, status = 400) => res.status(status).json({ error });
const id = (v) => (/^\d+$/.test(String(v)) ? Number(v) : null);

const BOOKING_COLS = `b.id, b.start_at, b.end_at, b.status, b.staff_id, b.service_id,
  s.name AS service_name, s.price::float8 AS price, st.name AS staff_name,
  bz.id AS business_id, bz.name AS business_name, bz.address AS business_address`;
const BOOKING_JOINS = `FROM bookings b JOIN services s ON s.id = b.service_id
  JOIN staff st ON st.id = b.staff_id JOIN businesses bz ON bz.id = st.business_id`;

// ---- public: what can I book here? ----
bookingsRouter.get("/booking/businesses/:id", async (req, res) => {
  const businessId = id(req.params.id);
  if (!businessId) return bad(res, "Biznes ID noto'g'ri");
  const { rows: [business] } = await pool.query(
    "SELECT id::text, name, category, district, address, description FROM businesses WHERE id = $1", [businessId]);
  if (!business) return bad(res, "Biznes topilmadi", 404);
  const [services, staff] = await Promise.all([
    pool.query("SELECT id::text, name, price::float8 AS price, duration_min FROM services WHERE business_id = $1 ORDER BY id", [businessId]),
    pool.query("SELECT id::text, name FROM staff WHERE business_id = $1 ORDER BY id", [businessId]),
  ]);
  res.json({ business, services: services.rows, staff: staff.rows });
});

bookingsRouter.get("/booking/slots", async (req, res) => {
  const staffId = id(req.query.staff_id), serviceId = id(req.query.service_id);
  if (!staffId || !serviceId || !isDate(req.query.date)) return bad(res, "staff_id, service_id va date (YYYY-MM-DD) kerak");
  const { rows: [svc] } = await pool.query(
    `SELECT s.duration_min FROM services s JOIN staff st ON st.business_id = s.business_id
     WHERE s.id = $1 AND st.id = $2`, [serviceId, staffId]);
  if (!svc) return bad(res, "Usta yoki xizmat topilmadi", 404);
  res.set("Cache-Control", "no-store").json({ date: req.query.date, timezone: TIMEZONE, slots: await availableSlots(staffId, svc.duration_min, req.query.date) });
});

// ---- client ----
bookingsRouter.post("/bookings", authRequired, async (req, res) => {
  const staffId = id(req.body?.staff_id), serviceId = id(req.body?.service_id);
  const start = new Date(req.body?.start_at);
  if (!staffId || !serviceId || Number.isNaN(+start)) return bad(res, "staff_id, service_id va start_at kerak");

  const { rows: [svc] } = await pool.query(
    `SELECT s.duration_min FROM services s JOIN staff st ON st.business_id = s.business_id
     WHERE s.id = $1 AND st.id = $2`, [serviceId, staffId]);
  if (!svc) return bad(res, "Usta va xizmat bir bizneskiga tegishli emas", 404);

  // Re-derive the slot list server-side: the client may only pick a start time we'd have offered.
  const date = new Intl.DateTimeFormat("sv-SE", { timeZone: TIMEZONE }).format(start);
  const slots = await availableSlots(staffId, svc.duration_min, date);
  if (!slots.some((s) => +new Date(s.start_at) === +start)) return bad(res, "Bu vaqt band yoki ish vaqtidan tashqari.", 409);

  try {
    const { rows: [row] } = await pool.query(
      `INSERT INTO bookings (client_id, staff_id, service_id, start_at, end_at)
       VALUES ($1, $2, $3, $4, $4::timestamptz + make_interval(mins => $5)) RETURNING id`,
      [req.user.id, staffId, serviceId, start, svc.duration_min]);
    const { rows: [booking] } = await pool.query(`SELECT ${BOOKING_COLS} ${BOOKING_JOINS} WHERE b.id = $1`, [row.id]);
    notifyBookingCreated(row.id); // fire-and-forget: Telegram trouble must not fail the booking
    res.status(201).json(booking);
  } catch (err) {
    if (err.code === "23P01") return bad(res, "Bu vaqt band.", 409); // lost the race for the same slot
    throw err;
  }
});

bookingsRouter.get("/bookings/my", authRequired, async (req, res) => {
  const { rows } = await pool.query(
    `SELECT ${BOOKING_COLS} ${BOOKING_JOINS} WHERE b.client_id = $1 ORDER BY b.start_at DESC LIMIT 100`, [req.user.id]);
  res.json(rows);
});

// Who may touch this booking: the client, the business owner, or an admin.
async function loadBooking(req, res) {
  const bookingId = id(req.params.id);
  if (!bookingId) return void bad(res, "Bron ID noto'g'ri");
  const { rows: [b] } = await pool.query(
    `SELECT b.id, b.client_id, b.status, b.start_at, bz.owner_id FROM bookings b
     JOIN staff st ON st.id = b.staff_id JOIN businesses bz ON bz.id = st.business_id WHERE b.id = $1`, [bookingId]);
  if (!b) return void bad(res, "Bron topilmadi", 404);
  b.isClient = b.client_id === req.user.id;
  b.isOwner = b.owner_id === req.user.id || req.user.role === "admin";
  if (!b.isClient && !b.isOwner) return void bad(res, "Ruxsat yo'q", 403);
  return b;
}

bookingsRouter.patch("/bookings/:id/cancel", authRequired, async (req, res) => {
  const b = await loadBooking(req, res);
  if (!b) return;
  if (!["pending", "confirmed"].includes(b.status)) return bad(res, "Bu bronni bekor qilib bo'lmaydi", 409);
  if (!b.isOwner && new Date(b.start_at) <= new Date()) return bad(res, "Boshlangan bronni bekor qilib bo'lmaydi", 409);
  await pool.query("UPDATE bookings SET status = 'cancelled' WHERE id = $1", [b.id]);
  notifyBookingCancelled(b.id, b.isOwner && !b.isClient ? "owner" : "client");
  res.json({ id: b.id, status: "cancelled" });
});

bookingsRouter.patch("/bookings/:id/status", authRequired, requireRole("owner", "admin"), async (req, res) => {
  const status = req.body?.status;
  if (!["confirmed", "completed", "cancelled"].includes(status)) return bad(res, "status: confirmed | completed | cancelled");
  const b = await loadBooking(req, res);
  if (!b) return;
  if (!b.isOwner) return bad(res, "Ruxsat yo'q", 403);
  if (["completed", "cancelled"].includes(b.status)) return bad(res, "Bron allaqachon yopilgan", 409);
  await pool.query("UPDATE bookings SET status = $2 WHERE id = $1", [b.id, status]);
  if (status === "cancelled") notifyBookingCancelled(b.id, "owner");
  res.json({ id: b.id, status });
});

// ---- owner: manage own business ----
export const ownerRouter = Router();
ownerRouter.use(authRequired, requireRole("owner", "admin"));

ownerRouter.get("/businesses", async (req, res) => {
  const { rows } = await pool.query(
    `SELECT bz.id::text, bz.name, bz.category, bz.district, bz.address,
       COALESCE((SELECT json_agg(json_build_object('id', st.id, 'name', st.name) ORDER BY st.id) FROM staff st WHERE st.business_id = bz.id), '[]') AS staff,
       COALESCE((SELECT json_agg(json_build_object('id', sv.id::text, 'name', sv.name, 'price', sv.price::float8, 'duration_min', sv.duration_min) ORDER BY sv.id) FROM services sv WHERE sv.business_id = bz.id), '[]') AS services
     FROM businesses bz WHERE bz.owner_id = $1 ORDER BY bz.id`, [req.user.id]);
  res.json(rows);
});

ownerRouter.post("/businesses", async (req, res) => {
  const { name, category, district, address, description } = req.body ?? {};
  if (typeof name !== "string" || name.trim().length < 2) return bad(res, "Biznes nomini kiriting");
  const clean = (v) => (typeof v === "string" && v.trim() ? v.trim() : null);
  const { rows: [row] } = await pool.query(
    `INSERT INTO businesses (owner_id, name, category, district, address, description)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id::text, name, category, district, address`,
    [req.user.id, name.trim(), clean(category), clean(district), clean(address), clean(description)]);
  res.status(201).json(row);
});

async function ownedBusiness(req, res) {
  const businessId = id(req.params.id);
  if (!businessId) return void bad(res, "Biznes ID noto'g'ri");
  const { rows: [b] } = await pool.query("SELECT id, owner_id FROM businesses WHERE id = $1", [businessId]);
  if (!b) return void bad(res, "Biznes topilmadi", 404);
  if (b.owner_id !== req.user.id && req.user.role !== "admin") return void bad(res, "Bu sizning biznesingiz emas", 403);
  return b;
}

ownerRouter.post("/businesses/:id/staff", async (req, res) => {
  const b = await ownedBusiness(req, res);
  if (!b) return;
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  if (name.length < 2) return bad(res, "Usta ismini kiriting");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows: [row] } = await client.query("INSERT INTO staff (business_id, name) VALUES ($1, $2) RETURNING id, name", [b.id, name]);
    // Sensible default so the new staff member is bookable straight away: Mon–Sat 09:00–18:00. Edit on /working-hours.
    await client.query(
      "INSERT INTO working_hours (staff_id, weekday, start_time, end_time) SELECT $1, d, '09:00', '18:00' FROM generate_series(1, 6) d", [row.id]);
    await client.query("COMMIT");
    res.status(201).json(row);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
});

ownerRouter.get("/bookings", async (req, res) => {
  const { rows } = await pool.query(
    `SELECT ${BOOKING_COLS}, c.full_name AS client_name, c.phone AS client_phone
     ${BOOKING_JOINS} JOIN users c ON c.id = b.client_id
     WHERE bz.owner_id = $1 AND b.start_at >= now() - interval '1 day'
     ORDER BY b.start_at LIMIT 200`, [req.user.id]);
  res.json(rows);
});
