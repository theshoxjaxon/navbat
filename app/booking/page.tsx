import { Suspense } from "react";
import { connection } from "next/server";
import BookingSlots from "../booking-slots";

type BookingSearchParams = {
  staffId?: string | string[];
  serviceId?: string | string[];
};

function getSingleValue(value: string | string[] | undefined, fallback: string) {
  return typeof value === "string" ? value : fallback;
}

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

async function BookingPageContent({
  searchParams,
}: {
  searchParams: Promise<BookingSearchParams>;
}) {
  await connection();
  const query = await searchParams;

  return (
    <BookingSlots
      initialStaffId={getSingleValue(query.staffId, "1")}
      initialServiceId={getSingleValue(query.serviceId, "1")}
      initialDate={getTashkentDate(new Date())}
    />
  );
}

export default function BookingPage(props: PageProps<"/booking">) {
  return (
    <Suspense
      fallback={
        <main className="booking-shell" aria-busy="true">
          <div className="booking-card message-box">Загружаем расписание…</div>
        </main>
      }
    >
      <BookingPageContent searchParams={props.searchParams} />
    </Suspense>
  );
}
