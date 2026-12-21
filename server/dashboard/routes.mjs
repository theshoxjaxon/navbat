// Biznes dashboard: GET /api/owner/dashboard (faqat owner).
import { Router } from "express";
import { pool } from "../db.mjs";
import { authRequired, requireRole } from "../auth/middleware.mjs";
import { getOwnerDashboard } from "./queries.mjs";

const timezone = process.env.APP_TIMEZONE || "Asia/Tashkent";

export const dashboardRouter = Router();

// 401 without/invalid token, 403 for non-owners, 404 when the owner has no business.
dashboardRouter.get("/dashboard", authRequired, requireRole("owner"), async (req, res) => {
  const data = await getOwnerDashboard(pool, req.user.id, timezone);
  if (!data) return res.status(404).json({ error: "Biznes topilmadi" });
  res.set("Cache-Control", "no-store").json(data);
});
