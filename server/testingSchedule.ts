import { zonedTimeToUtc } from "date-fns-tz";
import { parseISO } from "date-fns";
import { getBookingStartTimes } from "../src/lib/bookingDuration.js";

const zone = "Europe/Athens";
export { appointmentWindow } from "../src/lib/bookingSchedule";
export function validStart(date: string, time: string, maintenance: boolean) {
  const day = parseISO(date);
  if (!Number.isFinite(day.getTime()) || day.getDay() === 0 || !getBookingStartTimes(date, maintenance).includes(time)) return false;
  const start = zonedTimeToUtc(date + "T" + time + ":00", zone);
  return Number.isFinite(start.getTime()) && start.getTime() > Date.now();
}
