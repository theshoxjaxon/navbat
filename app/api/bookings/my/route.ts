import { bookingsRequest, isUuid } from "@/lib/bookings";

export async function GET(request: Request) {
  const clientId = new URL(request.url).searchParams.get("client_id");
  if (!isUuid(clientId)) {
    return Response.json({ error: "To'g'ri client_id yuboring." }, { status: 400 });
  }

  try {
    const query = new URLSearchParams({
      select: "id,client_id,staff_id,service_id,start_at,end_at,status",
      client_id: `eq.${clientId}`,
      order: "start_at.desc",
    });
    const response = await bookingsRequest(`bookings?${query}`);
    if (!response.ok) return Response.json({ error: "Bronlarni olishda xatolik yuz berdi." }, { status: 500 });
    return Response.json(await response.json());
  } catch (error) {
    console.error("Booking lookup failed", error);
    return Response.json({ error: "Bron xizmati hozircha mavjud emas." }, { status: 503 });
  }
}
