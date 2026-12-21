-- Booking core: owners, staff, bookings. Promoted from db/dev/schema.sql so every module shares one schema.
-- Requires db/migrations (businesses, services) — `npm run migrate` applies those first.
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE businesses ADD COLUMN IF NOT EXISTS owner_id INTEGER REFERENCES users(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS businesses_owner_id_idx ON businesses (owner_id);

CREATE TABLE IF NOT EXISTS staff (
  id           SERIAL PRIMARY KEY,
  business_id  BIGINT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name         TEXT   NOT NULL
);
CREATE INDEX IF NOT EXISTS staff_business_id_idx ON staff (business_id);

CREATE TABLE IF NOT EXISTS bookings (
  id          SERIAL PRIMARY KEY,
  client_id   INTEGER     NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  staff_id    INTEGER     NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  service_id  BIGINT      NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  start_at    TIMESTAMPTZ NOT NULL,
  end_at      TIMESTAMPTZ NOT NULL,
  status      TEXT        NOT NULL DEFAULT 'pending'
              CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT bookings_valid_time CHECK (end_at > start_at)
);
CREATE INDEX IF NOT EXISTS bookings_staff_start_idx ON bookings (staff_id, start_at);
CREATE INDEX IF NOT EXISTS bookings_client_start_idx ON bookings (client_id, start_at DESC);

-- Two live bookings for one staff member can never overlap, even under concurrent requests.
DO $$ BEGIN
  ALTER TABLE bookings ADD CONSTRAINT bookings_staff_no_overlap
    EXCLUDE USING gist (staff_id WITH =, tstzrange(start_at, end_at, '[)') WITH &&)
    WHERE (status IN ('pending', 'confirmed'));
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL; END $$;

-- Working hours / days off were created against users(id); staff are their own table now.
ALTER TABLE working_hours DROP CONSTRAINT IF EXISTS working_hours_staff_id_fkey;
ALTER TABLE days_off DROP CONSTRAINT IF EXISTS days_off_staff_id_fkey;
DO $$ BEGIN
  ALTER TABLE working_hours ADD CONSTRAINT working_hours_staff_id_fkey FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE;
  ALTER TABLE days_off ADD CONSTRAINT days_off_staff_id_fkey FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
