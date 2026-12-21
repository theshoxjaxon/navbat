import type { Metadata } from "next";
import DashboardClient from "./DashboardClient";

export const metadata: Metadata = {
  title: "Biznes dashboard · Navbat",
};

export default function DashboardPage() {
  return <DashboardClient />;
}
