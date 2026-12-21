import { redirect } from "next/navigation";

// The staff-slots demo that lived here talked to a separate NestJS API; booking now runs through /book.
export default function BookingRedirect() {
  redirect("/book");
}
