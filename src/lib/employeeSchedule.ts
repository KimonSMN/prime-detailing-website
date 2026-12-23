import type { AdminBooking } from "./testingAdminData";
import { parseISO } from "date-fns";

export function employeeCalendarDayState(date: string, today: string, blockedDates: string[]) {
  if (date < today) return "past";
  if (blockedDates.includes(date)) return "blocked";
  if (parseISO(date).getDay() === 0) return "closed";
  return "available";
}

export function activeAppointments(bookings: AdminBooking[]) {
  return bookings.filter(b => !b.hidden && (b.status === "Pending" || b.status === "Confirmed"));
}

export function appointmentMinutes(booking: AdminBooking) {
  const [hours, minutes] = booking.time.split(":").map(Number);
  return hours * 60 + minutes;
}

export function scheduleBounds(bookings: AdminBooking[]) {
  const starts = bookings.map(appointmentMinutes);
  const ends = bookings.map(b => Math.min(1440, appointmentMinutes(b) + (b.estimatedMinutes ?? 120)));
  return { start: Math.max(0, Math.floor(Math.min(480, ...starts) / 120) * 120),
    end: Math.min(1440, Math.ceil(Math.max(1200, ...ends) / 120) * 120) };
}

// Group overlapping appointments so each remains visible in the calendar.
export function layoutAppointments(bookings: AdminBooking[]) {
  const result: { booking: AdminBooking; start: number; end: number; lane: number; lanes: number }[] = [];
  let group: typeof result = [];
  let groupEnd = -1;
  let laneEnds: number[] = [];
  function finish() {
    for (const item of group) item.lanes = laneEnds.length;
    result.push(...group);
    group = []; laneEnds = []; groupEnd = -1;
  }
  for (const booking of [...bookings].sort((a,b) => appointmentMinutes(a) - appointmentMinutes(b) || a.id.localeCompare(b.id))) {
    const start = appointmentMinutes(booking);
    const end = Math.min(1440, start + Math.max(45, booking.estimatedMinutes ?? 120));
    if (start >= groupEnd && group.length) finish();
    let lane = laneEnds.findIndex(t => t <= start);
    if (lane < 0) lane = laneEnds.length;
    laneEnds[lane] = end;
    groupEnd = Math.max(groupEnd, end);
    group.push({ booking, start, end, lane, lanes: 0 });
  }
  finish();
  return result;
}

export function appointmentDuration(booking: AdminBooking) {
  const minutes = booking.estimatedMinutes;
  if (!minutes || minutes < 1) return booking.duration || "—";
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  const parts = [];
  if (hours) parts.push(hours + (hours === 1 ? " hour" : " hours"));
  if (remainder) parts.push(remainder + (remainder === 1 ? " minute" : " minutes"));
  return parts.join(" ");
}
