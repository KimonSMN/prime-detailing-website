import { addDays, addMonths, format, parseISO } from "date-fns";
import { athensDateKey } from "./earningsProgression";
import type { AdminBooking, AdminData, CoatingAction, VehicleCoating } from "./testingAdminData";

export const coatingTypes = ["Paint / exterior", "Wheels", "Glass", "Trim", "Leather", "Fabric"] as const;
export const coatingToday = () => athensDateKey(new Date());
export const annualCoatingServiceId = "c0a71000-0000-4000-8000-000000000001";
export const isAnnualCoatingService = (id?: string) => id === annualCoatingServiceId;
export const annualCoatingDueDate = (date: string) => format(addMonths(parseISO(date), 12), "yyyy-MM-dd");
export function coatingScheduledDue(coating: Pick<VehicleCoating, "nextDue" | "skippedMaintenanceDates">): string {
  const lastSkip = (coating.skippedMaintenanceDates ?? []).reduce<string | null>(
    (latest, date) => !latest || date > latest ? date : latest, null);
  return lastSkip ? coatingDueDate(lastSkip) : coating.nextDue;
}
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
export function coatingExpiryDate(coating: Pick<VehicleCoating, "appliedOn" | "longevityMinMonths">): string | null {
  const months = coating.longevityMinMonths;
  return months && months > 0 ? format(addMonths(parseISO(coating.appliedOn), months), "yyyy-MM-dd") : null;
}
export function coatingRecommendation(nextDue: string, expiry: string | null, today?: string): { kind: "maintenance" | "reapply"; date: string } {
  return expiry && (nextDue >= expiry || (today && today >= expiry)) ? { kind: "reapply", date: expiry } : { kind: "maintenance", date: nextDue };
}
export function coatingRecommendationAfterSkip(coating: VehicleCoating, today?: string) {
  return coatingRecommendation(coatingDueDate(coatingScheduledDue(coating)), coatingExpiryDate(coating), today);
}
export function activeCoatings(coatings: VehicleCoating[], today: string): VehicleCoating[] {
  return coatings.filter(c => { const expiry = coatingExpiryDate(c); return !expiry || expiry >= today; });
}
export function maintenanceOptions(coatings: VehicleCoating[], clientId: string, vehicleId: string, date: string) {
  return activeCoatings(coatings, date).filter(c => c.clientId === clientId && c.vehicleId === vehicleId && c.appliedOn <= date &&
    (!coatingExpiryDate(c) || coatingExpiryDate(c)! > date))
    .map(c => ({ coating: c, nextAnnualDue: annualCoatingDueDate(date),
      canRemindAgain: !coatingExpiryDate(c) || coatingExpiryDate(c)! > annualCoatingDueDate(date) }));
}
export function localAnnualMaintenance(data: AdminData, booking: AdminBooking): AdminData {
  const ids = new Set(isAnnualCoatingService(booking.serviceId) && booking.status === "Completed" ? booking.maintenanceCoatingIds ?? [] : []);
  return { ...data, coatings: (data.coatings ?? []).map(c => {
    const existing = c.events.find(e => e.bookingId === booking.id);
    if ((!ids.has(c.id) && !existing) || (ids.has(c.id) && existing?.date === booking.date)) return c;
    const events = c.events.filter(e => e.bookingId !== booking.id);
    if (ids.has(c.id)) events.push({ type: "maintained", date: booking.date, bookingId: booking.id });
    const annualDates = events.filter(e => e.bookingId).map(e => e.date).sort();
    const annualMaintainedOn = annualDates[annualDates.length - 1] ?? null;
    const baseline = c.lastMaintainedOn ?? c.appliedOn;
    const nextDue = annualMaintainedOn && annualMaintainedOn >= baseline
      ? annualCoatingDueDate(annualMaintainedOn) : coatingDueDate(baseline);
    return { ...c, events, annualMaintainedOn, nextDue,
      skippedMaintenanceDates: nextDue === c.nextDue ? c.skippedMaintenanceDates : [] };
  }) };
}
export type CoatedVehicle = { clientId: string; vehicleId: string; coatings: VehicleCoating[]; expiredForReapplication: VehicleCoating[]; nextDue: string | null; reapplyOn: string | null };
export const nextCoatingAction = (vehicle: CoatedVehicle) =>
  [vehicle.nextDue, vehicle.reapplyOn].filter((date): date is string => !!date).sort()[0] ?? null;
