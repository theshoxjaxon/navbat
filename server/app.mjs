import express from "express";
import { authRouter } from "./auth/routes.mjs";
import { workingHoursRouter } from "./working-hours/routes.mjs";
import { telegramRouter } from "./telegram/index.mjs";
import { dashboardRouter } from "./dashboard/routes.mjs";
import { bookingsRouter, ownerRouter } from "./bookings/routes.mjs";

for (const key of ["DATABASE_URL", "JWT_SECRET", "JWT_REFRESH_SECRET"])
  if (!process.env[key]) throw new Error(`${key} is not set (see .env.example)`);

export const app = express();

const origin = process.env.CORS_ORIGIN || "http://localhost:3000";
app.use((req, res, next) => {
  res.set({
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  });
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});
app.use(express.json());

app.use("/api/auth", authRouter);
app.use("/api", workingHoursRouter);
app.use("/api/telegram", telegramRouter);
app.use("/api/owner", dashboardRouter);
app.use("/api/owner", ownerRouter);
app.use("/api", bookingsRouter);

app.use((req, res) => res.status(404).json({ error: "Topilmadi" }));
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err, req, res, next) => {
  if (err.status && err.status < 500) return res.status(err.status).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: "Server xatosi" });
});
