"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getMe, logout, type User } from "@/lib/auth";
import TelegramLink from "./TelegramLink";

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    getMe().then(setUser, () => router.replace("/login"));
  }, [router]);

  if (!user) return <main className="flex flex-1 items-center justify-center p-6">Yuklanmoqda...</main>;

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold">{user.full_name}</h1>
      <dl className="grid grid-cols-2 gap-2 text-sm">
        <dt>Telefon</dt><dd>{user.phone}</dd>
        <dt>Rol</dt><dd>{user.role}</dd>
      </dl>
      <TelegramLink />
      <button
        onClick={() => { logout(); router.push("/login"); }}
        className="rounded border px-3 py-2"
      >
        Chiqish
      </button>
    </main>
  );
}
