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
  { params }: { params: Promise<{ businessId: string; serviceId: string }> },
) {
  const { businessId, serviceId } = await params;
  if (!/^\d+$/.test(businessId) || !/^\d+$/.test(serviceId)) {
    return Response.json({ error: "ID noto‘g‘ri." }, { status: 400 });
  }
  try {
    const pool = getPool();
    const { rows } = await pool.query<ServiceRow>(
      `SELECT id::text AS id, business_id::text AS business_id, name, price::float8 AS price, duration_min, created_at
       FROM services
       WHERE id = $1 AND business_id = $2`,
      [serviceId, businessId],
    );
    if (!rows[0]) {
      return Response.json({ error: "Xizmat topilmadi." }, { status: 404 });
    }
    return Response.json(rows[0]);
  } catch (error) {
    console.error("GET /api/businesses/:id/services/:serviceId failed:", error);
    return Response.json(
      { error: "Xizmatni yuklashda server xatoligi yuz berdi." },
      { status: 500 },
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ businessId: string; serviceId: string }> },
) {
  const { businessId, serviceId } = await params;
  if (!/^\d+$/.test(businessId) || !/^\d+$/.test(serviceId)) {
    return Response.json({ error: "ID noto‘g‘ri." }, { status: 400 });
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
      `UPDATE services
       SET name = $1, price = $2, duration_min = $3
       WHERE id = $4 AND business_id = $5
       RETURNING id::text AS id, business_id::text AS business_id, name, price::float8 AS price, duration_min, created_at`,
      [name, price, duration_min, serviceId, businessId],
    );
    if (!rows[0]) {
      return Response.json({ error: "Xizmat topilmadi." }, { status: 404 });
    }
    return Response.json(rows[0]);
  } catch (error) {
    console.error("PUT /api/businesses/:id/services/:serviceId failed:", error);
    return Response.json(
      { error: "Xizmatni yangilashda server xatoligi yuz berdi." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ businessId: string; serviceId: string }> },
) {
  const { businessId, serviceId } = await params;
  if (!/^\d+$/.test(businessId) || !/^\d+$/.test(serviceId)) {
    return Response.json({ error: "ID noto‘g‘ri." }, { status: 400 });
  }
  const denied = await denyUnlessOwner(request, businessId);
  if (denied) return denied;
  try {
    const pool = getPool();
    const { rowCount } = await pool.query(
      `DELETE FROM services WHERE id = $1 AND business_id = $2`,
      [serviceId, businessId],
    );
    if (!rowCount) {
      return Response.json({ error: "Xizmat topilmadi." }, { status: 404 });
    }
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error("DELETE /api/businesses/:id/services/:serviceId failed:", error);
    return Response.json(
      { error: "Xizmatni o‘chirishda server xatoligi yuz berdi." },
      { status: 500 },
    );
  }
}
