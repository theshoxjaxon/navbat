CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  full_name     VARCHAR(100) NOT NULL,
  phone         VARCHAR(20)  NOT NULL UNIQUE,
  password_hash TEXT         NOT NULL,
  role          VARCHAR(10)  NOT NULL DEFAULT 'client'
                CHECK (role IN ('client', 'owner', 'admin')),
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);
