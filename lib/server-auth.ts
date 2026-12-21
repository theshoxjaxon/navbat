import jwt from "jsonwebtoken";
import { getPool } from "@/lib/db";

/** null when the request carries a valid access token of the business's owner (or an admin); else the error Response to return. */
export async function denyUnlessOwner(request: Request, businessId: string): Promise<Response | null> {
  const [scheme, token] = (request.headers.get("authorization") ?? "").split(" ");
  if (scheme !== "Bearer" || !token) return Response.json({ error: "Token kerak" }, { status: 401 });

  let userId: number;
  let role: string;
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET ?? "") as jwt.JwtPayload;
    if (payload.type !== "access") throw new Error("not an access token");
    userId = Number(payload.sub);
    role = String(payload.role);
  } catch {
    return Response.json({ error: "Token yaroqsiz yoki muddati o‘tgan" }, { status: 401 });
  }
  if (role === "admin") return null;

  const { rows } = await getPool().query("SELECT 1 FROM businesses WHERE id = $1 AND owner_id = $2", [businessId, userId]);
  return rows.length ? null : Response.json({ error: "Bu sizning biznesingiz emas" }, { status: 403 });
}
