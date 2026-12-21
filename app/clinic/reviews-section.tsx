"use client";

import "./clinic.css";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import type { CSSProperties, FormEvent } from "react";

type Review = {
  id: number;
  name: string;
  initials: string;
  image: string;
  rating: number;
  date: string;
  service: string;
  comment: string;
};

const initialReviews: Review[] = [
  {
    id: 1,
    name: "Madina Karimova",
    initials: "MK",
    image: "/images/madina-portrait.jpg",
    rating: 5,
    date: "12-dekabr, 2026",
    service: "Stomatolog ko‘rigi",
    comment: "Shifokor davolash rejasini aniq tushuntirdi, qabul xotirjam o‘tdi. Klinikadagi muhit ham ozoda ekan.",
  },
  {
    id: 2,
    name: "Aziza Rahimova",
    initials: "AR",
    image: "/images/aziza-portrait.jpg",
    rating: 5,
    date: "8-dekabr, 2026",
    service: "Professional tozalash",
    comment: "Qabul vaqtida boshlandi. Shifokor har bir bosqichni tushuntirib bordi, natijadan mamnunman.",
  },
  {
    id: 3,
    name: "Nilufar Sobirova",
    initials: "NS",
    image: "/images/nilufar-portrait.jpg",
    rating: 4,
    date: "2-dekabr, 2026",
    service: "Ortodont konsultatsiyasi",
    comment: "Breketlar bo‘yicha savollarimga batafsil javob oldim. Navbatga yozilish ham oson bo‘ldi.",
  },
];

function Stars({ value, large = false }: { value: number; large?: boolean }) {
  return (
    <span className={`stars${large ? " stars-large" : ""}`} aria-label={`${value} yulduz, 5 dan`}>
      {Array.from({ length: 5 }, (_, index) => (
        <span className={index < value ? "star filled" : "star"} key={index}>★</span>
      ))}
    </span>
  );
}

