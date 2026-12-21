import { bookingsRequest, isBookingInput, responseError } from "@/lib/bookings";

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  if (!isBookingInput(body)) {
    return Response.json({ error: "client_id, staff_id, service_id va to'g'ri start_at/end_at yuboring." }, { status: 400 });
  }

  try {
    const response = await bookingsRequest("bookings", {
      method: "POST",
      body: JSON.stringify({ ...body, status: "pending" }),
    });
    if (!response.ok) return responseError(response);
    return Response.json(await response.json(), { status: 201 });
  } catch (error) {
    console.error("Booking creation failed", error);
    return Response.json({ error: "Bron xizmati hozircha mavjud emas." }, { status: 503 });
  }
}
