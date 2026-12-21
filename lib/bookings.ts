const supabaseUrl = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

export type BookingStatus = "pending" | "confirmed" | "cancelled" | "completed";

export type BookingInput = {
  client_id: string;
  staff_id: string;
  service_id: string;
  start_at: string;
  end_at: string;
};

export function isUuid(value: unknown): value is string {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function isBookingInput(value: unknown): value is BookingInput {
  if (!value || typeof value !== "object") return false;
  const booking = value as Record<string, unknown>;
  if (![booking.client_id, booking.staff_id, booking.service_id].every(isUuid)) return false;
  if (typeof booking.start_at !== "string" || typeof booking.end_at !== "string") return false;
  const start = Date.parse(booking.start_at);
  const end = Date.parse(booking.end_at);
  return Number.isFinite(start) && Number.isFinite(end) && end > start;
}

export async function bookingsRequest(path: string, init: RequestInit = {}) {
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Booking storage is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  }

  return fetch(`${supabaseUrl.replace(/\/$/, "")}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      "Content-Type": "application/json",
      ...(init.body ? { Prefer: "return=representation" } : {}),
      ...init.headers,
    },
    cache: "no-store",
  });
}

export async function responseError(response: Response) {
  const body = await response.json().catch(() => null) as { code?: string; message?: string } | null;
  if (response.status === 409 || body?.code === "23P01") {
    return Response.json({ error: "Bu xodimda tanlangan vaqt band." }, { status: 409 });
  }
  console.error("Bookings database request failed", response.status, body?.code);
  return Response.json({ error: "Bron ma'lumotini saqlashda xatolik yuz berdi." }, { status: 500 });
}

export function isBusinessOwner(request: Request) {
  const expected = process.env.BUSINESS_OWNER_TOKEN;
  return Boolean(expected) && request.headers.get("x-business-owner-token") === expected;
}
