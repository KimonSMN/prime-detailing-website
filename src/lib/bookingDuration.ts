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

export function scheduledServiceMinutes(minutes: number, extraStaff: boolean) {
  return extraStaff ? Math.ceil(minutes / 120) * 60 : minutes;
}

export function scheduledAddonMinutes(minutes: number, extraStaff: boolean, slug: string | null | undefined) {
  if (slug === "engineBay" || slug === "headlightRestoration" || slug === "windowCoating") return minutes;
  return extraStaff && minutes <= 60 ? 0 : scheduledServiceMinutes(minutes, extraStaff);
}


const morningBookingTimes = ["08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00"];
const maintenanceBookingTimes = [...morningBookingTimes, "17:00"];
const extraStaffBookingTimes = [...maintenanceBookingTimes, "18:00", "19:00"];

export function getBookingStartTimes(date: string | Date, maintenance = false): readonly string[] {
  if (isExtraStaffPeriod(date)) return extraStaffBookingTimes;
  return maintenance ? maintenanceBookingTimes : morningBookingTimes;
}