export default function ReviewsSection() {
  const [reviews, setReviews] = useState(initialReviews);
  const [rating, setRating] = useState(0);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [comment, setComment] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [sort, setSort] = useState("Yangi sharhlar");

  useEffect(() => {
    const sections = document.querySelectorAll<HTMLElement>(".reveal");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      sections.forEach((section) => section.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      }),
      { threshold: 0.12, rootMargin: "0px 0px -35px 0px" },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  const average = useMemo(
    () => (reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length).toFixed(1),
    [reviews],
  );
  const displayReviews = useMemo(() => {
    const copy = [...reviews];
    if (sort === "Yuqori baho") copy.sort((a, b) => b.rating - a.rating);
    if (sort === "Past baho") copy.sort((a, b) => a.rating - b.rating);
    return copy;
  }, [reviews, sort]);

  function submitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitted || rating === 0 || comment.trim().length < 8) return;
    setReviews((current) => [
      {
        id: Date.now(),
        name: "Siz",
        initials: "SI",
          image: "",
        rating,
        date: "Hozirgina",
        service: "Stomatolog qabuli",
        comment: comment.trim(),
      },
      ...current,
    ]);
    setSubmitted(true);
    setRating(0);
    setComment("");
  }

  return (
    <main className="page-shell clinic-page">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Navbat bosh sahifa">
          <span className="brand-mark">n.</span><span>navbat</span>
        </a>
        <nav className="top-nav" aria-label="Asosiy navigatsiya">
          <a href="#clinic">Klinikalar</a><a href="#doctors">Shifokorlar</a><a href="#reviews">Sharhlar</a>
        </nav>
        <button className="profile-button" type="button" aria-label="Profil">SI</button>
      </header>

      <div className="content" id="top">
        <div className="breadcrumbs"><a href="#clinic">Klinikalar</a><span>/</span><a href="#clinic">Stomatologiya</a><span>/</span><span>Sadaf Dental Clinic</span></div>

        <section className="business-card reveal" id="clinic">
          <div className="clinic-art">
            <Image src="/images/dental-place.jpg" alt="Stomatologiya klinikasi interyeridan namunaviy surat" width={900} height={600} priority sizes="(max-width: 560px) 100vw, 320px" />
            <div className="clinic-photo-overlay" />
            <div className="clinic-sign"><span>sadaf</span><small>DENTAL CLINIC</small></div>
            <span className="art-sparkle sparkle-one">✳</span><span className="art-sparkle sparkle-two">✦</span>
          </div>
          <div className="business-info">
            <div className="verified"><span>✓</span> Toshkentdagi stomatologiya klinikasi</div>
            <h1>Sadaf Dental Clinic</h1>
            <p className="business-subtitle">Oilaviy stomatologiya <span>·</span> Mirzo Ulug‘bek ko‘chasi, 51B</p>
            <div className="business-meta"><span className="meta-rating">★ <b>4.9</b></span><span>1 240 ta sharh · klinika sayti</span><span className="meta-dot">·</span><span>Du–Sh 09:00–20:00 · Ya 10:00–16:00</span></div>
            <div className="business-actions"><a className="primary-button" href="https://sadafdental.uz/uz" target="_blank" rel="noreferrer">Qabulga yozilish <span>↗</span></a><a className="secondary-button" href="tel:+998783333030">☎ <span>+998 78 333 30 30</span></a></div>
          </div>
          <div className="open-badge"><i /> Bugun qabul bor</div>
        </section>

        <section className="service-highlights reveal" aria-label="Klinika xizmatlari">
          <div className="service-chip"><span className="service-symbol">✦</span><div><strong>Terapiya</strong><small>Tish davolash</small></div><span className="service-arrow">↗</span></div>
          <div className="service-chip"><span className="service-symbol">◉</span><div><strong>Ortodontiya</strong><small>Breket va tekislash</small></div><span className="service-arrow">↗</span></div>
          <div className="service-chip"><span className="service-symbol">✚</span><div><strong>Implantatsiya</strong><small>Mutaxassis ko‘rigi</small></div><span className="service-arrow">↗</span></div>
          <div className="service-chip"><span className="service-symbol">◇</span><div><strong>Gigiyena</strong><small>Professional tozalash</small></div><span className="service-arrow">↗</span></div>
        </section>

        <section className="team-section reveal" id="doctors" aria-labelledby="team-title">
          <div className="section-heading team-heading">
            <div><div className="eyebrow">NAMUNAVIY SHIFOKOR PROFILLARI</div><h2 id="team-title">Shifokorlar jamoasi</h2></div>
            <a className="text-link" href="https://sadafdental.uz/en/doctors" target="_blank" rel="noreferrer">Klinika shifokorlari <span>→</span></a>
          </div>
          <div className="team-grid">
            {[
              { name: "Dr. Malika", role: "Terapevt-stomatolog", detail: "Tish davolash · kanal terapiyasi", image: "/images/doctor-malika.jpg", tone: "sage" },
              { name: "Dr. Jasur", role: "Ortodont", detail: "Breketlar · tish qatorini to‘g‘rilash", image: "/images/doctor-jasur.jpg", tone: "rose" },
              { name: "Dr. Dilnoza", role: "Bolalar stomatologi", detail: "Bolalar qabuli · profilaktika", image: "/images/doctor-dilnoza.jpg", tone: "sand" },
            ].map((person, index) => (
              <article className={`doctor-card reveal-card ${person.tone}`} key={person.name} style={{ "--delay": `${index * 100}ms` } as CSSProperties}>
                <div className="doctor-photo"><Image src={person.image} alt={`${person.role} shifokorining namunaviy surati`} width={480} height={560} sizes="(max-width: 600px) 90vw, 340px" /></div>
                <div className="doctor-details"><div><h3>{person.name}</h3><p>{person.role}</p></div><span className="doctor-label">Klinika</span></div>
                <div className="doctor-specialty"><span>{person.detail}</span><span>↗</span></div>
              </article>
            ))}
          </div>
        </section>

        <section className="reviews-layout reveal" id="reviews">
          <div className="reviews-main">
            <div className="section-heading">
              <div><div className="eyebrow">NAMUNA SHARHLAR</div><h2>Sharhlar <span className="count-pill">{reviews.length}</span></h2></div>
              <label className="sort-control"><span className="sr-only">Sharhlarni tartiblash</span><select value={sort} onChange={(event) => setSort(event.target.value)}><option>Yangi sharhlar</option><option>Yuqori baho</option><option>Past baho</option></select><span className="select-chevron">⌄</span></label>
            </div>

            <div className="review-list">
              {displayReviews.map((review) => (
                <article className="review-card" key={review.id}>
                  {review.image ? <div className="review-avatar"><Image src={review.image} alt="" width={80} height={80} sizes="40px" /></div> : <div className="review-avatar">{review.initials}</div>}
                  <div className="review-body">
                    <div className="review-topline"><div><h3>{review.name}</h3><div className="review-service">{review.service} <span>·</span> {review.date}</div></div><Stars value={review.rating} /></div>
                    <p>{review.comment}</p>
                    <div className="review-footer"><span className="verified-visit">✦ Namuna fikr</span><button type="button" className="helpful-button" onClick={(event) => { event.currentTarget.classList.toggle("is-helpful"); }}>♡ <span>Foydali</span></button></div>
                  </div>
                </article>
              ))}
            </div>
            <button className="load-more" type="button" onClick={(event) => { event.currentTarget.textContent = "Barcha sharhlar ko‘rsatildi"; event.currentTarget.setAttribute("disabled", "true"); }}>Barcha sharhlarni ko‘rish <span>↓</span></button>
          </div>

          <aside className="review-sidebar">
            <section className="rating-card">
                  <div className="eyebrow">NAMUNA SHARHLAR BAHOSI</div>
              <div className="rating-overview"><strong>{average}</strong><div><Stars value={Math.round(Number(average))} large /><span>{reviews.length} ta sharh asosida</span></div></div>
              <div className="rating-bars">{[5, 4, 3, 2, 1].map((score) => {
                const count = reviews.filter((review) => review.rating === score).length;
                return <div className="rating-row" key={score}><span>{score}</span><span className="bar-track"><span className="bar-fill" style={{ width: `${reviews.length ? (count / reviews.length) * 100 : 0}%` }} /></span><span className="bar-count">{count}</span></div>;
              })}</div>
            </section>

            <section className="write-card" id="review-form">
              <div className="write-icon">✎</div>
              {submitted ? (
                <div className="success-state"><div className="success-check">✓</div><h3>Rahmat!</h3><p>Sharhingiz muvaffaqiyatli qo‘shildi.</p><span className="already-reviewed">Bu bron uchun sharh qoldirildi</span></div>
              ) : (
                <>
                  <div className="eyebrow">TAJRIBANGIZNI ULASHING</div><h3>Sharh qoldiring</h3><p className="write-description">Klinikaga tashrifingiz haqida fikr bildiring. Sharhingiz boshqa bemorlarga yordam beradi.</p>
                  <form onSubmit={submitReview}>
                    <fieldset className="rating-picker"><legend>Bahoyingiz</legend><div className="picker-stars" onMouseLeave={() => setHoveredRating(0)}>{[1, 2, 3, 4, 5].map((score) => <button key={score} type="button" className={(hoveredRating || rating) >= score ? "picker-star active" : "picker-star"} aria-label={`${score} yulduz`} aria-pressed={rating === score} onMouseEnter={() => setHoveredRating(score)} onFocus={() => setHoveredRating(score)} onBlur={() => setHoveredRating(0)} onClick={() => setRating(score)}>★</button>)}</div></fieldset>
                    <label className="comment-label" htmlFor="review-comment">Izohingiz</label>
                    <textarea id="review-comment" value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Qabul va xizmat haqida fikringiz..." minLength={8} maxLength={500} required />
                    <div className="form-footnote"><span>✓ Tugallangan qabul</span><span>{comment.length}/500</span></div>
                    <button className="submit-button" type="submit" disabled={!rating || comment.trim().length < 8}>Sharhni yuborish <span>→</span></button>
                    <p className="one-review-note">Har bir bron uchun bir marta sharh qoldirish mumkin.</p>
                  </form>
                </>
              )}
            </section>
          </aside>
        </section>

        <section className="places-section reveal" aria-labelledby="places-title">
          <div className="section-heading places-heading">
            <div><div className="eyebrow">TOSHKENTDAGI KLINIKALAR</div><h2 id="places-title">Klinikalar</h2></div>
            <a className="text-link" href="#clinic">Barchasini ko‘rish <span>→</span></a>
          </div>
          <div className="places-grid">
            {[
              { name: "Sadaf Dental Clinic", kind: "Oilaviy stomatologiya", district: "Mirzo Ulug‘bek 51B", rating: "4.9", reviews: "1 240 ta sharh", image: "/images/dental-place.jpg", badge: "1988-yildan", website: "https://sadafdental.uz/uz" },
              { name: "Asmus Clinic", kind: "Stomatologiya", district: "Sergeli-8A, 3", rating: "+998 97 400 22 25", reviews: "Har kuni 09:00–22:00", image: "/images/clinic-room.jpg", badge: "Rasmiy sayt", website: "https://asmus.uz/en/" },
              { name: "TABASSUM", kind: "Oilaviy stomatologiya", district: "Yashnobod, Nasaf 52", rating: "+998 71 206 33 33", reviews: "Du–Sh 09:00–18:00", image: "/images/tabassum-clinic.jpg", badge: "Rasmiy sayt", website: "https://stomatologiya.uz/uz/" },
            ].map((place, index) => (
              <a className="place-card reveal-card" href={place.website} target="_blank" rel="noreferrer" key={place.name} style={{ "--delay": `${index * 110}ms` } as CSSProperties}>
                <div className="place-photo"><Image src={place.image} alt={`${place.name} uchun stomatologiya xizmati namunaviy surati`} width={900} height={600} sizes="(max-width: 560px) 90vw, 360px" /><span className="place-badge">{place.badge}</span><span className="place-heart" aria-label="Biznes saytini ochish">↗</span></div>
                <div className="place-details"><div className="place-kind">{place.kind} <span>·</span> {place.district}</div><h3>{place.name}</h3><div className="place-rating"><b>{place.name === "Sadaf Dental Clinic" ? "★" : "↗"} {place.rating}</b><span>{place.reviews}</span></div></div>
              </a>
            ))}
          </div>
        </section>
      </div>
      <footer className="site-footer" id="about"><div className="brand footer-brand"><span className="brand-mark">n.</span><span>navbat</span></div><span>Klinika ma’lumotlari rasmiy saytlardan. Shifokor profillari va sharhlar — namuna.</span><span>© 2026 Navbat</span></footer>
    </main>
  );
}
