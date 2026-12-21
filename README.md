This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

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
- Access token 15 daqiqa, refresh token 7 kun (`JWT_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN`).
- Postman: `docs/postman/auth.json`.

### Boshqa modullarda himoya

```js
import { authRequired, requireRole } from "../auth/middleware.mjs";

router.get("/my-bookings", authRequired, handler);                        // 401 tokensiz
router.post("/services", authRequired, requireRole("owner", "admin"), h); // 403 boshqa rol
// handler ichida: req.user = { id, role }
```
