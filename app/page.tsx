import { Suspense } from "react";
import { connection } from "next/server";
import BookingSlots from "./booking-slots";

function getTashkentDate(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tashkent",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));

  return `${values.year}-${values.month}-${values.day}`;
}

async function BookingPageContent() {
  await connection();

  return (
    <BookingSlots
      initialStaffId="1"
      initialServiceId="1"
      initialDate={getTashkentDate(new Date())}
    />
  );
}

export default function Home() {
  return (
    <Suspense
      fallback={
        <main className="booking-shell" aria-busy="true">
          <div className="booking-card message-box">Загружаем расписание…</div>
        </main>
      }
    >
      <BookingPageContent />
    </Suspense>
  );
}
