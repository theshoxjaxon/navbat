-- ============================================================================
-- LOCAL DEV / TEST ONLY — not a production migration.
--
-- services / staff / bookings belong to the booking & business modules, which
-- have not shipped migrations yet, and businesses (db/migrations/001) has no
-- owner_id yet. This file adds the minimal shape the owner dashboard needs so
-- it can be run and tested locally. It never edits other modules' migration
-- files; everything is IF NOT EXISTS.
--
-- Column names follow the convention already used by server/telegram:
--   bookings(client_id, staff_id, service_id, start_at, end_at, status)
--   staff(business_id, name), services(business_id, name, price),
--   businesses.owner_id
-- ============================================================================

ALTER TABLE businesses ADD COLUMN IF NOT EXISTS owner_id INTEGER REFERENCES users(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS businesses_owner_id_idx ON businesses (owner_id);

CREATE TABLE IF NOT EXISTS services (
  id            SERIAL PRIMARY KEY,
  business_id   BIGINT         NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name          TEXT           NOT NULL,
  price         NUMERIC(12, 2) NOT NULL CHECK (price >= 0),
  duration_min  INTEGER        NOT NULL DEFAULT 30 CHECK (duration_min > 0)
);

CREATE TABLE IF NOT EXISTS staff (
  id           SERIAL PRIMARY KEY,
  business_id  BIGINT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name         TEXT   NOT NULL
);

CREATE TABLE IF NOT EXISTS bookings (
  id          SERIAL PRIMARY KEY,
  client_id   INTEGER     NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  staff_id    INTEGER     NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  service_id  INTEGER     NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  start_at    TIMESTAMPTZ NOT NULL,
  end_at      TIMESTAMPTZ NOT NULL,
  status      TEXT        NOT NULL DEFAULT 'pending'
              CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS bookings_staff_start_idx ON bookings (staff_id, start_at);
