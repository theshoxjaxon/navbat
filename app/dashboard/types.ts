// Response of GET /api/owner/dashboard (server/dashboard/queries.mjs).
export interface DashboardBooking {
  id: number;
  startAt: string;
  endAt: string;
  status: "pending" | "confirmed" | "completed" | "cancelled";
  clientName: string | null;
  clientPhone: string | null;
  businessId: number;
  businessName: string;
  serviceName: string;
  price: number;
  staffName: string;
}

export interface DailyRevenue {
  date: string;
  revenue: number;
  bookings: number;
}

export interface OwnerDashboard {
  businesses: { id: number; name: string }[];
  today: { count: number; bookings: DashboardBooking[] };
  weeklyRevenue: { weekStart: string | null; total: number; daily: DailyRevenue[] };
  topService: { id: number; name: string; businessName: string; bookingCount: number } | null;
  cancellation: { total: number; cancelled: number; rate: number };
}
