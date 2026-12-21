"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { formatWhen } from "@/lib/format";
import { ApiError, authFetch, getMe } from "@/lib/auth";

type Biz = {
  id: string; name: string; category: string | null; district: string | null; address: string | null;
  staff: { id: number; name: string }[];
  services: { id: string; name: string; price: number; duration_min: number }[];
};
type Booking = {
  id: number; start_at: string; status: string; service_name: string; staff_name: string; business_name: string; client_name: string; client_phone: string;
};

const LABEL: Record<string, string> = { pending: "Kutilmoqda", confirmed: "Tasdiqlangan", completed: "Yakunlangan", cancelled: "Bekor qilingan" };

export default function OwnerPage() {
  const router = useRouter();
  const [biz, setBiz] = useState<Biz[] | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const fetchAll = useCallback(async () => {
    const me = await getMe();
    if (me.role === "client") {
      router.replace("/profile");
      return null;
    }
    return Promise.all([authFetch<Biz[]>("/api/owner/businesses"), authFetch<Booking[]>("/api/owner/bookings")]);
  }, [router]);
  const apply = useCallback((r: [Biz[], Booking[]] | null) => {
    if (!r) return;
    setBiz(r[0]);
    setBookings(r[1]);
  }, []);
  const fail = useCallback((err: unknown) => {
    if (err instanceof ApiError && err.status === 401) router.replace("/login");
    else setMsg({ ok: false, text: err instanceof Error ? err.message : "Yuklab bo‘lmadi" });
  }, [router]);
  const load = useCallback(() => fetchAll().then(apply, fail), [fetchAll, apply, fail]);

  useEffect(() => {
    fetchAll().then(apply, fail);
  }, [fetchAll, apply, fail]);

  async function run(fn: () => Promise<unknown>, okText: string) {
    setMsg(null);
    try {
      await fn();
      setMsg({ ok: true, text: okText });
      await load();
      return true;
    } catch (err) {
      const fields = err instanceof ApiError && err.errors ? " " + Object.values(err.errors).join(" ") : "";
      setMsg({ ok: false, text: (err instanceof Error ? err.message : "Xatolik") + fields });
      return false;
    }
  }

  const form = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
  };

  async function addBusiness(e: FormEvent<HTMLFormElement>) {
    const el = e.currentTarget, v = form(e);
    if (await run(() => authFetch("/api/owner/businesses", { method: "POST", body: JSON.stringify(v) }), "Biznes qo‘shildi.")) el.reset();
  }
  async function addStaff(e: FormEvent<HTMLFormElement>, id: string) {
    const el = e.currentTarget, v = form(e);
    if (await run(() => authFetch(`/api/owner/businesses/${id}/staff`, { method: "POST", body: JSON.stringify(v) }), "Usta qo‘shildi (Du–Sha 09:00–18:00).")) el.reset();
  }
  async function addService(e: FormEvent<HTMLFormElement>, id: string) {
    const el = e.currentTarget, v = form(e);
    const body = JSON.stringify({ name: v.name, price: Number(v.price), duration_min: Number(v.duration_min) });
    if (await run(() => authFetch(`/api/businesses/${id}/services`, { method: "POST", body }, ""), "Xizmat qo‘shildi.")) el.reset();
  }
  const delService = (bid: string, sid: string) =>
    confirm("Xizmat o‘chirilsinmi? Unga tegishli bronlar ham o‘chadi.") &&
    run(() => authFetch(`/api/businesses/${bid}/services/${sid}`, { method: "DELETE" }, ""), "Xizmat o‘chirildi.");
  const setStatus = (id: number, status: string) =>
    run(() => authFetch(`/api/bookings/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }), "Bron yangilandi.");

  if (!biz) return <main className="app-page"><p className="empty">Yuklanmoqda…</p></main>;

  return (
    <main className="app-page">
      <h1>Biznes boshqaruvi</h1>
      <p className="lead">Bizneslar, ustalar, xizmatlar va kelayotgan bronlar. Statistika — <Link href="/dashboard"><u>Dashboard</u></Link>, ish soatlari — <Link href="/working-hours"><u>Ish vaqti</u></Link>.</p>
      {msg && <p className={`notice ${msg.ok ? "notice-ok" : "notice-err"}`} role="status">{msg.text}</p>}

      <div className="panel">
        <h2>Kelayotgan bronlar</h2>
        {bookings.length === 0 ? <p className="empty">Hozircha bronlar yo‘q.</p> : (
          <div className="row-list">
            {bookings.map((b) => (
              <div className="row-item" key={b.id}>
                <div className="row-main">
                  <strong>{formatWhen(b.start_at)} · {b.service_name}</strong>
                  <small>{b.client_name} ({b.client_phone}) · usta {b.staff_name} · {b.business_name}</small>
                </div>
                <div className="row-actions">
                  <span className={`badge badge-${b.status}`}>{LABEL[b.status] ?? b.status}</span>
                  {b.status === "pending" && <button className="btn btn-sm" onClick={() => void setStatus(b.id, "confirmed")}>Tasdiqlash</button>}
                  {b.status === "confirmed" && <button className="btn btn-sm" onClick={() => void setStatus(b.id, "completed")}>Yakunlash</button>}
                  {["pending", "confirmed"].includes(b.status) && <button className="btn btn-danger btn-sm" onClick={() => void setStatus(b.id, "cancelled")}>Bekor</button>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {biz.map((b) => (
        <div className="panel" key={b.id}>
          <h2>{b.name} <small style={{ color: "var(--muted)", fontWeight: 400 }}>{[b.category, b.district].filter(Boolean).join(" · ")}</small></h2>
          <div className="form-grid" style={{ marginBottom: 18 }}>
            <div>
              <strong>Ustalar</strong>
              <div className="row-list">
                {b.staff.length === 0 && <p className="empty">Usta yo‘q — kamida bitta qo‘shing.</p>}
                {b.staff.map((s) => <div className="row-item" key={s.id}><span>{s.name}</span><Link className="btn btn-ghost btn-sm" href={`/working-hours?staff=${s.id}`}>Ish vaqti</Link></div>)}
              </div>
              <form onSubmit={(e) => void addStaff(e, b.id)} className="form-grid" style={{ marginTop: 10 }}>
                <div className="field"><label>Yangi usta</label><input name="name" required minLength={2} placeholder="Ism" /></div>
                <button className="btn" style={{ alignSelf: "end" }}>Qo‘shish</button>
              </form>
            </div>
            <div>
              <strong>Xizmatlar</strong>
              <div className="row-list">
                {b.services.length === 0 && <p className="empty">Xizmat yo‘q — kamida bitta qo‘shing.</p>}
                {b.services.map((s) => (
                  <div className="row-item" key={s.id}>
                    <span>{s.name}<br /><small style={{ color: "var(--muted)" }}>{s.duration_min} daq · {s.price.toLocaleString("en-US").replace(/,/g, " ")} so‘m</small></span>
                    <button className="btn btn-danger btn-sm" onClick={() => void delService(b.id, s.id)}>O‘chirish</button>
                  </div>
                ))}
              </div>
              <form onSubmit={(e) => void addService(e, b.id)} className="form-grid" style={{ marginTop: 10 }}>
                <div className="field"><label>Nomi</label><input name="name" required /></div>
                <div className="field"><label>Narxi (so‘m)</label><input name="price" type="number" min={1} required /></div>
                <div className="field"><label>Davomiyligi (daq)</label><input name="duration_min" type="number" min={15} step={15} defaultValue={30} required /></div>
                <button className="btn" style={{ alignSelf: "end" }}>Qo‘shish</button>
              </form>
            </div>
          </div>
          <Link className="btn btn-ghost btn-sm" href={`/book?business=${b.id}`}>Mijoz ko‘rinishi ↗</Link>
        </div>
      ))}

      <div className="panel">
        <h2>Yangi biznes qo‘shish</h2>
        <form onSubmit={(e) => void addBusiness(e)} className="form-grid">
          <div className="field"><label>Nomi</label><input name="name" required minLength={2} /></div>
          <div className="field"><label>Kategoriya</label><input name="category" placeholder="Sartaroshxona" /></div>
          <div className="field"><label>Tuman</label><input name="district" placeholder="Chilonzor" /></div>
          <div className="field"><label>Manzil</label><input name="address" /></div>
          <button className="btn" style={{ alignSelf: "end" }}>Qo‘shish</button>
        </form>
      </div>
    </main>
  );
}
