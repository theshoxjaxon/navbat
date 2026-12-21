# Navbat

Navbat helps people find businesses, book a time with a staff member, and manage bookings.

## Quick start (everything)

```bash
npm install
cp .env.example .env && cp .env.example .env.local   # fill DATABASE_URL + the two JWT secrets
npm run migrate        # businesses, services, users, staff, bookings, working hours, telegram
npm run db:seed        # optional, local only: demo businesses + bookings (wipes tables!)
npm run server         # Express API   -> http://localhost:4000
npm run dev            # Next.js app   -> http://localhost:3000 (3001 if 3000 is busy; set CORS_ORIGIN to match)
npm run test:server    # needs a migrated + freshly seeded DB
```

Demo logins after `npm run db:seed` (password `parol123`): owner `+998901110001`, client `+998901110003`.

| Page | Who | What |
|---|---|---|
| `/` | everyone | search businesses → `/business/:id` |
| `/book?business=ID` | client (login) | pick service, staff, date, free slot → booking |
| `/bookings` | client | my bookings, cancel |
| `/owner` | owner/admin | businesses, staff, services, confirm/complete/cancel bookings |
| `/working-hours` | owner/admin | weekly hours + days off per staff member |
| `/dashboard` | owner | today's bookings, weekly revenue, top service |
| `/clinic` | everyone | dental clinic reviews page |

`backend/` is a standalone NestJS staff-slots service from an earlier PR. The app no longer uses it:
slot generation now lives in `server/bookings/slots.mjs` on the shared Postgres schema.

## Business search

Navbat helps people find businesses by name, category, and district.

## Local setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local` and set `DATABASE_URL` to your PostgreSQL connection string.
3. Apply the database migration:

   ```powershell
   psql "postgresql://postgres:password@localhost:5432/navbat" -f db/migrations/001_create_businesses.sql
   ```

   The database user must be allowed to enable the PostgreSQL `pg_trgm` extension.
4. Add business records to the `businesses` table.
5. Start the app with `npm run dev`.

## Business search API

`GET /api/businesses?q=&category=&district=&sort=rating&page=1&limit=10`

- `q` searches business names, descriptions, and addresses with `ILIKE`.
- `category` and `district` are case-insensitive exact-match filters.
- `sort` accepts `rating`, `name`, or `newest`.
- `page` starts at 1; `limit` defaults to 10 and is capped at 50.
- The response shape is `{ "data": [], "total": 0, "page": 1 }`.

The migration adds trigram indexes for text search and indexes for category,
district, rating, and creation date.

## Auth (autentifikatsiya va rollar)

Backend: Express + PostgreSQL + JWT (`server/`). Frontend: Next.js sahifalari `/login`, `/register`, `/profile`.

### Ishga tushirish

```bash
cp .env.example .env        # DATABASE_URL, JWT_SECRET, JWT_REFRESH_SECRET ni to'ldiring
npm install
npm run migrate             # users jadvalini yaratadi
npm run server              # API: http://localhost:4000
npm run dev                 # Frontend: http://localhost:3000
npm run test:server         # integratsiya testi (migratsiya qilingan DB kerak)
```

### Endpointlar

| Method | URL | Body | Javob |
|---|---|---|---|
| POST | `/api/auth/register` | `{ full_name, phone, password, role? }` | `201` user + tokenlar · `400` validatsiya · `409` telefon band |
| POST | `/api/auth/login` | `{ phone, password }` | `200` user + `accessToken` + `refreshToken` · `401` noto'g'ri |
| GET | `/api/auth/me` | `Authorization: Bearer <accessToken>` | `200` user · `401` tokensiz |
| POST | `/api/auth/refresh` | `{ refreshToken }` | `200` yangi tokenlar · `401` yaroqsiz |
| GET | `/api/auth/users` | admin token | `200` ro'yxat · `403` admin emas |

- Rollar: `client` (default), `owner`, `admin`. Ro'yxatdan o'tishda faqat `client`/`owner` tanlanadi; `admin` faqat DB orqali beriladi:
  `UPDATE users SET role = 'admin' WHERE phone = '+998...';`
- Parol qoidasi (`lib/password-strength.mjs`, frontend va backend bir xil): kuchli = oddiy pattern emas **va** 15+ belgi yoki 3+ so'z. Zaif parol → `400`, `errors.password` da xabar.
- Access token 15 daqiqa, refresh token 7 kun (`JWT_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN`).
- Postman: `docs/postman/auth.json`.

