const athensDate = new Intl.DateTimeFormat("en", {
  timeZone: "Europe/Athens",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function athensDateKey(appointmentDate: Date) {
  const parts = athensDate.formatToParts(appointmentDate);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  return `${year}-${month}-${day}`;
}

export function isExtraStaffPeriod(appointmentDate: string | Date) {
  const date = typeof appointmentDate === "string" ? appointmentDate : athensDateKey(appointmentDate);
  return date >= "2026-12-07" && date <= "2026-12-31";
}

// Supabase durations are the actual minutes to reserve, including zero.
export function scheduledServiceMinutes(minutes: number, _extraStaff: boolean) {
  return Number.isFinite(minutes) ? Math.max(0, minutes) : 0;
}

export function scheduledAddonMinutes(minutes: number, extraStaff: boolean, _slug: string | null | undefined) {
  return scheduledServiceMinutes(minutes, extraStaff);
}

// Show the same start-time choices for every service and date.
const bookingStartTimes = [
  "08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00",
  "17:00", "18:00", "19:00",
];

export function getBookingStartTimes(_date: string | Date, _maintenance = false): readonly string[] {
  return bookingStartTimes;
}

// A booking may pause during quiet hours from 15:00 to 17:00.
export function fitsBookingDay(time: string, durationMinutes: number): boolean {
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  if (!match || !Number.isFinite(durationMinutes) || durationMinutes < 0) return false;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return false;
  const start = hours * 60 + minutes;
  const open = 8 * 60;
  const quietStart = 15 * 60;
  const quietEnd = 17 * 60;
  const close = 20 * 60;
  if (start < open || start >= close || (start >= quietStart && start < quietEnd)) return false;
  const remaining = start < quietStart
    ? quietStart - start + close - quietEnd
    : close - start;
  return durationMinutes <= remaining;
}
