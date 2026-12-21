"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { ApiError, authFetch } from "@/lib/auth";

type Slot = { weekday: number; start_time: string; end_time: string };
type Biz = { id: string; name: string; staff: { id: number; name: string }[] };
type Schedule = { schedule: Slot[]; days_off: string[] };

// weekday numbers follow Postgres DOW: 0 = Sunday
const WEEKDAYS = ["Yakshanba", "Dushanba", "Seshanba", "Chorshanba", "Payshanba", "Juma", "Shanba"];
const ORDER = [1, 2, 3, 4, 5, 6, 0];

export default function WorkingHoursPage() {
  return (
    <Suspense fallback={<main className="app-page"><p className="empty">Yuklanmoqda…</p></main>}>
      <WorkingHours />
    </Suspense>
  );
}

function WorkingHours() {
  const router = useRouter();
  const preselect = useSearchParams().get("staff");
  const [biz, setBiz] = useState<Biz[] | null>(null);
  const [staffId, setStaffId] = useState(preselect ?? "");
  const [slots, setSlots] = useState<Slot[]>([]);
  const [daysOff, setDaysOff] = useState<string[]>([]);
  const [newDay, setNewDay] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const fail = useCallback((err: unknown) => {
    if (err instanceof ApiError && err.status === 401) router.replace("/login");
    else setMsg({ ok: false, text: err instanceof Error ? err.message : "Xatolik yuz berdi" });
  }, [router]);

  useEffect(() => {
    authFetch<Biz[]>("/api/owner/businesses").then((b) => {
      setBiz(b);
      const all = b.flatMap((x) => x.staff);
      setStaffId((cur) => (cur && all.some((s) => String(s.id) === cur) ? cur : String(all[0]?.id ?? "")));
    }, fail);
  }, [fail]);

  useEffect(() => {
    if (!staffId) return;
    authFetch<Schedule>(`/api/staff/${staffId}/working-hours`).then((d) => {
      setSlots(d.schedule.map((s) => ({ ...s, start_time: s.start_time.slice(0, 5), end_time: s.end_time.slice(0, 5) })));
      setDaysOff(d.days_off);
    }, fail);
  }, [staffId, fail]);

  async function act(fn: () => Promise<unknown>, ok: string) {
    setMsg(null);
    try {
      await fn();
      setMsg({ ok: true, text: ok });
      return true;
    } catch (err) {
      fail(err);
      return false;
    }
  }

  const update = (i: number, patch: Partial<Slot>) => setSlots((cur) => cur.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const save = () => act(() => authFetch(`/api/staff/${staffId}/working-hours`, { method: "PUT", body: JSON.stringify({ schedule: slots }) }), "Jadval saqlandi.");
  async function addDay() {
    if (!newDay) return;
    if (await act(() => authFetch(`/api/staff/${staffId}/days-off`, { method: "POST", body: JSON.stringify({ date: newDay }) }), "Dam olish kuni qo‘shildi."))
      setDaysOff((d) => [...d, newDay].sort());
  }
  async function removeDay(date: string) {
    if (await act(() => authFetch(`/api/staff/${staffId}/days-off/${date}`, { method: "DELETE" }), "Dam olish kuni o‘chirildi."))
      setDaysOff((d) => d.filter((x) => x !== date));
  }

  if (!biz) return <main className="app-page"><p className="empty">Yuklanmoqda…</p></main>;
  const everyone = biz.flatMap((b) => b.staff.map((s) => ({ ...s, business: b.name })));

  return (
    <main className="app-page">
      <h1>Ish jadvali</h1>
      <p className="lead">Mijozlar faqat shu soatlar ichida bron qila oladi.</p>
      {msg && <p className={`notice ${msg.ok ? "notice-ok" : "notice-err"}`} role="status">{msg.text}</p>}

      {everyone.length === 0 ? (
        <div className="panel"><p className="empty">Avval <a href="/owner"><u>Boshqaruv</u></a> sahifasida usta qo‘shing.</p></div>
      ) : (
        <>
          <div className="panel">
            <div className="field" style={{ maxWidth: 320 }}>
              <label htmlFor="staff">Usta</label>
              <select id="staff" value={staffId} onChange={(e) => setStaffId(e.target.value)}>
                {everyone.map((s) => <option key={s.id} value={s.id}>{s.name} — {s.business}</option>)}
              </select>
            </div>
          </div>

          <div className="panel">
            <h2>Haftalik jadval</h2>
            {slots.length === 0 && <p className="empty">Jadval bo‘sh — bu usta bron qabul qilmaydi.</p>}
            <div className="row-list">
              {slots.map((slot, i) => (
                <div className="row-item" key={i}>
                  <select aria-label="Hafta kuni" value={slot.weekday} onChange={(e) => update(i, { weekday: Number(e.target.value) })} className="control">
                    {ORDER.map((d) => <option key={d} value={d}>{WEEKDAYS[d]}</option>)}
                  </select>
                  <span className="row-actions">
                    <input type="time" aria-label="Boshlanishi" value={slot.start_time} onChange={(e) => update(i, { start_time: e.target.value })} className="control" />
                    <input type="time" aria-label="Tugashi" value={slot.end_time} onChange={(e) => update(i, { end_time: e.target.value })} className="control" />
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => setSlots((c) => c.filter((_, j) => j !== i))}>O‘chirish</button>
                  </span>
                </div>
              ))}
            </div>
            <div className="row-actions" style={{ marginTop: 14 }}>
              <button type="button" className="btn btn-ghost" onClick={() => setSlots((c) => [...c, { weekday: 1, start_time: "09:00", end_time: "18:00" }])}>+ Interval qo‘shish</button>
              <button type="button" className="btn" onClick={() => void save()}>Saqlash</button>
            </div>
          </div>

          <div className="panel">
            <h2>Dam olish kunlari</h2>
            <div className="row-actions" style={{ marginBottom: 12 }}>
              <input type="date" aria-label="Sana" value={newDay} onChange={(e) => setNewDay(e.target.value)} className="control" />
              <button type="button" className="btn" onClick={() => void addDay()} disabled={!newDay}>Qo‘shish</button>
            </div>
            {daysOff.length === 0 ? <p className="empty">Dam olish kunlari yo‘q.</p> : (
              <div className="row-list">
                {daysOff.map((d) => (
                  <div className="row-item" key={d}><span>{d}</span><button className="btn btn-danger btn-sm" onClick={() => void removeDay(d)}>O‘chirish</button></div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </main>
  );
}
