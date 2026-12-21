"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError, authFetch } from "@/lib/auth";
import type { OwnerDashboard } from "./types";
import WeeklyRevenueChart from "./WeeklyRevenueChart";

type State =
  | { kind: "loading" }
  | { kind: "error"; status: number; message: string }
  | { kind: "ready"; data: OwnerDashboard };

const ERROR_TEXT: Record<number, string> = {
  401: "Dashboardni ko'rish uchun tizimga kiring.",
  403: "Bu sahifa faqat biznes egalari uchun.",
  404: "Sizga tegishli biznes topilmadi.",
};

const STATUS_LABEL: Record<string, { text: string; className: string }> = {
  pending: { text: "Kutilmoqda", className: "bg-amber-100 text-amber-900" },
  confirmed: { text: "Tasdiqlangan", className: "bg-blue-100 text-blue-900" },
  completed: { text: "Bajarilgan", className: "bg-green-100 text-green-900" },
  cancelled: { text: "Bekor qilingan", className: "bg-red-100 text-red-900" },
};

const formatSum = (n: number) => `${new Intl.NumberFormat("ru-RU").format(n)} so'm`;
const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });

export default function DashboardClient() {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    authFetch<OwnerDashboard>("/api/owner/dashboard").then(
      (data) => setState({ kind: "ready", data }),
      (err) => {
        const status = err instanceof ApiError ? err.status : 0;
        setState({
          kind: "error",
          status,
          message: ERROR_TEXT[status] ?? (status ? err.message : "Serverga ulanib bo'lmadi."),
        });
      },
    );
  }, []);

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Biznes dashboard</h1>
        {state.kind === "ready" && (
          <p className="mt-1 text-sm text-zinc-600">{state.data.businesses.map((b) => b.name).join(" · ")}</p>
        )}
      </header>

      {state.kind === "loading" && <p className="text-zinc-600">Yuklanmoqda...</p>}

      {state.kind === "error" && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-900">
          {state.message}
          {state.status === 401 && (
            <Link href="/login" className="ml-2 font-medium underline">
              Kirish
            </Link>
          )}
        </div>
      )}

      {state.kind === "ready" && <DashboardView data={state.data} />}
    </main>
  );
}

function StatCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-5">
      <p className="text-sm text-zinc-600">{label}</p>
      <p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-zinc-500">{hint}</p>}
    </div>
  );
}

function DashboardView({ data }: { data: OwnerDashboard }) {
  const { today, weeklyRevenue, topService, cancellation } = data;

  return (
    <div className="flex flex-col gap-6">
      <section aria-label="Statistika" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Bugungi bronlar" value={String(today.count)} />
        <StatCard label="Haftalik daromad" value={formatSum(weeklyRevenue.total)} hint="Shu hafta, bekor qilinganlarsiz" />
        <StatCard
          label="Eng mashhur xizmat"
          value={topService?.name ?? "—"}
          hint={topService ? `${topService.bookingCount} ta bron · ${topService.businessName}` : "Hali bron yo'q"}
        />
        <StatCard
          label="Bekor qilinganlar"
          value={`${cancellation.rate}%`}
          hint={`${cancellation.cancelled} / ${cancellation.total} ta bron`}
        />
      </section>

      <section className="rounded-xl border border-zinc-200 bg-white p-5">
        <h2 className="mb-4 text-lg font-medium">Haftalik daromad</h2>
        <WeeklyRevenueChart daily={weeklyRevenue.daily} />
      </section>

      <section className="rounded-xl border border-zinc-200 bg-white p-5">
        <h2 className="mb-4 text-lg font-medium">Bugungi bronlar</h2>
        {today.bookings.length === 0 ? (
          <p className="text-zinc-600">Bugun bron yo&apos;q.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 text-zinc-600">
                <tr>
                  <th className="py-2 pr-4 font-medium">Vaqt</th>
                  <th className="py-2 pr-4 font-medium">Mijoz</th>
                  <th className="py-2 pr-4 font-medium">Xizmat</th>
                  <th className="py-2 pr-4 font-medium">Usta</th>
                  <th className="py-2 pr-4 font-medium">Filial</th>
                  <th className="py-2 pr-4 text-right font-medium">Narx</th>
                  <th className="py-2 font-medium">Holat</th>
                </tr>
              </thead>
              <tbody>
                {today.bookings.map((b) => {
                  const status = STATUS_LABEL[b.status];
                  return (
                    <tr key={b.id} className="border-b border-zinc-100 last:border-0">
                      <td className="py-2 pr-4 tabular-nums">
                        {formatTime(b.startAt)}–{formatTime(b.endAt)}
                      </td>
                      <td className="py-2 pr-4">
                        {b.clientName ?? "—"}
                        {b.clientPhone && <span className="block text-xs text-zinc-500">{b.clientPhone}</span>}
                      </td>
                      <td className="py-2 pr-4">{b.serviceName}</td>
                      <td className="py-2 pr-4">{b.staffName}</td>
                      <td className="py-2 pr-4">{b.businessName}</td>
                      <td className="py-2 pr-4 text-right tabular-nums">{formatSum(b.price)}</td>
                      <td className="py-2">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${status?.className ?? ""}`}>
                          {status?.text ?? b.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
