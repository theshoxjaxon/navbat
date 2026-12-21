"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:3001/api";
const DAY_COUNT = 7;

type BookingSlotsProps = {
  initialStaffId: string;
  initialServiceId: string;
  initialDate: string;
};

function shiftDate(date: string, days: number) {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function formatDay(date: string) {
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone: "Asia/Tashkent",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date(`${date}T07:00:00Z`));
}

function getErrorMessage(status: number) {
  switch (status) {
    case 400:
      return "Проверьте выбранную дату и данные услуги.";
    case 401:
      return "Сессия истекла. Войдите в аккаунт и попробуйте снова.";
    case 403:
      return "У вас нет доступа к расписанию этого сотрудника.";
    case 404:
      return "Сотрудник или услуга не найдены.";
    case 409:
      return "Это время уже занято. Обновите список слотов.";
    default:
      return status >= 500
        ? "Не удалось загрузить расписание. Попробуйте позже."
        : "Не удалось получить свободное время.";
  }
}

export default function BookingSlots({
  initialStaffId,
  initialServiceId,
  initialDate,
}: BookingSlotsProps) {
  const [staffId, setStaffId] = useState(initialStaffId);
  const [serviceId, setServiceId] = useState(initialServiceId);
  const [date, setDate] = useState(initialDate);
  const [slots, setSlots] = useState<string[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasValidIds =
    Number.isInteger(Number(staffId)) &&
    Number(staffId) > 0 &&
    Number.isInteger(Number(serviceId)) &&
    Number(serviceId) > 0;

  useEffect(() => {
    const staff = Number(staffId);
    const service = Number(serviceId);
    if (!hasValidIds) return;

    const controller = new AbortController();
    const query = new URLSearchParams({ date, serviceId: String(service) });

    async function loadSlots() {
      setLoading(true);
      setError(null);
      setSelectedSlot(null);

      try {
        const response = await fetch(
          `${API_BASE_URL}/staff/${staff}/slots?${query.toString()}`,
          { signal: controller.signal },
        );
        if (!response.ok) {
          setSlots([]);
          setError(getErrorMessage(response.status));
          return;
        }

        const result: unknown = await response.json();
        if (!Array.isArray(result) || !result.every((slot) => typeof slot === "string")) {
          throw new Error("Сервер вернул некорректный список слотов.");
        }
        setSlots(result);
      } catch (requestError) {
        if (controller.signal.aborted) return;
        setSlots([]);
        setError(
          requestError instanceof Error && requestError.message.startsWith("Сервер")
            ? requestError.message
            : "Не удалось связаться с сервером. Проверьте подключение.",
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadSlots();
    return () => controller.abort();
  }, [date, hasValidIds, serviceId, staffId]);

  const dates = Array.from({ length: DAY_COUNT }, (_, index) => shiftDate(date, index));
  const visibleError = hasValidIds
    ? error
    : "Укажите корректные номера сотрудника и услуги.";
  const visibleLoading = hasValidIds && loading;

  return (
    <main className="booking-shell" lang="ru">
      <header className="topbar">
        <Link className="brand" href="/" aria-label="Navbat — главная">
          <span className="brand-mark">n</span>
          <span>navbat</span>
        </Link>
        <span className="topbar-note">Бронирование онлайн</span>
      </header>

      <section className="booking-card" aria-labelledby="booking-title">
        <div className="booking-intro">
          <div className="eyebrow"><span className="status-dot" /> Выберите удобное время</div>
          <h1 id="booking-title">Запишитесь<br />без звонка</h1>
          <p>Свободные слоты обновляются в реальном времени.</p>
        </div>

        <div className="booking-controls">
          <label className="field">
            <span>Сотрудник</span>
            <input
              aria-label="ID сотрудника"
              type="number"
              min="1"
              value={staffId}
              onChange={(event) => setStaffId(event.target.value)}
            />
          </label>
          <label className="field">
            <span>Услуга</span>
            <input
              aria-label="ID услуги"
              type="number"
              min="1"
              value={serviceId}
              onChange={(event) => setServiceId(event.target.value)}
            />
          </label>
        </div>

        <section className="date-section" aria-label="Выберите дату">
          <div className="section-heading">
            <h2>Дата</h2>
            <span>Asia / Tashkent</span>
          </div>
          <div className="date-list">
            {dates.map((day) => (
              <button
                className={`date-option${date === day ? " selected" : ""}`}
                key={day}
                type="button"
                aria-pressed={date === day}
                onClick={() => setDate(day)}
              >
                <span>{formatDay(day)}</span>
                <span className="date-number">{day.slice(-2)}</span>
              </button>
            ))}
          </div>
          <label className="custom-date">
            <span>Или выберите другую дату</span>
            <input
              type="date"
              value={date}
              onChange={(event) => {
                if (event.target.value) setDate(event.target.value);
              }}
            />
          </label>
        </section>

        <section className="slots-section" aria-label="Свободное время">
          <div className="section-heading">
            <h2>Свободное время</h2>
            {visibleLoading ? <span className="loading-label">Обновляем…</span> : null}
          </div>

          {visibleLoading ? (
            <div className="slots-grid" aria-live="polite" aria-busy="true">
              {Array.from({ length: 6 }, (_, index) => (
                <span className="slot-skeleton" key={index} />
              ))}
            </div>
          ) : visibleError ? (
            <div className="message-box error-message" role="alert">{visibleError}</div>
          ) : slots.length === 0 ? (
            <div className="message-box empty-message">
              <span className="empty-icon" aria-hidden="true">⌁</span>
              <strong>Свободного времени нет</strong>
              <span>Выберите другой день — возможно, там найдётся удобный слот.</span>
            </div>
          ) : (
            <div className="slots-grid" aria-live="polite">
              {slots.map((slot) => (
                <button
                  className={`slot-option${selectedSlot === slot ? " selected" : ""}`}
                  key={slot}
                  type="button"
                  aria-pressed={selectedSlot === slot}
                  onClick={() => setSelectedSlot(slot)}
                >
                  {slot}
                </button>
              ))}
            </div>
          )}
        </section>

        <footer className="booking-footer">
          <span><span className="footer-dot" /> Быстро · удобно · бесплатно</span>
          <span>Время указано по Ташкенту</span>
        </footer>
      </section>
      <p className="page-caption">Хороший день начинается с удобной записи.</p>
    </main>
  );
}