### Boshqa modullarda himoya

```js
import { authRequired, requireRole } from "../auth/middleware.mjs";

router.get("/my-bookings", authRequired, handler);                        // 401 tokensiz
router.post("/services", authRequired, requireRole("owner", "admin"), h); // 403 boshqa rol
// handler ichida: req.user = { id, role }
```

## Telegram bildirishnomalar (modul 11)

`server/telegram/`. `.env` ga qo'shing (token faqat `.env` da):

```
TELEGRAM_BOT_TOKEN=          # BotFather; bo'sh bo'lsa xabarlar konsolga chiqadi
TELEGRAM_BOT_USERNAME=       # ixtiyoriy
WEBHOOK_URL=                 # hostingda; bo'sh bo'lsa long polling
TELEGRAM_WEBHOOK_SECRET=
REMINDER_MINUTES_BEFORE=60
```

1. Foydalanuvchi `/profile` → "Telegram'ni ulash" → kod oladi → botga `/start KOD` → `chat_id` saqlanadi.
2. Yangi / bekor qilingan bron haqida biznes egasiga xabar. Bron moduli chaqiradi:
   ```js
   import { notifyBookingCreated, notifyBookingCancelled } from "../telegram/index.mjs";
   await notifyBookingCreated(booking.id);
   await notifyBookingCancelled(booking.id, "client"); // yoki "owner"
   ```
3. `node-cron` har daqiqada: bron boshlanishidan 1 soat oldin mijozga eslatma (bir marta).

| Method | URL | Javob |
|---|---|---|
| POST | `/api/telegram/link-code` | `201` `{ code, deepLink, expiresAt }` |
| GET | `/api/telegram/status` | `{ linked, botUsername }` |
| DELETE | `/api/telegram/link` | `200` uzildi · `404` ulanmagan |
| POST | `/api/telegram/test` | test xabar · `409` ulanmagan |
| POST | `/api/telegram/webhook` | Telegram uchun (`x-telegram-bot-api-secret-token`) |

Hammasi (webhook'dan tashqari) `Authorization: Bearer <accessToken>` talab qiladi.

## Dashboard (biznes egasi)

`GET /api/owner/dashboard` (Express, `server/dashboard/`) va `/dashboard` sahifasi.

Himoya: `authRequired` + `requireRole("owner")`. Faqat shu egaga tegishli biznes(lar) bo'yicha hisoblanadi (`businesses.owner_id`; bron biznesga `staff.business_id` orqali bog'lanadi, Telegram moduli bilan bir xil).

| Holat | Qachon |
| ----- | ------ |
| `200` | Statistika |
| `401` | Token yo'q / yaroqsiz |
| `403` | Rol `owner` emas |
| `404` | Egasining biznesi yo'q |

Javob: `businesses`, `today { count, bookings[] }`, `weeklyRevenue { weekStart, total, daily[7] }` (joriy hafta Du–Ya, `cancelled`siz, `SUM(services.price)`), `topService` (`COUNT` bo'yicha, barcha vaqt), `cancellation { total, cancelled, rate }` (foiz, barcha vaqt). "Bugun"/"shu hafta" `APP_TIMEZONE` (standart `Asia/Tashkent`) bo'yicha.

### Lokal ishga tushirish

`.env` da `DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `NEXT_PUBLIC_API_URL` bo'lishi kerak (ixtiyoriy: `APP_TIMEZONE`).

```bash
npm run migrate      # users, telegram
npm run db:seed      # FAQAT LOKAL: db/migrations + db/dev/schema.sql + db/dev/seed.sql
npm run server       # API :4000
npm run dev          # http://localhost:3000/dashboard  (+998901110001 / parol123 bilan kiring)
npm run test:server  # dashboard integratsion testi ham shu yerda
```

`db/dev/` faqat lokal test uchun: bron/xizmat/usta modullarining migrationlari hali yo'qligi sababli minimal `services`, `staff`, `bookings` jadvallari va `businesses.owner_id` ustuni qo'shiladi (`IF NOT EXISTS`). Seed jadvallarni tozalaydi va `localhost` dan boshqa bazaga ulanmaydi.

Seed foydalanuvchilari (parol `parol123`): `+998901110001` egasi (2 biznes), `+998901110002` biznesi yo'q egasi (404), `+998901110003` mijoz (403), `+998901110004` boshqa egasi.

Postman: `docs/postman/dashboard.json`.
