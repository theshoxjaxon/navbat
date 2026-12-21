import type { Metadata } from "next";
import ReviewsSection from "./reviews-section";

export const metadata: Metadata = {
  title: "Sadaf Dental Clinic | Navbat",
  description: "Toshkentdagi klinikalar, shifokorlar va bemorlar sharhlari",
};

export default function ClinicPage() {
  return <ReviewsSection />;
}
