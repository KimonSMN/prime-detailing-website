import { formatInTimeZone, zonedTimeToUtc } from "date-fns-tz";
import { addDays, format, parseISO } from "date-fns";
import { isExtraStaffPeriod, scheduledAddonMinutes, scheduledServiceMinutes } from "./bookingDuration";
const zone = "Europe/Athens";
export function durationLabelMinutes(duration: string) {
  const numbers = (duration.match(/\d+/g) ?? ["2"]).map(Number);
  if (/day/i.test(duration)) return Math.max(...numbers) * 480;
  if (/min/i.test(duration)) return numbers[0];
  return numbers[0] * 60;
}

type CalendarBooking = { id: string; date: string; time: string; duration: string; estimatedMinutes?: number; status: string };
export function bookingOverlapCount(current: CalendarBooking, bookings: CalendarBooking[]) {
  if (current.status === "Completed") return 0;
  function windowFor(b: CalendarBooking) {
    return appointmentWindow(b.date, b.time, 0, [], b.estimatedMinutes ?? durationLabelMinutes(b.duration));
  }
  try {
    const window = windowFor(current);
    return bookings.filter((b) => {
      if (b.id === current.id || b.status === "Completed") return false;
      try {
        const other = windowFor(b);
        return window.preferredAt < other.occupiedUntil && other.preferredAt < window.occupiedUntil;
      } catch { return false; }
    }).length;
  } catch { return 0; }
}
export function bookingWorkMinutes(date: string, serviceMinutes: number, addons: { duration_min: number; slug?: string }[]) {
  const extra = isExtraStaffPeriod(date);
  return scheduledServiceMinutes(serviceMinutes, extra) +
    addons.reduce((sum, a) => sum + scheduledAddonMinutes(a.duration_min, extra, a.slug), 0);
}
export function appointmentWindow(date: string, time: string, serviceMinutes: number, addons: { duration_min: number; slug?: string }[], overrideMinutes?: number) {
  const start = zonedTimeToUtc(date + "T" + time + ":00", zone);
  if (!Number.isFinite(start.getTime()) || formatInTimeZone(start, zone, "yyyy-MM-dd HH:mm") !== date + " " + time) throw new Error("Invalid appointment date");
  const extra = isExtraStaffPeriod(date);
  let remaining = overrideMinutes ?? bookingWorkMinutes(date, serviceMinutes, addons);
  if (!Number.isInteger(remaining) || remaining < 0) throw new Error("Invalid appointment duration");
  if (remaining === 0) {
    return { preferredAt: start.toISOString(), occupiedUntil: start.toISOString(), durationMinutes: 0, capacity: extra ? 2 : 1 };
  }
  let day = date;
  let minute = Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  for (let i = 0; i < 400; i++) {
    const weekday = parseISO(day).getDay();
    if (weekday !== 0) {
      for (const [from, to] of [[480, 900], [1020, 1200]]) {
        const begin = Math.max(minute, from);
        if (begin >= to) continue;
        const used = Math.min(remaining, to - begin);
        remaining -= used;
        if (!remaining) {
          const endTime = String(Math.floor((begin + used) / 60)).padStart(2, "0") + ":" + String((begin + used) % 60).padStart(2, "0");
          const end = zonedTimeToUtc(day + "T" + endTime + ":00", zone);
          return { preferredAt: start.toISOString(), occupiedUntil: end.toISOString(), durationMinutes: Math.max(1, Math.ceil((end.getTime() - start.getTime()) / 60000)), capacity: extra ? 2 : 1 };
        }
        minute = to;
      }
    }
    day = format(addDays(parseISO(day), 1), "yyyy-MM-dd");
    minute = 480;
  }
  throw new Error("Appointment duration is too long");
}
