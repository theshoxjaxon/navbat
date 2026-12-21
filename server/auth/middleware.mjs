import jwt from "jsonwebtoken";

// Other modules: import { authRequired, requireRole } from "../auth/middleware.mjs";
// router.post("/x", authRequired, requireRole("owner", "admin"), handler) -> req.user = { id, role }
export function authRequired(req, res, next) {
  const [scheme, token] = (req.headers.authorization || "").split(" ");
  if (scheme !== "Bearer" || !token) return res.status(401).json({ error: "Token kerak" });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (payload.type !== "access") throw new Error("not an access token");
    req.user = { id: Number(payload.sub), role: payload.role };
    next();
  } catch {
    res.status(401).json({ error: "Token yaroqsiz yoki muddati o'tgan" });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: "Token kerak" });
    if (!roles.includes(req.user.role)) return res.status(403).json({ error: "Ruxsat yo'q" });
    next();
  };
}
