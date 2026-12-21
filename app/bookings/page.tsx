"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { formatWhen } from "@/lib/format";
import { ApiError, authFetch } from "@/lib/auth";

type Booking = {
  id: number; start_at: string; end_at: string; status: string;
  service_name: string; price: number; staff_name: string; business_id: string; business_name: string; business_address: string | null;
};

const STATUS_LABEL: Record<string, string> = {
  pending: "Kutilmoqda", confirmed: "Tasdiqlangan", completed: "Yakunlangan", cancelled: "Bekor qilingan",
};


export default function BookingsPage() {
  const router = useRouter();
  const [rows, setRows] = useState<Booking[] | null>(null);
  const [error, setError] = useState("");

  const fail = useCallback((err: unknown) => {
    if (err instanceof ApiError && err.status === 401) router.replace("/login");
    else setError(err instanceof Error ? err.message : "Yuklab bo‘lmadi");
  }, [router]);
  const load = useCallback(() => authFetch<Booking[]>("/api/bookings/my").then(setRows, fail), [fail]);

  useEffect(() => {
    authFetch<Booking[]>("/api/bookings/my").then(setRows, fail);
  }, [fail]);

  async function cancel(id: number) {
    if (!confirm("Bronni bekor qilasizmi?")) return;
    try {
      await authFetch(`/api/bookings/${id}/cancel`, { method: "PATCH" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bekor qilib bo‘lmadi");
    }
  }

  return (
    <main className="app-page">
      <h1>Bronlarim</h1>
      <p className="lead">Yaqinlashayotgan va o‘tgan tashriflaringiz.</p>
      {error && <p className="notice notice-err" role="alert">{error}</p>}
      <div className="panel">
        {rows === null ? <p className="empty">Yuklanmoqda…</p> : rows.length === 0 ? (
          <p className="empty">Hozircha bron yo‘q. <Link href="/book"><u>Birinchi vaqtingizni tanlang</u></Link>.</p>
        ) : (
          <div className="row-list">
            {rows.map((b) => (
              <div className="row-item" key={b.id}>
                <div className="row-main">
                  <strong>{b.service_name} · {b.business_name}</strong>
                  <small>{formatWhen(b.start_at)} · usta {b.staff_name} · {b.price.toLocaleString("en-US").replace(/,/g, " ")} so‘m</small>
                </div>
                <div className="row-actions">
                  <span className={`badge badge-${b.status}`}>{STATUS_LABEL[b.status] ?? b.status}</span>
                  {["pending", "confirmed"].includes(b.status) && new Date(b.start_at) > new Date() && (
                    <button className="btn btn-danger btn-sm" onClick={() => void cancel(b.id)}>Bekor qilish</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
