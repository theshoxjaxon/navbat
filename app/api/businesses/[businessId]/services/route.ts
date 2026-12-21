import { getPool } from "@/lib/db";
import { denyUnlessOwner } from "@/lib/server-auth";

type ServiceRow = {
  id: string;
  business_id: string;
  name: string;
  price: number;
  duration_min: number;
  created_at: string;
};

function validateService(body: unknown) {
  const { name, price, duration_min } = (body ?? {}) as Record<string, unknown>;
  const errors: Record<string, string> = {};
  if (typeof name !== "string" || name.trim().length === 0)
    errors.name = "Xizmat nomi kiriting.";
  if (typeof price !== "number" || !Number.isFinite(price) || price <= 0)
    errors.price = "Narx 0 dan katta bo‘lishi kerak.";
  if (
    typeof duration_min !== "number" ||
    !Number.isInteger(duration_min) ||
    duration_min <= 0 ||
    duration_min % 15 !== 0
  )
    errors.duration_min = "Davomiylik 15 daqiqaga karrali bo‘lishi kerak (15, 30, 45…).";
  if (Object.keys(errors).length)
    return { error: "Validatsiya xatosi", errors, status: 400 };
  return null;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ businessId: string }> },
) {
  const { businessId } = await params;
  if (!/^\d+$/.test(businessId)) {
    return Response.json({ error: "Biznes ID noto‘g‘ri." }, { status: 400 });
  }
  try {
    const pool = getPool();
    const { rows } = await pool.query<ServiceRow>(
      `SELECT id::text AS id, business_id::text AS business_id, name, price::float8 AS price, duration_min, created_at
       FROM services
       WHERE business_id = $1
       ORDER BY id ASC`,
      [businessId],
    );
    return Response.json({ data: rows });
  } catch (error) {
    console.error("GET /api/businesses/:id/services failed:", error);
    return Response.json(
      { error: "Xizmatlarni yuklashda server xatoligi yuz berdi." },
      { status: 500 },
    );
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ businessId: string }> },
) {
  const { businessId } = await params;
  if (!/^\d+$/.test(businessId)) {
    return Response.json({ error: "Biznes ID noto‘g‘ri." }, { status: 400 });
  }
  const denied = await denyUnlessOwner(request, businessId);
  if (denied) return denied;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON telasi kerak." }, { status: 400 });
  }
  const validation = validateService(body);
  if (validation) {
    return Response.json(
      { error: validation.error, errors: validation.errors },
      { status: validation.status },
    );
  }
  const { name, price, duration_min } = body as Record<string, unknown>;
  try {
    const pool = getPool();
    const { rows } = await pool.query<ServiceRow>(
      `INSERT INTO services (business_id, name, price, duration_min)
       VALUES ($1, $2, $3, $4)
       RETURNING id::text AS id, business_id::text AS business_id, name, price::float8 AS price, duration_min, created_at`,
      [businessId, name, price, duration_min],
    );
    return Response.json(rows[0], { status: 201 });
  } catch (error) {
    console.error("POST /api/businesses/:id/services failed:", error);
    return Response.json(
      { error: "Xizmat qo‘shishda server xatoligi yuz berdi." },
      { status: 500 },
    );
  }
}
