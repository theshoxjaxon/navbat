import { calculateAvailableSlots } from "./calculate-available-slots";

describe("calculateAvailableSlots", () => {
  const future = new Date("2026-12-21T00:00:00.000Z");
  const base = {
    date: "2026-12-22",
    workStart: "09:00",
    workEnd: "12:00",
    durationMinutes: 60,
    slotIntervalMinutes: 30,
    now: future,
  };

  it("returns only slots that do not overlap an existing booking", () => {
    const slots = calculateAvailableSlots({
      ...base,
      bookings: [{ startTime: "10:00", endTime: "10:30", status: "confirmed" }],
    });

    expect(slots).toEqual(["09:00", "10:30", "11:00"]);
  });

  it("does not include a start time when the whole service will not fit", () => {
    const slots = calculateAvailableSlots({
      ...base,
      workStart: "10:00",
      workEnd: "11:30",
      durationMinutes: 60,
      bookings: [],
    });

    expect(slots).toEqual(["10:00", "10:30"]);
  });

  it("allows bookings to touch exactly at their boundaries", () => {
    const slots = calculateAvailableSlots({
      ...base,
      workStart: "09:00",
      workEnd: "11:00",
      durationMinutes: 30,
      bookings: [
        { startTime: "09:30", endTime: "10:00" },
        { startTime: "10:00", endTime: "10:30" },
      ],
    });

    expect(slots).toEqual(["09:00", "10:30"]);
  });

  it("returns no slots when active bookings fill the whole shift", () => {
    const slots = calculateAvailableSlots({
      ...base,
      workStart: "09:00",
      workEnd: "10:00",
      durationMinutes: 30,
      bookings: [{ startTime: "09:00", endTime: "10:00", status: "pending" }],
    });

    expect(slots).toEqual([]);
  });

  it("returns no slots on a day without a shift", () => {
    expect(
      calculateAvailableSlots({
        ...base,
        workStart: null,
        workEnd: null,
        bookings: [],
      }),
    ).toEqual([]);
  });

  it("removes slots that have already started today in Tashkent", () => {
    const slots = calculateAvailableSlots({
      ...base,
      date: "2026-12-21",
      workStart: "10:00",
      workEnd: "12:00",
      durationMinutes: 30,
      now: new Date("2026-12-21T05:15:00.000Z"),
      bookings: [],
    });

    expect(slots).toEqual(["10:30", "11:00", "11:30"]);
  });

  it("returns no slots for a past date", () => {
    const slots = calculateAvailableSlots({
      ...base,
      date: "2026-12-20",
      bookings: [],
    });

    expect(slots).toEqual([]);
  });

  it("ignores cancelled bookings", () => {
    const slots = calculateAvailableSlots({
      ...base,
      workStart: "09:00",
      workEnd: "10:00",
      durationMinutes: 30,
      bookings: [{ startTime: "09:00", endTime: "10:00", status: "cancelled" }],
    });

    expect(slots).toEqual(["09:00", "09:30"]);
  });
});
