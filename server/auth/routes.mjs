import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { pool } from "../db.mjs";
import { authRequired, requireRole } from "./middleware.mjs";
import { checkPassword } from "../../lib/password-strength.mjs";

const PUBLIC_FIELDS = "id, full_name, phone, role, created_at";
const PHONE_RE = /^\+?\d{9,15}$/;
// admin is never self-assigned; promote via DB.
const SELF_ROLES = ["client", "owner"];

function issueTokens(user) {
  const sub = String(user.id);
  return {
    accessToken: jwt.sign({ sub, role: user.role, type: "access" }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || "15m",
    }),
    // shortcut: stateless refresh token, can't be revoked before expiry; store/rotate in DB if logout-everywhere is needed.
    refreshToken: jwt.sign({ sub, type: "refresh" }, process.env.JWT_REFRESH_SECRET, {
      expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
    }),
  };
}

const normalizePhone = (p) => (typeof p === "string" ? p.replace(/[\s-]/g, "") : "");

export const authRouter = Router();

authRouter.post("/register", async (req, res) => {
  const { full_name, password, role = "client" } = req.body ?? {};
  const phone = normalizePhone(req.body?.phone);
  const name = typeof full_name === "string" ? full_name.trim() : "";
  const errors = {};
  if (name.length < 2 || name.length > 100) errors.full_name = "2-100 belgi bo'lishi kerak";
  if (!PHONE_RE.test(phone)) errors.phone = "Telefon formati: +998901234567";
  const strength = checkPassword(password);
  // bcrypt only uses the first 72 bytes.
  if (typeof password === "string" && Buffer.byteLength(password) > 72) errors.password = "Parol 72 baytdan oshmasin";
  else if (strength.level !== "strong") errors.password = strength.thrown || strength.hint;
  if (!SELF_ROLES.includes(role)) errors.role = "Rol: client yoki owner";
  if (Object.keys(errors).length) return res.status(400).json({ error: "Validatsiya xatosi", errors });

  try {
    const hash = await bcrypt.hash(password, 10);
    const { rows } = await pool.query(
      `INSERT INTO users (full_name, phone, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING ${PUBLIC_FIELDS}`,
      [name, phone, hash, role],
    );
    res.status(201).json({ user: rows[0], ...issueTokens(rows[0]) });
  } catch (err) {
    if (err.code === "23505") return res.status(409).json({ error: "Bu telefon raqam band" });
    throw err;
  }
});

authRouter.post("/login", async (req, res) => {
  const phone = normalizePhone(req.body?.phone);
  const password = req.body?.password;
  if (!phone || typeof password !== "string")
    return res.status(400).json({ error: "phone va password kerak" });

  const { rows } = await pool.query(`SELECT ${PUBLIC_FIELDS}, password_hash FROM users WHERE phone = $1`, [phone]);
  const found = rows[0];
  if (!found || !(await bcrypt.compare(password, found.password_hash)))
    return res.status(401).json({ error: "Telefon yoki parol noto'g'ri" });

  delete found.password_hash;
  res.json({ user: found, ...issueTokens(found) });
});

authRouter.post("/refresh", async (req, res) => {
  let payload;
  try {
    payload = jwt.verify(req.body?.refreshToken ?? "", process.env.JWT_REFRESH_SECRET);
    if (payload.type !== "refresh") throw new Error("not a refresh token");
  } catch {
    return res.status(401).json({ error: "Refresh token yaroqsiz" });
  }
  // Re-read the user so a deleted user or changed role is picked up.
  const { rows } = await pool.query(`SELECT ${PUBLIC_FIELDS} FROM users WHERE id = $1`, [payload.sub]);
  if (!rows[0]) return res.status(401).json({ error: "Foydalanuvchi topilmadi" });
  res.json({ user: rows[0], ...issueTokens(rows[0]) });
});

authRouter.get("/me", authRequired, async (req, res) => {
  const { rows } = await pool.query(`SELECT ${PUBLIC_FIELDS} FROM users WHERE id = $1`, [req.user.id]);
  if (!rows[0]) return res.status(401).json({ error: "Foydalanuvchi topilmadi" });
  res.json({ user: rows[0] });
});

// Admin-only user list; also the reference usage of requireRole.
authRouter.get("/users", authRequired, requireRole("admin"), async (_req, res) => {
  const { rows } = await pool.query(`SELECT ${PUBLIC_FIELDS} FROM users ORDER BY id`);
  res.json({ users: rows });
});
