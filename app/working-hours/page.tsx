"use client";

import { useState } from "react";

type Slot = { weekday: number; start_time: string; end_time: string };
type LoadedSlot = { weekday: number; start_time: string; end_time: string };

const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function WorkingHoursPage() {
  const [staffId, setStaffId] = useState("1");
  const [token, setToken] = useState("");
  const [slots, setSlots] = useState<Slot[]>([
    { weekday: 1, start_time: "09:00", end_time: "18:00" },
  ]);
  const [dayOff, setDayOff] = useState("");
  const [loadedDaysOff, setLoadedDaysOff] = useState<string[]>([]);
  const [message, setMessage] = useState("");

  const apiUrl = process.env.NEXT_PUBLIC_WORKING_HOURS_API_URL || "http://localhost:4005";

  async function apiRequest(path: string, method: string, body?: object) {
    const response = await fetch(`${apiUrl}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
    return data;
  }

  async function loadSchedule() {
    try {
      setMessage("Loading...");
      const data = await apiRequest(`/api/staff/${staffId}/working-hours`, "GET");
      setSlots(data.schedule.map((slot: LoadedSlot) => ({
        weekday: slot.weekday,
        start_time: slot.start_time.slice(0, 5),
        end_time: slot.end_time.slice(0, 5),
      })));
      setLoadedDaysOff(data.days_off);
      setMessage(`Loaded ${data.schedule.length} interval(s) and ${data.days_off.length} day(s) off`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to load schedule");
    }
  }

  async function saveSchedule() {
    try {
      setMessage("Saving...");
      await apiRequest(`/api/staff/${staffId}/working-hours`, "PUT", { schedule: slots });
      setMessage("Schedule saved");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to save schedule");
    }
  }

  async function addDayOff() {
    try {
      setMessage("Adding day off...");
      await apiRequest(`/api/staff/${staffId}/days-off`, "POST", { date: dayOff });
      setMessage("Day off added");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to add day off");
    }
  }

  function updateSlot(index: number, field: keyof Slot, value: string | number) {
    setSlots((current) => current.map((slot, slotIndex) =>
      slotIndex === index ? { ...slot, [field]: value } : slot
    ));
  }

  return (
    <main style={{ maxWidth: 720, margin: "40px auto", padding: "0 20px" }}>
      <h1>Ish jadvali</h1>
      <label>
        Staff ID
        <input value={staffId} onChange={(event) => setStaffId(event.target.value)} />
      </label>
      <label>
        JWT token (optional if auth is disabled)
        <input type="password" value={token} onChange={(event) => setToken(event.target.value)} />
      </label>

      <section>
        <h2>Weekly schedule</h2>
        {slots.map((slot, index) => (
          <div key={index} style={{ display: "flex", gap: 8, marginBottom: 8 }}>
            <select
              value={slot.weekday}
              onChange={(event) => updateSlot(index, "weekday", Number(event.target.value))}
            >
              {weekdays.map((name, weekday) => <option key={weekday} value={weekday}>{name}</option>)}
            </select>
            <input type="time" value={slot.start_time} onChange={(event) => updateSlot(index, "start_time", event.target.value)} />
            <input type="time" value={slot.end_time} onChange={(event) => updateSlot(index, "end_time", event.target.value)} />
            <button type="button" onClick={() => setSlots((current) => current.filter((_, i) => i !== index))}>Remove</button>
          </div>
        ))}
        <button type="button" onClick={() => setSlots((current) => [
          ...current,
          { weekday: 1, start_time: "09:00", end_time: "18:00" },
        ])}>Add interval</button>
        <button type="button" onClick={saveSchedule}>Save schedule</button>
        <button type="button" onClick={loadSchedule}>Load schedule</button>
      </section>

      <section>
        <h2>Day off</h2>
        <input type="date" value={dayOff} onChange={(event) => setDayOff(event.target.value)} />
        <button type="button" onClick={addDayOff}>Add day off</button>
        {loadedDaysOff.length > 0 && (
          <p>Days off: {loadedDaysOff.join(", ")}</p>
        )}
      </section>
      {message && <p role="status">{message}</p>}
    </main>
  );
}
