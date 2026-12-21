CREATE TABLE IF NOT EXISTS working_hours (
  id BIGSERIAL PRIMARY KEY,
  staff_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  weekday SMALLINT NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  CONSTRAINT working_hours_valid_time CHECK (start_time < end_time),
  CONSTRAINT working_hours_unique_slot UNIQUE (staff_id, weekday, start_time, end_time)
);

CREATE TABLE IF NOT EXISTS days_off (
  id BIGSERIAL PRIMARY KEY,
  staff_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  CONSTRAINT days_off_unique_staff_date UNIQUE (staff_id, date)
);

CREATE INDEX IF NOT EXISTS idx_working_hours_staff_weekday
  ON working_hours (staff_id, weekday);

CREATE INDEX IF NOT EXISTS idx_days_off_staff_date
  ON days_off (staff_id, date);

CREATE OR REPLACE FUNCTION check_working_hours_overlap()
RETURNS TRIGGER AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM working_hours existing
    WHERE existing.staff_id = NEW.staff_id
      AND existing.weekday = NEW.weekday
      AND existing.id <> COALESCE(NEW.id, -1)
      AND existing.start_time < NEW.end_time
      AND NEW.start_time < existing.end_time
  ) THEN
    RAISE EXCEPTION 'Working hours overlap'
      USING ERRCODE = '23P01';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS working_hours_overlap_trigger ON working_hours;

CREATE TRIGGER working_hours_overlap_trigger
BEFORE INSERT OR UPDATE ON working_hours
FOR EACH ROW EXECUTE FUNCTION check_working_hours_overlap();
