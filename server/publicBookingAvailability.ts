import { addDays, format, parseISO } from "date-fns";
import { formatInTimeZone, zonedTimeToUtc } from "date-fns-tz";
import type { BookedWindow } from "./bookedWindows";

const zone = "Europe/Athens";
export function calendarRange(from: string, to: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) throw new Error("Invalid date range");
  const start = zonedTimeToUtc(from + "T00:00:00", zone);
  const end = zonedTimeToUtc(to + "T00:00:00", zone);
  if (!Number.isFinite(+start) || !Number.isFinite(+end) ||
      formatInTimeZone(start, zone, "yyyy-MM-dd") !== from || formatInTimeZone(end, zone, "yyyy-MM-dd") !== to ||
      end <= start || +end - +start > 94 * 86400000) throw new Error("Invalid date range");
  return { start, end };
}

// Only publish occupied hour labels. No booking IDs or customer details leave the server.
export function busyHours(from: string, to: string, windows: BookedWindow[]) {
  calendarRange(from, to);
  const days: Record<string, string[]> = {};
  for (let day = from; day < to; day = format(addDays(parseISO(day), 1), "yyyy-MM-dd")) {
    const hours: string[] = [];
    for (let hour = 8; hour < 20; hour++) {
      const label = String(hour).padStart(2, "0") + ":00";
      const next = String(hour + 1).padStart(2, "0") + ":00";
      const start = +zonedTimeToUtc(day + "T" + label + ":00", zone);
      const end = +zonedTimeToUtc(day + "T" + next + ":00", zone);
      if (windows.some((w) => w.start < end && w.end > start)) hours.push(label);
    }
    if (hours.length) days[day] = hours;
  }
  return days;
}

export function overlapsWindows(start: number, end: number, windows: BookedWindow[]) {
  if (start === end) return windows.some((window) => window.start <= start && window.end > start);
  return windows.some((window) => window.start < end && window.end > start);
}
