"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

type Business = {
  id: string;
  name: string;
  category: string | null;
  district: string | null;
  description: string | null;
  address: string | null;
  rating: number | null;
};

type SearchFilters = {
  q: string;
  category: string;
  district: string;
  sort: string;
};

type SearchResults = {
  data: Business[];
  total: number;
  page: number;
};

const pageSize = 10;
const emptyFilters: SearchFilters = {
  q: "",
  category: "",
  district: "",
  sort: "rating",
};

export default function Home() {
  const [form, setForm] = useState(emptyFilters);
  const [filters, setFilters] = useState(emptyFilters);
  const [page, setPage] = useState(1);
  const [results, setResults] = useState<SearchResults>({
    data: [],
    total: 0,
    page: 1,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const searchParams = new URLSearchParams({
      ...filters,
      page: String(page),
      limit: String(pageSize),
    });

    async function loadBusinesses() {
      setIsLoading(true);
      setError("");

      try {
        const response = await fetch(
          `/api/businesses?${searchParams.toString()}`,
          { signal: controller.signal },
        );
        const payload = (await response.json()) as
          | SearchResults
          | { error?: string };

        if (!response.ok) {
          throw new Error(
            "error" in payload && payload.error
              ? payload.error
              : "Qidiruvni bajarib bo‘lmadi.",
          );
        }

        if (!("data" in payload) || !Array.isArray(payload.data)) {
          throw new Error("Serverdan noto‘g‘ri javob keldi.");
        }

        setResults(payload);
      } catch (caughtError) {
        if (controller.signal.aborted) {
          return;
        }

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Qidiruvda xatolik yuz berdi.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    void loadBusinesses();

    return () => controller.abort();
  }, [filters, page]);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setFilters({
      q: form.q.trim(),
      category: form.category.trim(),
      district: form.district.trim(),
      sort: form.sort,
    });
  }

  function clearSearch() {
    setForm(emptyFilters);
    setFilters(emptyFilters);
    setPage(1);
  }

  const pageCount = Math.max(1, Math.ceil(results.total / pageSize));
  const firstResult = results.total === 0 ? 0 : (page - 1) * pageSize + 1;
  const lastResult = Math.min(page * pageSize, results.total);

  return (
    <main>
      <header className="site-header">
        <div className="page-container header-content">
          <Link className="brand" href="/" aria-label="Navbat bosh sahifasi">
            <span className="brand-mark" aria-hidden="true">
              n
            </span>
            <span>navbat</span>
          </Link>
          <a className="header-link" href="#businesses">
            Bizneslarni ko‘rish
            <span aria-hidden="true">↗</span>
          </a>
          <Link className="header-link" href="/booking">
            Vaqt tanlash
            <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </header>

      <section className="hero">
        <div className="page-container hero-content">
          <div className="hero-copy">
            <span className="eyebrow">
              <span className="eyebrow-dot" />
              Shaharingizdagi xizmatlar bir joyda
            </span>
            <h1>
              Kerakli joyni
              <br />
              <span>oson toping.</span>
            </h1>
            <p>
              Bizneslarni nomi, kategoriyasi yoki tuman bo‘yicha qidiring va
              o‘zingizga mosini tanlang.
            </p>
          </div>

          <form className="search-panel" onSubmit={submitSearch}>
            <label className="search-label" htmlFor="business-search">
              Nimani qidiryapsiz?
            </label>
            <div className="search-input-wrap">
              <svg
                aria-hidden="true"
                className="search-icon"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle cx="10.8" cy="10.8" r="6.8" />
                <path d="m16 16 4.2 4.2" />
              </svg>
              <input
                autoComplete="off"
                id="business-search"
                onChange={(event) =>
                  setForm({ ...form, q: event.target.value })
                }
                placeholder="Masalan, kafe yoki sartaroshxona"
                type="search"
                value={form.q}
              />
              <button className="search-button" type="submit">
                Qidirish
              </button>
            </div>

            <div className="filter-grid">
              <label className="filter-field" htmlFor="category-filter">
                <span>Kategoriya</span>
                <input
                  id="category-filter"
                  onChange={(event) =>
                    setForm({ ...form, category: event.target.value })
                  }
                  placeholder="Masalan, restoran"
                  value={form.category}
                />
              </label>
              <label className="filter-field" htmlFor="district-filter">
                <span>Tuman</span>
                <input
                  id="district-filter"
                  onChange={(event) =>
                    setForm({ ...form, district: event.target.value })
                  }
                  placeholder="Masalan, Chilonzor"
                  value={form.district}
                />
              </label>
              <label className="filter-field" htmlFor="sort-filter">
                <span>Tartiblash</span>
                <select
                  id="sort-filter"
                  onChange={(event) =>
                    setForm({ ...form, sort: event.target.value })
                  }
                  value={form.sort}
                >
                  <option value="rating">Yuqori baholangan</option>
                  <option value="newest">Yangi qo‘shilgan</option>
                  <option value="name">Nomi bo‘yicha</option>
                </select>
              </label>
            </div>

            {(filters.q || filters.category || filters.district) && (
              <button
                className="clear-filters"
                onClick={clearSearch}
                type="button"
              >
                Filtrlarni tozalash
              </button>
            )}
          </form>
        </div>
      </section>

      <section
        aria-labelledby="businesses-heading"
        className="results-section page-container"
        id="businesses"
      >
        <div className="results-heading">
          <div>
            <span className="section-eyebrow">SIZ UCHUN</span>
            <h2 id="businesses-heading">Bizneslar</h2>
          </div>
          {!isLoading && !error && (
            <p className="result-count">
              {results.total === 0
                ? "Hozircha natija yo‘q"
                : `${firstResult}–${lastResult} / ${results.total} ta joy`}
            </p>
          )}
        </div>

        {error && (
          <div className="status-message error-message" role="alert">
            <strong>Qidiruv amalga oshmadi.</strong>
            <span>{error}</span>
          </div>
        )}

        {isLoading && (
          <div className="status-message" role="status">
            Bizneslar yuklanmoqda…
          </div>
        )}

        {!isLoading && !error && results.data.length === 0 && (
          <div className="status-message empty-message">
            <span className="empty-icon" aria-hidden="true">
              ⌕
            </span>
            <strong>Hech narsa topilmadi</strong>
            <span>Boshqa so‘z yoki filtrlar bilan qayta qidirib ko‘ring.</span>
          </div>
        )}

        {!isLoading && !error && results.data.length > 0 && (
          <>
                <div className="business-grid">
                  {results.data.map((business) => (
                    <Link key={business.id} href={`/business/${business.id}`}>
                      <article className="business-card">
                  <div className="business-card-top">
                    <span className="business-avatar" aria-hidden="true">
                      {business.name.slice(0, 1).toLocaleUpperCase()}
                    </span>
                    {business.rating !== null && (
                      <span className="rating">
                        <span aria-hidden="true">★</span>
                        {business.rating.toFixed(1)}
                      </span>
                    )}
                  </div>
                  <h3>{business.name}</h3>
                  <p className="business-category">
                    {business.category || "Kategoriya ko‘rsatilmagan"}
                  </p>
                  {business.description && (
                    <p className="business-description">
                      {business.description}
                    </p>
                  )}
                  {(business.district || business.address) && (
                    <p className="business-location">
                      <svg
                        aria-hidden="true"
                        fill="none"
                        viewBox="0 0 20 20"
                      >
                        <path d="M16 8.3c0 4.1-6 9.2-6 9.2S4 12.4 4 8.3a6 6 0 1 1 12 0Z" />
                        <circle cx="10" cy="8" r="2" />
                      </svg>
                      {[business.district, business.address]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                  )}
                </article>
                    </Link>
                  ))}
            </div>

            <nav aria-label="Sahifalash" className="pagination">
              <button
                disabled={page <= 1 || isLoading}
                onClick={() => setPage((current) => current - 1)}
                type="button"
              >
                <span aria-hidden="true">←</span>
                Oldingi
              </button>
              <span className="page-indicator">
                {page} <span>/</span> {pageCount}
              </span>
              <button
                disabled={page >= pageCount || isLoading}
                onClick={() => setPage((current) => current + 1)}
                type="button"
              >
                Keyingi
                <span aria-hidden="true">→</span>
              </button>
            </nav>
          </>
        )}
      </section>

      <footer className="site-footer">
        <div className="page-container footer-content">
          <Link className="brand footer-brand" href="/">
            <span className="brand-mark" aria-hidden="true">
              n
            </span>
            <span>navbat</span>
          </Link>
          <span>Kerakli manzilni topish endi osonroq.</span>
        </div>
      </footer>
    </main>
  );
}
