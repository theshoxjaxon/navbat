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
