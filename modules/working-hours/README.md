# Module 5 - Ish jadvali

Isolated implementation for the `feature/working-hours` branch.

## API

Use the Express server:

```powershell
Copy-Item .env.example .env
npm install
npm run working-hours
```

- `PUT /api/staff/:staffId/working-hours`
- `GET /api/staff/:staffId/working-hours`
- `POST /api/staff/:staffId/days-off`

Set `WORKING_HOURS_AUTH_REQUIRED=false` only for local development. Production should use a JWT bearer token and `JWT_SECRET`.

## Files

- SQL migration: `migrations/001_create_working_hours.sql`
- Express API: `server.js`
- React/Next UI: `../../app/working-hours/page.tsx`
- Postman collection: `postman/navbat-working-hours.postman_collection.json`
