import { bookingsRequest, isBusinessOwner, isUuid, responseError, type BookingStatus } from "@/lib/bookings";

const allowedStatuses: BookingStatus[] = ["pending", "confirmed", "cancelled", "completed"];

export async function PATCH(request: Request, context: RouteContext<"/api/bookings/[id]/status">) {
  if (!isBusinessOwner(request)) {
    return Response.json({ error: "Bu amal faqat biznes egasi uchun." }, { status: 403 });
  }
  const { id } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  const status = body && typeof body === "object" ? (body as Record<string, unknown>).status : null;
  if (!isUuid(id) || typeof status !== "string" || !allowedStatuses.includes(status as BookingStatus)) {
    return Response.json({ error: "To'g'ri booking id va status yuboring." }, { status: 400 });
  }

  try {
    const query = new URLSearchParams({ id: `eq.${id}`, select: "id,client_id,staff_id,service_id,start_at,end_at,status" });
    const response = await bookingsRequest(`bookings?${query}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    if (!response.ok) return responseError(response);
    const rows = await response.json() as unknown[];
    if (!rows.length) return Response.json({ error: "Bron topilmadi." }, { status: 404 });
    return Response.json(rows[0]);
  } catch (error) {
    console.error("Booking status update failed", error);
    return Response.json({ error: "Bron xizmati hozircha mavjud emas." }, { status: 503 });
  }
}
