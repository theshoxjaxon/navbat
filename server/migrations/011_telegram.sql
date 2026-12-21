-- Modul 11: Telegram bildirishnomalar

-- Foydalanuvchi <-> Telegram chat. Sayt bir martalik kod beradi ->
-- foydalanuvchi botga /start <kod> yuboradi -> chat_id shu yerga yoziladi.
CREATE TABLE IF NOT EXISTS telegram_links (
  id              SERIAL PRIMARY KEY,
  user_id         INTEGER     NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  link_code       VARCHAR(16) UNIQUE,          -- bir martalik kod (ishlatilgach NULL)
  code_expires_at TIMESTAMPTZ,                 -- 15 daqiqa amal qiladi
  chat_id         BIGINT,                      -- NULL = ulanmagan
  linked_at       TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_telegram_links_chat_id ON telegram_links (chat_id);

-- Qaysi bronga eslatma ketgani: bitta bronga ikki marta yuborilmaydi.
-- shortcut: bookings jadvali hali yo'q, shuning uchun FK yo'q; bron moduli qo'shilgach REFERENCES bookings(id) ON DELETE CASCADE qo'shing.
CREATE TABLE IF NOT EXISTS booking_reminders (
  booking_id INTEGER     PRIMARY KEY,
  sent_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
