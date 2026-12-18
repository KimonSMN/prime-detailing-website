import { addDays, format, parseISO } from "date-fns";
import { formatInTimeZone, zonedTimeToUtc } from "date-fns-tz";
import type { BookedWindow } from "./bookedWindows";

const zone = "Europe/Athens";
export type TestingSlot = { time: string; status: "available" | "booked" | "not-enough-time" };
export function testingWindow(date: string, time: string, minutes: number) {
  const start = zonedTimeToUtc(date + "T" + time + ":00", zone);
  if (!Number.isFinite(start.getTime()) || formatInTimeZone(start, zone, "yyyy-MM-dd HH:mm") !== date + " " + time)
    throw new Error("Invalid appointment date");
  let remaining = Math.max(0, minutes);
  let day = date, minute = Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  let end = start;
  for (let i = 0; remaining > 0 && i < 400; i++) {
    if (parseISO(day).getDay() !== 0 && minute < 1200) {
      const used = Math.min(remaining, 1200 - minute);
      remaining -= used;
      const endMinute = minute + used;
      end = zonedTimeToUtc(day + "T" + String(Math.floor(endMinute / 60)).padStart(2, "0") + ":" + String(endMinute % 60).padStart(2, "0") + ":00", zone);
    }
    day = format(addDays(parseISO(day), 1), "yyyy-MM-dd");
    minute = 480;
  }
  if (remaining > 0) throw new Error("Invalid duration");
  const extra = date >= "2026-12-07" && date <= "2026-12-31";
  return { preferredAt: start.toISOString(), occupiedUntil: end.toISOString(),
    durationMinutes: Math.ceil((end.getTime() - start.getTime()) / 60000), capacity: extra ? 2 : 1 };
}

export function testingSlots(date: string, minutes: number, windows: BookedWindow[], blocks: BookedWindow[], now = Date.now()): TestingSlot[] {
  const step = Math.max(60, Math.ceil(minutes / 60) * 60);
  const slots: TestingSlot[] = [];
  for (let start = 480; start < 1200; start += step) {
    const time = String(Math.floor(start / 60)).padStart(2, "0") + ":00";
    const window = testingWindow(date, time, minutes);
    const from = Date.parse(window.preferredAt), until = Math.max(from + 60000, Date.parse(window.occupiedUntil));
    const closed = parseISO(date).getDay() === 0 || from <= now;
    const overlaps = (w: BookedWindow) => w.start < until && w.end > from;
    const events = windows.filter(overlaps).flatMap(w => [
      [Math.max(from, w.start), 1], [Math.min(until, w.end), -1],
    ]).sort((a,b) => a[0] - b[0] || a[1] - b[1]);
    let count = 0, peak = 0;
    for (const [, delta] of events) { count += delta; peak = Math.max(peak, count); }
    const status = closed || (minutes <= 720 && start + minutes > 1200) ? "not-enough-time"
      : peak >= window.capacity ? "booked" : blocks.some(overlaps) ? "not-enough-time" : "available";
    slots.push({ time, status });
  }
  return slots;
}
