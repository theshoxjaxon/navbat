"use client";

import { BarElement, CategoryScale, Chart as ChartJS, LinearScale, Tooltip, type ChartOptions } from "chart.js";
import { Bar } from "react-chartjs-2";
import type { DailyRevenue } from "./types";

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip);

const DAY_NAMES = ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"]; // Mon..Sun
const sum = (n: number) => `${new Intl.NumberFormat("ru-RU").format(n)} so'm`;
const compact = (n: number) =>
  n >= 1_000_000 ? `${n / 1_000_000} mln` : n >= 1_000 ? `${n / 1_000} ming` : String(n);

// Brand green from app/globals.css (--green), muted text (--muted), lines (--line).
const COLORS = { bar: "#18764f", text: "#6f7a74", grid: "#e7ebe7" };

export default function WeeklyRevenueChart({ daily }: { daily: DailyRevenue[] }) {
  const labels = daily.map((d, i) => `${DAY_NAMES[i]} ${d.date.slice(8, 10)}.${d.date.slice(5, 7)}`);

  const options: ChartOptions<"bar"> = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: "index", intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: { label: (ctx) => `${sum(ctx.parsed.y ?? 0)} · ${daily[ctx.dataIndex].bookings} ta bron` },
      },
    },
    scales: {
      x: { grid: { display: false }, ticks: { color: COLORS.text } },
      y: {
        beginAtZero: true,
        border: { display: false },
        grid: { color: COLORS.grid },
        ticks: { color: COLORS.text, callback: (v) => compact(Number(v)) },
      },
    },
  };

  return (
    <figure>
      <div className="h-64">
        <Bar
          role="img"
          aria-label="Shu haftaning kunlik daromadi grafigi"
          options={options}
          data={{
            labels,
            datasets: [
              {
                label: "Daromad",
                data: daily.map((d) => d.revenue),
                backgroundColor: COLORS.bar,
                borderRadius: 4,
                borderSkipped: "bottom",
                maxBarThickness: 24,
              },
            ],
          }}
        />
      </div>
      {/* Same data as a table for screen readers. */}
      <table className="sr-only">
        <caption>Kunlik daromad</caption>
        <tbody>
          {daily.map((d, i) => (
            <tr key={d.date}>
              <th scope="row">{labels[i]}</th>
              <td>{sum(d.revenue)}</td>
              <td>{d.bookings} ta bron</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
