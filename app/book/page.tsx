"use client";

import "./book.css";
import { useEffect, useState, type FormEvent } from "react";

const services = [
  { id: "1f76a4d9-318e-4db4-a9f5-3d9985b11801", name: "Soch turmagi", duration: 45, price: "80 000" },
  { id: "2a87b5e0-429f-4ec5-b016-4e0096c22912", name: "Soch va soqol", duration: 60, price: "120 000" },
  { id: "3b98c6f1-53a0-4fd6-8c27-5f11a7d33a23", name: "Klassik soqol", duration: 30, price: "50 000" },
];
const staff = [
  { id: "4ca9d702-64b1-40e7-9d38-6012b8e44b34", name: "Azizbek" },
  { id: "5dbae813-75c2-41f8-ae49-7123c9f55c45", name: "Javohir" },
  { id: "6ecbf924-86d3-42a9-bf5a-8234da066d56", name: "Sardor" },
  { id: "7fdc0a35-97e4-43ba-806b-9345eb177e67", name: "Bekzod" },
  { id: "8aed1b46-a8f5-44cb-917c-a456fc288f78", name: "Diyor" },
  { id: "9bfe2c57-b906-45dc-a28d-b5670d399089", name: "Sherzod" },
  { id: "ac0f3d68-ca17-46ed-b39e-c6781e4aa190", name: "Shoxjaxon" },
  { id: "bd104e79-db28-47fe-84af-d7892f5bb201", name: "Baxtigul" },
];
type Booking = { id: string; start_at: string; end_at: string; status: string; service_id: string; staff_id: string };
const statusLabels: Record<string, string> = { pending: "Kutilmoqda", confirmed: "Tasdiqlangan", cancelled: "Bekor qilingan", completed: "Yakunlangan" };

function clientId() {
  let id = localStorage.getItem("navbat-client-id");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("navbat-client-id", id);
  }
  return id;
}

