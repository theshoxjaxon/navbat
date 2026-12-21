CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE IF NOT EXISTS businesses (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT,
  district TEXT,
  description TEXT,
  address TEXT,
  rating DOUBLE PRECISION CHECK (rating IS NULL OR rating BETWEEN 0 AND 5),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS businesses_name_trgm_idx
  ON businesses USING GIN (name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS businesses_description_trgm_idx
  ON businesses USING GIN (description gin_trgm_ops);

CREATE INDEX IF NOT EXISTS businesses_address_trgm_idx
  ON businesses USING GIN (address gin_trgm_ops);

CREATE INDEX IF NOT EXISTS businesses_category_lower_idx
  ON businesses (LOWER(category));

CREATE INDEX IF NOT EXISTS businesses_district_lower_idx
  ON businesses (LOWER(district));

CREATE INDEX IF NOT EXISTS businesses_rating_idx
  ON businesses (rating DESC NULLS LAST);

CREATE INDEX IF NOT EXISTS businesses_created_at_idx
  ON businesses (created_at DESC);
