import { addDays, addMonths, format, parseISO } from "date-fns";
import { athensDateKey } from "./earningsProgression";
import type { AdminBooking, AdminData, CoatingAction, VehicleCoating } from "./testingAdminData";

export const coatingTypes = ["Paint / exterior", "Wheels", "Glass", "Trim", "Leather", "Fabric"] as const;
export const coatingToday = () => athensDateKey(new Date());
export type CoatingProductInput = { name: string; months: string };
export const coatingProductInput = (coating?: { productName?: string | null; longevityMinMonths?: number | null }): CoatingProductInput =>
  ({ name: coating?.productName ?? "", months: coating?.longevityMinMonths ? String(coating.longevityMinMonths) : "" });
export function parseCoatingProduct(value: CoatingProductInput, previous?: { longevityMinMonths?: number | null; longevityMaxMonths?: number | null }) {
  const name = value.name.trim();
  const months = value.months === "" ? null : Number(value.months);
  if (name.length > 100 || (months !== null && (!Number.isInteger(months) || months < 1 || months > 1200))) return undefined;
  return { productName: name || null, longevityMinMonths: months,
    // Keep an older range intact until its longevity is changed.
    longevityMaxMonths: months === (previous?.longevityMinMonths ?? null) ? previous?.longevityMaxMonths ?? null : null };
}
export const monthlyLongevityLabel = (months?: number | null) => months ? months + (months === 1 ? " month" : " months") : "Not recorded";
export function coatingsForVisit(coatings: VehicleCoating[], booking: AdminBooking, vehicleId?: string): VehicleCoating[] {
  return coatings.filter(c => c.clientId === booking.clientId && (c.sourceBookingId === booking.id ||
    (!c.sourceBookingId && !!vehicleId && c.vehicleId === vehicleId && c.appliedOn === booking.date)));
}
export const coatingDueDate = (date: string) => format(addMonths(parseISO(date), 6), "yyyy-MM-dd");
// Longevity runs from application, even when maintenance has been performed.
export function coatingExpiryDate(coating: VehicleCoating): string | null {
  const months = coating.longevityMinMonths;
  return months && months > 0 ? format(addMonths(parseISO(coating.appliedOn), months), "yyyy-MM-dd") : null;
}
export function activeCoatings(coatings: VehicleCoating[], today: string): VehicleCoating[] {
  return coatings.filter(c => { const expiry = coatingExpiryDate(c); return !expiry || expiry >= today; });
}
export type CoatedVehicle = { clientId: string; vehicleId: string; coatings: VehicleCoating[]; nextDue: string | null };
export function coatedVehicles(coatings: VehicleCoating[], today: string): CoatedVehicle[] {
  const groups = new Map<string, CoatedVehicle>();
  for (const c of activeCoatings(coatings, today)) {
    const key = JSON.stringify([c.clientId, c.vehicleId]);
    const group = groups.get(key) ?? { clientId: c.clientId, vehicleId: c.vehicleId, coatings: [], nextDue: null };
    group.coatings.push(c);
    const expiry = coatingExpiryDate(c);
    if ((!expiry || c.nextDue <= expiry) && (!group.nextDue || c.nextDue < group.nextDue)) group.nextDue = c.nextDue;
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => (a.nextDue ?? "9999").localeCompare(b.nextDue ?? "9999") ||
    a.clientId.localeCompare(b.clientId) || a.vehicleId.localeCompare(b.vehicleId));
}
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
      longevityMaxMonths: action.longevityMaxMonths === undefined ? old?.longevityMaxMonths : action.longevityMaxMonths,
      productName: action.productName === undefined ? old?.productName : action.productName };
    return { ...data, coatings: [...rows.filter(c => c.id !== row.id), row] };
  }
  if (!("date" in action)) return data;
  return { ...data, coatings: rows.map(c => c.id !== action.id ? c : action.action === "contacted"
    ? { ...c, lastContactedOn: c.lastContactedOn && c.lastContactedOn > action.date ? c.lastContactedOn : action.date,
      events: [...c.events, { type: "contacted", date: action.date }] }
    : { ...c, lastMaintainedOn: action.date, nextDue: coatingDueDate(action.date),
      events: [...c.events, { type: "maintained", date: action.date }] }) };
}
