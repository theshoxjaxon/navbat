import { bookingsRequest, isUuid } from "@/lib/bookings";

export async function PATCH(request: Request, context: RouteContext<"/api/bookings/[id]/cancel">) {
  const { id } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  const clientId = body && typeof body === "object" ? (body as Record<string, unknown>).client_id : null;
  if (!isUuid(id) || !isUuid(clientId)) {
    return Response.json({ error: "To'g'ri booking id va client_id yuboring." }, { status: 400 });
  }

  try {
    const query = new URLSearchParams({
      id: `eq.${id}`,
      client_id: `eq.${clientId}`,
      status: "in.(pending,confirmed)",
      start_at: `gt.${new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString()}`,
      select: "id,client_id,staff_id,service_id,start_at,end_at,status",
    });
    const response = await bookingsRequest(`bookings?${query}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "cancelled" }),
    });
    if (!response.ok) return Response.json({ error: "Bronni bekor qilib bo'lmadi." }, { status: 500 });
    const rows = await response.json() as unknown[];
    if (!rows.length) {
      return Response.json({ error: "Bron topilmadi yoki boshlanishiga 2 soatdan kam qoldi." }, { status: 409 });
    }
    return Response.json(rows[0]);
  } catch (error) {
    console.error("Booking cancellation failed", error);
    return Response.json({ error: "Bron xizmati hozircha mavjud emas." }, { status: 503 });
  }
}
