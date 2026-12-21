"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { login } from "@/lib/auth";

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setError("");
    setLoading(true);
    try {
      await login(String(form.get("phone")), String(form.get("password")));
      router.push("/profile");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xatolik");
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 p-6">
      <h1 className="text-2xl font-semibold">Kirish</h1>
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1">
          Telefon
          <input name="phone" type="tel" required autoComplete="tel" placeholder="+998901234567"
            className="rounded border px-3 py-2" />
        </label>
        <label className="flex flex-col gap-1">
          Parol
          <input name="password" type="password" required autoComplete="current-password"
            className="rounded border px-3 py-2" />
        </label>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <button disabled={loading} className="rounded bg-black px-3 py-2 text-white disabled:opacity-50 dark:bg-white dark:text-black">
          {loading ? "Kirilmoqda..." : "Kirish"}
        </button>
      </form>
      <p className="text-sm">
        Akkaunt yo&apos;qmi? <Link href="/register" className="underline">Ro&apos;yxatdan o&apos;tish</Link>
      </p>
    </main>
  );
}
