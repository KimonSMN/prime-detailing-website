import { addDays, addMonths, format, parseISO } from "date-fns";
import { athensDateKey } from "./earningsProgression";
import type { AdminBooking, AdminData, CoatingAction, VehicleCoating } from "./testingAdminData";

export const coatingTypes = ["Paint / exterior", "Wheels", "Glass", "Trim", "Leather", "Fabric"] as const;
export const coatingToday = () => athensDateKey(new Date());
export function coatingsForVisit(coatings: VehicleCoating[], booking: AdminBooking, vehicleId?: string): VehicleCoating[] {
  return coatings.filter(c => c.clientId === booking.clientId && (c.sourceBookingId === booking.id ||
    (!c.sourceBookingId && !!vehicleId && c.vehicleId === vehicleId && c.appliedOn === booking.date)));
}
export type LongevityInput = { min: string; max: string; unit: "months" | "years" };
export const emptyLongevity = (): LongevityInput => ({ min: "", max: "", unit: "years" });
export function parseLongevity(input: LongevityInput): { longevityMinMonths: number | null; longevityMaxMonths: number | null } | undefined {
  if (!input.min && !input.max) return { longevityMinMonths: null, longevityMaxMonths: null };
  if (!input.min) return undefined;
  const factor = input.unit === "years" ? 12 : 1;
  const months = (value: string) => {
    const raw = Number(value) * factor, rounded = Math.round(raw);
    return Number.isFinite(raw) && Math.abs(raw - rounded) < 0.0001 && rounded >= 1 && rounded <= 1200 ? rounded : NaN;
  };
  const min = months(input.min), max = input.max ? months(input.max) : null;
  if (!Number.isFinite(min) || (max !== null && (!Number.isFinite(max) || max < min))) return undefined;
  return { longevityMinMonths: min, longevityMaxMonths: max === min ? null : max };
}
export function longevityInput(min?: number | null, max?: number | null): LongevityInput {
  if (!min) return emptyLongevity();
  const unit = min % 12 === 0 && (!max || max % 12 === 0) ? "years" : "months";
  const factor = unit === "years" ? 12 : 1;
  return { min: String(min / factor), max: max ? String(max / factor) : "", unit };
}
export function longevityLabel(min?: number | null, max?: number | null): string {
  if (!min) return "Not recorded";
  const years = min % 12 === 0 && (!max || max % 12 === 0);
  const factor = years ? 12 : 1, start = min / factor, end = max ? max / factor : null;
  const single = !end || end === start;
  return (end && !single ? `${start}–${end}` : String(start)) + " " + (years ? (start === 1 && single ? "year" : "years") : (start === 1 && single ? "month" : "months"));
}
export const coatingDueDate = (date: string) => format(addMonths(parseISO(date), 6), "yyyy-MM-dd");
export function coatingPriority(due: string, today: string): "Overdue" | "Due today" | "Due soon" | "Upcoming" {
  if (due < today) return "Overdue";
  if (due === today) return "Due today";
  return due <= format(addDays(parseISO(today), 30), "yyyy-MM-dd") ? "Due soon" : "Upcoming";
}
export function localCoatingChange(data: AdminData, action: CoatingAction): AdminData {
  const rows = data.coatings ?? [];
  if (action.action === "delete") return { ...data, coatings: rows.filter(c => c.id !== action.id) };
  if (action.action === "create" || action.action === "update") {
    const old = rows.find(c => c.id === action.id);
    const row: VehicleCoating = { ...old, id: action.id, clientId: action.clientId, vehicleId: action.vehicleId,
      coatingType: action.coatingType, appliedOn: action.appliedOn, notes: action.notes, events: old?.events ?? [],
      nextDue: coatingDueDate(old?.lastMaintainedOn ?? action.appliedOn),
      longevityMinMonths: action.longevityMinMonths === undefined ? old?.longevityMinMonths : action.longevityMinMonths,
      longevityMaxMonths: action.longevityMaxMonths === undefined ? old?.longevityMaxMonths : action.longevityMaxMonths };
    return { ...data, coatings: [...rows.filter(c => c.id !== row.id), row] };
  }
  if (!("date" in action)) return data;
  return { ...data, coatings: rows.map(c => c.id !== action.id ? c : action.action === "contacted"
    ? { ...c, lastContactedOn: c.lastContactedOn && c.lastContactedOn > action.date ? c.lastContactedOn : action.date,
      events: [...c.events, { type: "contacted", date: action.date }] }
    : { ...c, lastMaintainedOn: action.date, nextDue: coatingDueDate(action.date),
      events: [...c.events, { type: "maintained", date: action.date }] }) };
}
