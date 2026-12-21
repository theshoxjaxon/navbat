// Owner dashboard SQL. A booking belongs to a business through its staff member
// (bookings.staff_id -> staff.business_id), the same convention the Telegram
// module uses. Every query is scoped to businesses.owner_id = $1.
// "Today" / "this week" are computed in the business timezone ($2).

const SCOPED = `
  FROM bookings b
  JOIN staff st      ON st.id = b.staff_id
  JOIN businesses bz ON bz.id = st.business_id
  JOIN services s    ON s.id = b.service_id
  WHERE bz.owner_id = $1`;

// Local midnight / Monday 00:00 in $2, converted back to timestamptz.
const DAY_START = `(date_trunc('day', now() AT TIME ZONE $2) AT TIME ZONE $2)`;
const DAY_END = `((date_trunc('day', now() AT TIME ZONE $2) + interval '1 day') AT TIME ZONE $2)`;
const WEEK_START = `(date_trunc('week', now() AT TIME ZONE $2) AT TIME ZONE $2)`;
const WEEK_END = `((date_trunc('week', now() AT TIME ZONE $2) + interval '7 days') AT TIME ZONE $2)`;

const BUSINESSES_SQL = `SELECT id::int AS id, name FROM businesses WHERE owner_id = $1 ORDER BY id`;

const TODAY_SQL = `
  SELECT b.id, b.start_at, b.end_at, b.status,
         c.full_name AS client_name, c.phone AS client_phone,
         bz.id::int AS business_id, bz.name AS business_name,
         s.name AS service_name, s.price::float8 AS price, st.name AS staff_name
  FROM bookings b
  JOIN staff st      ON st.id = b.staff_id
  JOIN businesses bz ON bz.id = st.business_id
  JOIN services s    ON s.id = b.service_id
  LEFT JOIN users c  ON c.id = b.client_id
  WHERE bz.owner_id = $1
    AND b.start_at >= ${DAY_START} AND b.start_at < ${DAY_END}
  ORDER BY b.start_at, b.id`;

// Revenue per day of the current week (Mon..Sun), cancelled excluded.
const WEEKLY_SQL = `
  WITH days AS (
    SELECT generate_series(date_trunc('week', now() AT TIME ZONE $2),
                           date_trunc('week', now() AT TIME ZONE $2) + interval '6 days',
                           interval '1 day') AS day
  ),
  week_bookings AS (
    SELECT date_trunc('day', b.start_at AT TIME ZONE $2) AS day, s.price
    ${SCOPED}
      AND b.status <> 'cancelled'
      AND b.start_at >= ${WEEK_START} AND b.start_at < ${WEEK_END}
  )
  SELECT to_char(d.day, 'YYYY-MM-DD') AS date,
         COALESCE(SUM(wb.price), 0)::float8 AS revenue,
         COUNT(wb.day)::int AS bookings
  FROM days d
  LEFT JOIN week_bookings wb ON wb.day = d.day
  GROUP BY d.day
  ORDER BY d.day`;

// Most booked service, all time (ties -> lowest id).
const TOP_SERVICE_SQL = `
  SELECT s.id, s.name, bz.name AS business_name, COUNT(b.id)::int AS booking_count
  ${SCOPED}
  GROUP BY s.id, s.name, bz.name
  ORDER BY booking_count DESC, s.id
  LIMIT 1`;

// Share of cancelled bookings, all time.
const CANCELLATION_SQL = `
  SELECT COUNT(*)::int AS total,
         COUNT(*) FILTER (WHERE b.status = 'cancelled')::int AS cancelled,
         COALESCE(ROUND(100.0 * COUNT(*) FILTER (WHERE b.status = 'cancelled')
                        / NULLIF(COUNT(*), 0), 1), 0)::float8 AS rate
  ${SCOPED}`;

/** Dashboard data for the owner, or null when they own no business. */
export async function getOwnerDashboard(db, ownerId, timezone = "Asia/Tashkent") {
  const businesses = await db.query(BUSINESSES_SQL, [ownerId]);
  if (businesses.rows.length === 0) return null;

  const params = [ownerId, timezone];
  const [today, weekly, top, cancel] = await Promise.all([
    db.query(TODAY_SQL, params),
    db.query(WEEKLY_SQL, params),
    db.query(TOP_SERVICE_SQL, [ownerId]),
    db.query(CANCELLATION_SQL, [ownerId]),
  ]);

  const daily = weekly.rows.map((r) => ({ date: r.date, revenue: r.revenue, bookings: r.bookings }));
  const topRow = top.rows[0];

  return {
    businesses: businesses.rows,
    today: {
      count: today.rows.length,
      bookings: today.rows.map((r) => ({
        id: r.id,
        startAt: r.start_at,
        endAt: r.end_at,
        status: r.status,
        clientName: r.client_name,
        clientPhone: r.client_phone,
        businessId: r.business_id,
        businessName: r.business_name,
        serviceName: r.service_name,
        price: r.price,
        staffName: r.staff_name,
      })),
    },
    weeklyRevenue: {
      weekStart: daily[0]?.date ?? null,
      total: daily.reduce((sum, d) => sum + d.revenue, 0),
      daily,
    },
    topService: topRow
      ? { id: topRow.id, name: topRow.name, businessName: topRow.business_name, bookingCount: topRow.booking_count }
      : null,
    cancellation: cancel.rows[0],
  };
}
