"use client";

import "./book.css";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { API_URL, ApiError, authFetch, hasToken } from "@/lib/auth";

type Service = { id: string; name: string; price: number; duration_min: number };
type Staff = { id: string; name: string };
type Business = { id: string; name: string; category: string | null; district: string | null; address: string | null };
type Slot = { time: string; start_at: string };
type Listed = { id: string; name: string; category: string | null; district: string | null; rating: number | null };

const money = (n: number) => n.toLocaleString("en-US").replace(/,/g, " ");
const localDate = (offsetDays: number) => new Date(Date.now() + offsetDays * 864e5).toLocaleDateString("sv-SE");

export default function BookPage() {
  return (
    <Suspense fallback={<main className="booking-page book-scope"><p className="form-message">Yuklanmoqda…</p></main>}>
      <Booking />
    </Suspense>
  );
}

function Booking() {
  const businessId = useSearchParams().get("business");
  return businessId ? <BookBusiness key={businessId} businessId={businessId} /> : <PickBusiness />;
}

function PickBusiness() {
  const [list, setList] = useState<Listed[] | null>(null);
  useEffect(() => {
    fetch("/api/businesses?limit=50&sort=rating")
      .then((r) => r.json())
      .then((j) => setList(j.data ?? []), () => setList([]));
  }, []);
  return (
    <main className="booking-page book-scope">
      <section className="booking-layout" id="book">
        <div className="section-heading"><div><span className="eyebrow muted">BRON QILISH</span><h2>Qayerga yozilmoqchisiz?</h2></div></div>
        <div className="booking-card">
          {list === null ? <p className="form-message">Yuklanmoqda…</p> : list.length === 0 ? <p className="form-message">Hozircha bizneslar yo‘q.</p> : (
            <div className="service-options">
              {list.map((b, i) => (
                <Link key={b.id} href={`/book?business=${b.id}`} className="service-option">
                  <span className="service-index">{String(i + 1).padStart(2, "0")}</span>
                  <span className="service-name">{b.name}<small>{[b.category, b.district].filter(Boolean).join(" · ")}</small></span>
                  <span className="service-price">{b.rating ?? "—"}<small>reyting</small></span>
                  <span className="select-mark">↗</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

function BookBusiness({ businessId }: { businessId: string }) {
  const [data, setData] = useState<{ business: Business; services: Service[]; staff: Staff[] } | null>(null);
  const [loadError, setLoadError] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [staffId, setStaffId] = useState("");
  const [date, setDate] = useState("");
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slot, setSlot] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0); // bump to re-fetch slots after a conflict

  useEffect(() => {
    fetch(`${API_URL}/api/booking/businesses/${businessId}`)
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || "Biznesni yuklab bo‘lmadi");
        setData(j);
        setServiceId(j.services[0]?.id ?? "");
        setStaffId(j.staff[0]?.id ?? "");
        setDate(localDate(1));
      })
      .catch((e: Error) => setLoadError(e.message));
  }, [businessId]);

  useEffect(() => {
    if (!serviceId || !staffId || !date) return;
    let alive = true;
    async function load() {
      setSlots(null);
      setSlot("");
      try {
        const r = await fetch(`${API_URL}/api/booking/slots?staff_id=${staffId}&service_id=${serviceId}&date=${date}`);
        const j = await r.json();
        if (alive) setSlots(r.ok ? j.slots : []);
      } catch {
        if (alive) setSlots([]);
      }
    }
    void load();
    return () => { alive = false; };
  }, [serviceId, staffId, date, refresh]);

  if (loadError) return <main className="booking-page book-scope"><section className="booking-layout"><p className="form-message">{loadError}. <Link href="/book">Boshqa biznes tanlash</Link></p></section></main>;
  if (!data) return <main className="booking-page book-scope"><section className="booking-layout"><p className="form-message">Yuklanmoqda…</p></section></main>;

  const { business, services, staff } = data;
  const service = services.find((s) => s.id === serviceId);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!slot) return setMessage({ ok: false, text: "Avval bo‘sh vaqtni tanlang." });
    setBusy(true);
    setMessage(null);
    try {
      await authFetch("/api/bookings", { method: "POST", body: JSON.stringify({ staff_id: Number(staffId), service_id: Number(serviceId), start_at: slot }) });
      setMessage({ ok: true, text: "Broningiz qabul qilindi. Tasdiqlanishini kuting." });
      setRefresh((n) => n + 1); // overlapping neighbours disappear too, so ask the server again
    } catch (err) {
      const text = err instanceof ApiError && err.status === 401 ? "Bron qilish uchun tizimga kiring." : err instanceof Error ? err.message : "Aloqada xatolik yuz berdi.";
      setMessage({ ok: false, text });
      if (err instanceof ApiError && err.status === 409) setRefresh((n) => n + 1);
    } finally {
      setBusy(false);
    }
  }

  const loggedIn = hasToken();

  return (
    <main className="booking-page book-scope">
      <section className="hero" id="top">
        <div className="hero-copy">
          <div className="eyebrow"><span className="live-dot" /> {[business.category, business.district].filter(Boolean).join(" · ").toUpperCase() || "NAVBAT"}</div>
          <h1>{business.name}.<br /><em>Vaqtingizni tanlang.</em></h1>
          <p>{business.address ?? "O‘zingizga mos vaqtni tanlang. Qolganini bizga qo‘ying."}</p>
          <div className="hero-note"><span className="note-icon">✳</span><span>Oldindan bron qiling,<br />kutib o‘tirmang.</span><span className="note-line" /></div>
        </div>
        <div className="hero-art" aria-hidden="true"><div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" /><div className="art-sun" /><div className="art-chair"><div className="chair-back" /><div className="chair-seat" /><div className="chair-leg" /></div><div className="art-scissors">✂</div><div className="art-label">YOUR<br />NEXT LOOK</div><div className="art-star star-a">✳</div><div className="art-star star-b">✳</div></div>
      </section>

      <section className="booking-layout" id="book">
        <div className="section-heading"><div><span className="eyebrow muted">BRON QILISH</span><h2>O‘zingizga vaqt ajrating.</h2></div><Link className="section-link" href="/book">Boshqa biznes ↗</Link></div>
        <div className="booking-card">
          {!services.length || !staff.length ? (
            <p className="form-message">Bu biznesda hozircha {services.length ? "ustalar" : "xizmatlar"} qo‘shilmagan.</p>
          ) : (
            <form onSubmit={submit}>
              <div className="form-block"><label className="field-label">XIZMATNI TANLANG</label><div className="service-options">{services.map((item, index) => <button type="button" className={`service-option ${serviceId === item.id ? "selected" : ""}`} onClick={() => setServiceId(item.id)} key={item.id}><span className="service-index">{String(index + 1).padStart(2, "0")}</span><span className="service-name">{item.name}<small>{item.duration_min} daqiqa</small></span><span className="service-price">{money(item.price)}<small>so‘m</small></span><span className="select-mark">{serviceId === item.id ? "✓" : "+"}</span></button>)}</div></div>
              <div className="form-row">
                <div className="form-block"><label className="field-label" htmlFor="staff">USTANI TANLANG</label><select id="staff" value={staffId} onChange={(e) => setStaffId(e.target.value)}>{staff.map((s) => <option value={s.id} key={s.id}>{s.name}</option>)}</select></div>
                <div className="form-block"><label className="field-label" htmlFor="date">SANA</label><input id="date" type="date" value={date} min={localDate(0)} onChange={(e) => setDate(e.target.value)} required /></div>
              </div>
              <div className="form-block"><label className="field-label">BO‘SH VAQT</label>
                {slots === null ? <p className="form-message">Vaqtlar yuklanmoqda…</p> : slots.length === 0 ? <p className="form-message">Bu kunda bo‘sh vaqt yo‘q. Boshqa sana yoki ustani tanlang.</p> : <div className="time-options">{slots.map((s) => <button type="button" className={slot === s.start_at ? "time-slot active" : "time-slot"} onClick={() => setSlot(s.start_at)} key={s.start_at}>{s.time}</button>)}</div>}
              </div>
              {!loggedIn && <p className="form-message" role="status">Bron qilish uchun <Link href="/login"><u>kiring</u></Link> yoki <Link href="/register"><u>ro‘yxatdan o‘ting</u></Link>.</p>}
              {message && <p className="form-message" role="status">{message.text}{message.ok && <> <Link href="/bookings"><u>Bronlarim ↗</u></Link></>}</p>}
              <div className="form-footer"><span>Jami <strong>{service ? money(service.price) : 0} so‘m</strong></span><button className="submit-button" type="submit" disabled={busy || !slot || !loggedIn}>{busy ? "Yuborilmoqda…" : "Vaqtni band qilish"}<span>↗</span></button></div>
            </form>
          )}
        </div>
      </section>

      {services.length > 0 && (
        <section className="extra-section services-section" id="services">
          <div className="section-heading"><div><span className="eyebrow muted">XIZMATLAR</span><h2>Yaxshi uslub — detallarda.</h2></div><a className="section-link" href="#book">Xizmat tanlash ↗</a></div>
          <div className="service-showcase">{services.slice(0, 3).map((item, index) => <article className="showcase-card" key={item.id}><span className="showcase-number">0{index + 1}</span><div className="showcase-symbol">{["〰", "✂", "◒"][index % 3]}</div><h3>{item.name}</h3><p>Ustamiz bilan maslahatlashib, o‘zingizga mos variantni tanlang.</p><div className="showcase-bottom"><span>{item.duration_min} daqiqa</span><strong>{money(item.price)} so‘m</strong></div></article>)}</div>
        </section>
      )}

      {staff.length > 0 && (
        <section className="extra-section team-section" id="team">
          <div className="team-intro"><span className="eyebrow muted">USTALAR</span><h2>Har bir uslub ortida<br /><em>mahorat turadi.</em></h2><p>O‘zingizga yoqqan ustani tanlab, vaqtingizni oldindan band qiling.</p><a className="section-link" href="#book">Ustani tanlash ↗</a></div>
          <div className="team-cards">{staff.map((item, index) => <article className={`team-card team-card-${(index % 8) + 1}`} key={item.id}><div className="avatar-art"><span>{item.name.slice(0, 1)}</span><i>✳</i></div><div className="team-card-meta"><div><strong>{item.name}</strong><span>Usta</span></div><span className="team-arrow">↗</span></div></article>)}</div>
        </section>
      )}

      <footer className="footer"><span>{business.name}</span><span>Yaxshi kun — yaxshi ko‘rinishdan.</span><span>© 2026 NAVBAT</span></footer>
    </main>
  );
}
