import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Navbat — vaqtingiz, uslubingiz",
  description: "O‘zingizga mos xizmat va vaqtni tanlab, navbatni oldindan band qiling.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="uz" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