export default function BookPage() {
  const [serviceId, setServiceId] = useState(services[0].id);
  const [staffId, setStaffId] = useState(staff[0].id);
  const [date, setDate] = useState("");
  const [minDate, setMinDate] = useState("");
  const [time, setTime] = useState("10:00");
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const service = services.find((item) => item.id === serviceId)!;

  async function loadBookings(id: string) {
    const response = await fetch(`/api/bookings/my?client_id=${id}`);
    if (response.ok) setBookings(await response.json());
  }

  useEffect(() => {
    setMinDate(new Date().toLocaleDateString("sv-SE"));
    setDate(new Date(Date.now() + 86400000).toLocaleDateString("sv-SE"));
    const id = clientId();
    void loadBookings(id);
  }, []);

  async function submitBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const start = new Date(`${date}T${time}:00`);
    const end = new Date(start.getTime() + service.duration * 60000);
    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ client_id: clientId(), staff_id: staffId, service_id: serviceId, start_at: start.toISOString(), end_at: end.toISOString() }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Bronni saqlab bo‘lmadi.");
      setMessage("Broningiz qabul qilindi. Tasdiqlanishini kuting.");
      await loadBookings(clientId());
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Aloqada xatolik yuz berdi.");
    } finally {
      setBusy(false);
    }
  }

  async function cancelBooking(id: string) {
    setMessage("");
    const response = await fetch(`/api/bookings/${id}/cancel`, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ client_id: clientId() }),
    });
    const result = await response.json();
    if (!response.ok) setMessage(result.error || "Bronni bekor qilib bo‘lmadi.");
    await loadBookings(clientId());
  }

  return (
    <main className="booking-page book-scope">
      <nav className="topbar"><a className="brand" href="#top"><span className="brand-mark">n.</span> navbat<span className="brand-dot">.</span></a><div className="nav-links"><a href="#services">Xizmatlar</a><a href="#team">Ustalar</a><a href="#about">Biz haqimizda</a><a className="nav-link" href="#book">Bron qilish <span>↗</span></a></div></nav>
      <section className="hero" id="top">
        <div className="hero-copy"><div className="eyebrow"><span className="live-dot" /> YAXSHI KO‘RINISH SHU YERDAN BOSHLANADI</div><h1>Vaqtingiz.<br /><em>Sizning uslubingiz.</em></h1><p>O‘zingizga mos vaqtni tanlang. Qolganini bizga qo‘ying.</p><div className="hero-note"><span className="note-icon">✳</span><span>Oldindan bron qiling,<br />kutib o‘tirmang.</span><span className="note-line" /></div></div>
        <div className="hero-art" aria-label="Barber ustara va qaychi illustratsiyasi"><div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" /><div className="art-sun" /><div className="art-chair"><div className="chair-back" /><div className="chair-seat" /><div className="chair-leg" /></div><div className="art-scissors">✂</div><div className="art-label">YOUR<br />NEXT LOOK</div><div className="art-star star-a">✳</div><div className="art-star star-b">✳</div></div>
      </section>
      <section className="booking-layout" id="book">
        <div className="section-heading"><div><span className="eyebrow muted">BRON QILISH</span><h2>O‘zingizga vaqt ajrating.</h2></div><span className="step-count">01 <i>/</i> 03</span></div>
        <div className="booking-card"><form onSubmit={submitBooking}>
          <div className="form-block"><label className="field-label">XIZMATNI TANLANG</label><div className="service-options">{services.map((item, index) => <button type="button" className={`service-option ${serviceId === item.id ? "selected" : ""}`} onClick={() => setServiceId(item.id)} key={item.id}><span className="service-index">0{index + 1}</span><span className="service-name">{item.name}<small>{item.duration} daqiqa</small></span><span className="service-price">{item.price}<small>so‘m</small></span><span className="select-mark">{serviceId === item.id ? "✓" : "+"}</span></button>)}</div></div>
          <div className="form-row"><div className="form-block"><label className="field-label" htmlFor="staff">USTANI TANLANG</label><select id="staff" value={staffId} onChange={(event) => setStaffId(event.target.value)}>{staff.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></div><div className="form-block"><label className="field-label" htmlFor="date">SANA</label><input id="date" type="date" value={date} min={minDate} onChange={(event) => setDate(event.target.value)} required /></div></div>
          <div className="form-block"><label className="field-label">BO‘SH VAQT</label><div className="time-options">{["09:00", "10:00", "11:30", "13:00", "14:30", "16:00", "17:30"].map((slot) => <button type="button" className={time === slot ? "time-slot active" : "time-slot"} onClick={() => setTime(slot)} key={slot}>{slot}</button>)}</div></div>
          {message && <p className="form-message" role="status">{message}</p>}
          <div className="form-footer"><span>Jami <strong>{service.price} so‘m</strong></span><button className="submit-button" type="submit" disabled={busy || !date}>{busy ? "Yuborilmoqda…" : "Vaqtni band qilish"}<span>↗</span></button></div>
        </form></div>
      </section>
      <section className="extra-section services-section" id="services">
        <div className="section-heading"><div><span className="eyebrow muted">XIZMATLARIMIZ</span><h2>Yaxshi uslub — detallarda.</h2></div><a className="section-link" href="#book">Xizmat tanlash ↗</a></div>
        <div className="service-showcase">{services.map((item, index) => <article className="showcase-card" key={item.id}><span className="showcase-number">0{index + 1}</span><div className="showcase-symbol">{index === 0 ? "〰" : index === 1 ? "✂" : "◒"}</div><h3>{item.name}</h3><p>Ustamiz bilan maslahatlashib, o‘zingizga mos ko‘rinishni tanlang.</p><div className="showcase-bottom"><span>{item.duration} daqiqa</span><strong>{item.price} so‘m</strong></div></article>)}</div>
      </section>
      <section className="extra-section process-section" id="how-it-works">
        <div className="section-heading"><div><span className="eyebrow muted">QANDAY ISHLAYDI</span><h2>Uch qadam. Tayyor.</h2></div><span className="booking-total">OSON VA QULAY</span></div>
        <div className="process-grid"><article><span>01</span><h3>Xizmatni tanlang</h3><p>Sizga kerakli xizmat va ustani belgilang.</p></article><article><span>02</span><h3>Vaqtni band qiling</h3><p>Jadvaldan qulay kun va soatni tanlang.</p></article><article><span>03</span><h3>Kelavering</h3><p>Bron tasdiqlangach, belgilangan vaqtda tashrif buyuring.</p></article></div>
      </section>
      <section className="extra-section team-section" id="team">
        <div className="team-intro"><span className="eyebrow muted">USTALARIMIZ</span><h2>Har bir uslub ortida<br /><em>mahorat turadi.</em></h2><p>Diqqat, tajriba va sizga mos yondashuv. O‘zingizga yoqqan ustani tanlab, vaqtingizni oldindan band qiling.</p><a className="section-link" href="#book">Ustani tanlash ↗</a></div>
        <div className="team-cards">{staff.map((item, index) => <article className={`team-card team-card-${index + 1}`} key={item.id}><div className="avatar-art"><span>{item.name.slice(0, 1)}</span><i>✳</i></div><div className="team-card-meta"><div><strong>{item.name}</strong><span>{index === 0 ? "Barber-usta" : "Soch va soqol ustasi"}</span></div><span className="team-arrow">↗</span></div></article>)}</div>
      </section>
      <section className="about-band" id="about"><div className="about-stamp">N<span>✳</span></div><div><span className="eyebrow">BIZ HAQIMIZDA</span><h2>Yaxshi xizmat.<br /><em>O‘zingizga mos vaqt.</em></h2><p>Navbat — kundalik parvarishni osonlashtirish uchun. Xizmatni tanlang, vaqtingizni band qiling va tashrifingizni bemalol rejalashtiring.</p></div><a href="#book" className="about-cta">Navbat olish <span>↗</span></a></section>      <section className="my-bookings" id="my-bookings"><div className="section-heading"><div><span className="eyebrow muted">REJALARINGIZ</span><h2>Bronlaringiz.</h2></div><span className="booking-total">{bookings.length.toString().padStart(2, "0")} TA</span></div>{bookings.length ? <div className="booking-list">{bookings.map((booking) => <article className="booking-row" key={booking.id}><div className="booking-date"><strong>{new Date(booking.start_at).toLocaleDateString("uz-UZ", { day: "2-digit" })}</strong><span>{new Date(booking.start_at).toLocaleDateString("uz-UZ", { month: "short" })}</span></div><div className="booking-info"><strong>{services.find((item) => item.id === booking.service_id)?.name ?? "Xizmat"}</strong><span>{staff.find((item) => item.id === booking.staff_id)?.name ?? "Usta"} · {new Date(booking.start_at).toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" })}</span></div><span className={`status-pill ${booking.status}`}>{statusLabels[booking.status] ?? booking.status}</span>{["pending", "confirmed"].includes(booking.status) && <button className="cancel-button" onClick={() => void cancelBooking(booking.id)}>Bekor qilish</button>}</article>)}</div> : <div className="empty-bookings"><span>✳</span><p>Hozircha bron yo‘q. Birinchi vaqtingizni tanlang.</p><a href="#book">Bron qilish ↗</a></div>}</section>
      <footer className="footer"><a className="brand" href="#top"><span className="brand-mark">n.</span> navbat<span className="brand-dot">.</span></a><span>Yaxshi kun — yaxshi ko‘rinishdan.</span><span>© 2026 NAVBAT</span></footer>
    </main>
  );
}
