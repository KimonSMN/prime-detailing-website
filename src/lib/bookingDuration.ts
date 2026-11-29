const athensDate = new Intl.DateTimeFormat("en", {
  timeZone: "Europe/Athens",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function isExtraStaffPeriod(appointmentDate: string | Date) {
  if (typeof appointmentDate === "string") {
    return appointmentDate >= "2026-12-07" && appointmentDate <= "2026-12-31";
  }

  const parts = athensDate.formatToParts(appointmentDate);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  return isExtraStaffPeriod(`${year}-${month}-${day}`);
}

export function scheduledServiceMinutes(minutes: number, extraStaff: boolean) {
  return extraStaff ? Math.ceil(minutes / 120) * 60 : minutes;
}

export function scheduledAddonMinutes(minutes: number, extraStaff: boolean, slug: string | null | undefined) {
  if (slug === "engineBay" || slug === "headlightRestoration" || slug === "windowCoating") return minutes;
  return extraStaff && minutes <= 60 ? 0 : scheduledServiceMinutes(minutes, extraStaff);
}
