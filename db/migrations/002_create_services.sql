-- Modul: biznes xizmatlari (services)
CREATE TABLE IF NOT EXISTS services (
  id            BIGSERIAL PRIMARY KEY,
  business_id   BIGINT     NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name          TEXT       NOT NULL,
  price         NUMERIC(12, 2) NOT NULL CHECK (price > 0),
  duration_min  INTEGER    NOT NULL CHECK (duration_min > 0 AND duration_min % 15 = 0),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS services_business_id_idx ON services (business_id);