export function coatedVehicles(coatings: VehicleCoating[], today: string): CoatedVehicle[] {
  const groups = new Map<string, CoatedVehicle>();
  const latest = new Map<string, string>();
  const areaKey = (c: VehicleCoating) => JSON.stringify([c.clientId, c.vehicleId, c.coatingType.trim().toLowerCase()]);
  for (const c of coatings) {
    const key = areaKey(c);
    if (!latest.has(key) || latest.get(key)! < c.appliedOn) latest.set(key, c.appliedOn);
  }
  for (const c of coatings) {
    const expiry = coatingExpiryDate(c);
    const expired = !!expiry && expiry < today;
    // Keep a reapplication suggestion for the latest application in each area.
    // A newer application supersedes the older suggestion.
    if (expired && latest.get(areaKey(c))! > c.appliedOn) continue;
    const key = JSON.stringify([c.clientId, c.vehicleId]);
    const group = groups.get(key) ?? { clientId: c.clientId, vehicleId: c.vehicleId, coatings: [], expiredForReapplication: [], nextDue: null, reapplyOn: null };
    if (expired) {
      group.expiredForReapplication.push(c);
      if (!group.reapplyOn || expiry! < group.reapplyOn) group.reapplyOn = expiry;
      groups.set(key, group);
      continue;
    }
    group.coatings.push(c);
    const recommendation = coatingRecommendation(coatingScheduledDue(c), expiry, today);
    if (recommendation.kind === "maintenance" && (!group.nextDue || recommendation.date < group.nextDue)) group.nextDue = recommendation.date;
    if (recommendation.kind === "reapply" && (!group.reapplyOn || recommendation.date < group.reapplyOn)) group.reapplyOn = recommendation.date;
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => (nextCoatingAction(a) ?? "9999").localeCompare(nextCoatingAction(b) ?? "9999") ||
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
  if (action.action === "set_next_due") {
    return { ...data, coatings: rows.map(c => c.id !== action.id ? c : { ...c, nextDue: action.date, skippedMaintenanceDates: [] }) };
  }
  if (action.action === "skip_maintenance" || action.action === "undo_maintenance_skip") {
    return { ...data, coatings: rows.map(c => c.id !== action.id ? c : { ...c,
      skippedMaintenanceDates: action.action === "skip_maintenance"
        ? [...new Set([...(c.skippedMaintenanceDates ?? []), action.date])]
        : (c.skippedMaintenanceDates ?? []).filter(date => date !== action.date) }) };
  }
  if (action.action === "create" || action.action === "update") {
    const old = rows.find(c => c.id === action.id);
    const row: VehicleCoating = { ...old, id: action.id, clientId: action.clientId, vehicleId: action.vehicleId,
      coatingType: action.coatingType, appliedOn: action.appliedOn, notes: action.notes, events: old?.events ?? [],
      nextDue: old && old.appliedOn === action.appliedOn ? old.nextDue :
        old?.annualMaintainedOn && old.annualMaintainedOn >= (old.lastMaintainedOn ?? action.appliedOn)
          ? annualCoatingDueDate(old.annualMaintainedOn) : coatingDueDate(old?.lastMaintainedOn ?? action.appliedOn),
      longevityMinMonths: action.longevityMinMonths === undefined ? old?.longevityMinMonths : action.longevityMinMonths,
      longevityMaxMonths: action.longevityMaxMonths === undefined ? old?.longevityMaxMonths : action.longevityMaxMonths,
      productName: action.productName === undefined ? old?.productName : action.productName };
    if (old && old.nextDue !== row.nextDue) row.skippedMaintenanceDates = [];
    return { ...data, coatings: [...rows.filter(c => c.id !== row.id), row] };
  }
  if (!("date" in action)) return data;
  return { ...data, coatings: rows.map(c => c.id !== action.id ? c : action.action === "contacted"
    ? { ...c, lastContactedOn: c.lastContactedOn && c.lastContactedOn > action.date ? c.lastContactedOn : action.date,
      events: [...c.events, { type: "contacted", date: action.date }] }
    : { ...c, lastMaintainedOn: action.date, nextDue: coatingDueDate(action.date), skippedMaintenanceDates: [],
      events: [...c.events, { type: "maintained", date: action.date }] }) };
}
