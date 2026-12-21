"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AUTH_EVENT, getMe, hasToken, logout, type User } from "@/lib/auth";

const HIDDEN_ON = ["/login", "/register"]; // full-screen auth flow has its own chrome

export default function SiteNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    let alive = true;
    const load = () =>
      (hasToken() ? getMe().catch(() => null) : Promise.resolve(null)).then((u) => alive && setUser(u));
    void load();
    window.addEventListener(AUTH_EVENT, load);
    return () => {
      alive = false;
      window.removeEventListener(AUTH_EVENT, load);
    };
  }, [pathname]);

  if (HIDDEN_ON.includes(pathname)) return null;

  const isOwner = user?.role === "owner" || user?.role === "admin";
  const links: [string, string][] = [
    ["/", "Bizneslar"],
    ["/book", "Bron qilish"],
    ["/clinic", "Klinika"],
    ...(user ? ([["/bookings", "Bronlarim"]] as [string, string][]) : []),
    ...(isOwner
      ? ([["/owner", "Boshqaruv"], ["/dashboard", "Dashboard"], ["/working-hours", "Ish vaqti"]] as [string, string][])
      : []),
  ];

  return (
    <header className="site-nav">
      <div className="page-container site-nav-inner">
        <Link className="brand" href="/" aria-label="Navbat bosh sahifasi">
          <span className="brand-mark" aria-hidden="true">n</span>
          <span>navbat</span>
        </Link>
        <nav className="site-nav-links" aria-label="Asosiy menyu">
          {links.map(([href, label]) => (
            <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="site-nav-user">
          {user ? (
            <>
              <Link href="/profile" className="site-nav-name">{user.full_name}</Link>
              <button type="button" onClick={() => { logout(); router.push("/"); }}>Chiqish</button>
            </>
          ) : (
            <>
              <Link href="/login">Kirish</Link>
              <Link href="/register" className="site-nav-cta">Ro‘yxatdan o‘tish</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
