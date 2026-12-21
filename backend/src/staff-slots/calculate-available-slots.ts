export type BookingInterval = {
  startTime: string;
  endTime: string;
  status?: string;
};

export type CalculateAvailableSlotsInput = {
  date: string;
  workStart: string | null;
  workEnd: string | null;
  durationMinutes: number;
  bookings: BookingInterval[];
  now: Date;
  slotIntervalMinutes?: number;
};

const ACTIVE_BOOKING_STATUSES = new Set(["pending", "confirmed", "in_progress"]);
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

function toMinutes(value: string) {
  if (value === "24:00") return 24 * 60;
  const match = TIME_PATTERN.exec(value);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function toClock(minutes: number) {
  const hours = Math.floor(minutes / 60).toString().padStart(2, "0");
  const remainder = (minutes % 60).toString().padStart(2, "0");
  return `${hours}:${remainder}`;
}

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function getTashkentDateTime(date: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tashkent",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));

  return {
    date: `${values.year}-${values.month}-${values.day}`,
    minutes:
      Number(values.hour) * 60 +
      Number(values.minute) +
      Number(values.second) / 60,
  };
}

export function calculateAvailableSlots({
  date,
  workStart,
  workEnd,
  durationMinutes,
  bookings,
  slotIntervalMinutes = 30,
  now,
}: CalculateAvailableSlotsInput): string[] {
  if (!isValidDate(date) || !workStart || !workEnd) return [];
  if (Number.isNaN(now.getTime())) return [];
  if (
    !Number.isInteger(durationMinutes) ||
    durationMinutes <= 0 ||
    !Number.isInteger(slotIntervalMinutes) ||
    slotIntervalMinutes <= 0
  ) {
    return [];
  }

  const start = toMinutes(workStart);
  const end = toMinutes(workEnd);
  if (start === null || end === null || end <= start) return [];

  const current = getTashkentDateTime(now);
  if (date < current.date) return [];
  const earliestStart = current.date === date ? current.minutes : start;
  const intervals = bookings
    .filter(
      ({ status }) => status === undefined || ACTIVE_BOOKING_STATUSES.has(status),
    )
    .map(({ startTime, endTime }) => ({
      start: toMinutes(startTime),
      end: toMinutes(endTime),
    }))
    .filter(
      (interval): interval is { start: number; end: number } =>
        interval.start !== null &&
        interval.end !== null &&
        interval.end > interval.start,
    );

  const available: string[] = [];
  for (
    let slotStart = start;
    slotStart + durationMinutes <= end;
    slotStart += slotIntervalMinutes
  ) {
    const slotEnd = slotStart + durationMinutes;
    if (slotStart < earliestStart) continue;

    const overlapsBooking = intervals.some(
      (booking) => slotStart < booking.end && slotEnd > booking.start,
    );
    if (!overlapsBooking) available.push(toClock(slotStart));
  }

  return available;
}
