"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type InputHTMLAttributes } from "react";
import { ApiError, register, type Role } from "@/lib/auth";

export default function RegisterPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setError("");
    setFieldErrors({});
    setLoading(true);
    try {
      await register({
        full_name: String(form.get("full_name")),
        phone: String(form.get("phone")),
        password: String(form.get("password")),
        role: form.get("role") as Role,
      });
      router.push("/profile");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xatolik");
      if (err instanceof ApiError && err.errors) setFieldErrors(err.errors);
      setLoading(false);
    }
  }

  const field = (name: string, label: string, props: InputHTMLAttributes<HTMLInputElement>) => (
    <label className="flex flex-col gap-1">
      {label}
      <input name={name} required aria-invalid={!!fieldErrors[name]} className="rounded border px-3 py-2" {...props} />
      {fieldErrors[name] && <span className="text-sm text-red-600">{fieldErrors[name]}</span>}
    </label>
  );

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 p-6">
      <h1 className="text-2xl font-semibold">Ro&apos;yxatdan o&apos;tish</h1>
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        {field("full_name", "To'liq ism", { autoComplete: "name", minLength: 2, maxLength: 100 })}
        {field("phone", "Telefon", { type: "tel", autoComplete: "tel", placeholder: "+998901234567" })}
        {field("password", "Parol", { type: "password", autoComplete: "new-password", minLength: 6, maxLength: 72 })}
        <fieldset className="flex gap-4">
          <legend className="mb-1">Rol</legend>
          <label className="flex items-center gap-2">
            <input type="radio" name="role" value="client" defaultChecked /> Mijoz
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="role" value="owner" /> Biznes egasi
          </label>
        </fieldset>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <button disabled={loading} className="rounded bg-black px-3 py-2 text-white disabled:opacity-50 dark:bg-white dark:text-black">
          {loading ? "Yuborilmoqda..." : "Ro'yxatdan o'tish"}
        </button>
      </form>
      <p className="text-sm">
        Akkaunt bormi? <Link href="/login" className="underline">Kirish</Link>
      </p>
    </main>
  );
}
