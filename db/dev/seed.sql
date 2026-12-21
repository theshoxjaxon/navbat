-- ============================================================================
-- LOCAL DEV / TEST ONLY — sample data for the owner dashboard.
-- Run via `npm run db:seed` (refuses non-local databases). Wipes these tables.
--
-- Every user's password is: parol123
--   +998901110001  owner   Aziz    — 2 businesses (main test account)
--   +998901110002  owner   Bekzod  — no business        → 404
--   +998901110003  client  Dilnoza — wrong role         → 403
--   +998901110004  owner   Sardor  — 1 business; must not leak into Aziz's stats
--   +998901110005..7 clients who made the bookings
--
-- Dates are relative to now() in the session timezone (set by the seed script),
-- so "today" and "this week" always have data.
-- ============================================================================

TRUNCATE bookings, working_hours, days_off, staff, services, businesses, users RESTART IDENTITY CASCADE;

INSERT INTO users (full_name, phone, password_hash, role) VALUES
  ('Aziz Karimov',     '+998901110001', '$2b$10$neRJDpKsWygfWwkGHkSIR.p8k/PDLsElFzl3iVdU9znbiqucz5qr2', 'owner'),
  ('Bekzod Aliyev',    '+998901110002', '$2b$10$neRJDpKsWygfWwkGHkSIR.p8k/PDLsElFzl3iVdU9znbiqucz5qr2', 'owner'),
  ('Dilnoza Rahimova', '+998901110003', '$2b$10$neRJDpKsWygfWwkGHkSIR.p8k/PDLsElFzl3iVdU9znbiqucz5qr2', 'client'),
  ('Sardor Tursunov',  '+998901110004', '$2b$10$neRJDpKsWygfWwkGHkSIR.p8k/PDLsElFzl3iVdU9znbiqucz5qr2', 'owner'),
  ('Ali Valiyev',      '+998901110005', '$2b$10$neRJDpKsWygfWwkGHkSIR.p8k/PDLsElFzl3iVdU9znbiqucz5qr2', 'client'),
  ('Javohir Qodirov',  '+998901110006', '$2b$10$neRJDpKsWygfWwkGHkSIR.p8k/PDLsElFzl3iVdU9znbiqucz5qr2', 'client'),
  ('Temur Xasanov',    '+998901110007', '$2b$10$neRJDpKsWygfWwkGHkSIR.p8k/PDLsElFzl3iVdU9znbiqucz5qr2', 'client');

INSERT INTO businesses (owner_id, name, category, district, address, rating) VALUES
  (1, 'Barber Pro',           'Sartaroshxona', 'Yunusobod', 'Yunusobod 4-kvartal', 4.8),
  (1, 'Barber Pro Chilonzor', 'Sartaroshxona', 'Chilonzor', 'Chilonzor 9-kvartal', 4.5),
  (4, 'Beauty Lab',           'Go''zallik saloni', 'Mirobod', 'Mirobod ko''chasi 12', 4.9);

INSERT INTO services (business_id, name, price, duration_min) VALUES
  (1, 'Soch olish',          80000, 45),   -- 1
  (1, 'Soqol olish',         50000, 30),   -- 2
  (1, 'Soch + soqol',       120000, 60),   -- 3
  (2, 'Bolalar soch olish',  60000, 30),   -- 4
  (3, 'Manikyur',           150000, 60);   -- 5

INSERT INTO staff (business_id, name) VALUES
  (1, 'Jamshid'),  -- 1
  (1, 'Otabek'),   -- 2
  (2, 'Rustam'),   -- 3
  (3, 'Malika');   -- 4

INSERT INTO bookings (client_id, staff_id, service_id, start_at, end_at, status)
SELECT v.client_id, v.staff_id, v.service_id, v.start_at,
       v.start_at + make_interval(mins => s.duration_min), v.status
FROM (VALUES
  -- Today (Aziz)
  (5, 1, 1, date_trunc('day', now()) + interval '9 hours',  'completed'),
  (6, 2, 3, date_trunc('day', now()) + interval '11 hours', 'confirmed'),
  (7, 1, 1, date_trunc('day', now()) + interval '14 hours', 'cancelled'),
  (5, 3, 4, date_trunc('day', now()) + interval '16 hours', 'pending'),
  (6, 2, 2, date_trunc('day', now()) + interval '18 hours', 'pending'),
  -- Elsewhere in the current week, Mon..Sun (Aziz)
  (7, 2, 1, date_trunc('week', now()) + interval '2 days 10 hours', 'confirmed'),
  (5, 1, 2, date_trunc('week', now()) + interval '3 days 12 hours', 'pending'),
  (6, 3, 4, date_trunc('week', now()) + interval '4 days 15 hours', 'cancelled'),
  (7, 2, 3, date_trunc('week', now()) + interval '5 days 10 hours', 'confirmed'),
  -- Previous weeks (Aziz): all-time stats only, not weekly revenue
  (5, 1, 1, date_trunc('week', now()) - interval '3 days', 'completed'),
  (6, 2, 1, date_trunc('week', now()) - interval '5 days', 'completed'),
  (7, 1, 2, date_trunc('week', now()) - interval '9 days', 'cancelled'),
  -- Sardor's salon: must be excluded from Aziz's dashboard
  (3, 4, 5, date_trunc('day', now()) + interval '10 hours', 'confirmed'),
  (5, 4, 5, date_trunc('day', now()) + interval '12 hours', 'confirmed'),
  (6, 4, 5, date_trunc('week', now()) + interval '1 day',   'completed')
) AS v(client_id, staff_id, service_id, start_at, status)
JOIN services s ON s.id = v.service_id;

-- Everyone works Mon–Sat 09:00–18:00 so slots show up in the booking page.
INSERT INTO working_hours (staff_id, weekday, start_time, end_time)
SELECT st.id, d, '09:00', '18:00' FROM staff st, generate_series(1, 6) d;
