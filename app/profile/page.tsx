"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getMe, logout, type User } from "@/lib/auth";
import TelegramLink from "./TelegramLink";

const ROLE: Record<string, string> = { client: "Mijoz", owner: "Biznes egasi", admin: "Administrator" };

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    getMe().then(setUser, () => router.replace("/login"));
  }, [router]);

  if (!user) return <main className="app-page"><p className="empty">Yuklanmoqda…</p></main>;
  const isOwner = user.role !== "client";

  return (
    <main className="app-page" style={{ maxWidth: 560 }}>
      <h1>{user.full_name}</h1>
      <p className="lead">{ROLE[user.role] ?? user.role} · {user.phone}</p>

      <div className="panel">
        <h2>Tezkor havolalar</h2>
        <div className="row-actions" style={{ flexWrap: "wrap" }}>
          <Link className="btn btn-ghost" href="/bookings">Bronlarim</Link>
          <Link className="btn btn-ghost" href="/book">Yangi bron</Link>
          {isOwner && <Link className="btn btn-ghost" href="/owner">Boshqaruv</Link>}
          {isOwner && <Link className="btn btn-ghost" href="/dashboard">Dashboard</Link>}
        </div>
      </div>

      <div className="panel">
        <TelegramLink />
      </div>

      <button className="btn btn-ghost" style={{ marginTop: 18 }} onClick={() => { logout(); router.push("/"); }}>
        Chiqish
      </button>
    </main>
  );
}
