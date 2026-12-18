import { addDays, addMonths, format, parseISO } from "date-fns";
import { athensDateKey } from "./earningsProgression";
import type { AdminData, CoatingAction, VehicleCoating } from "./testingAdminData";

export const coatingTypes = ["Paint / exterior", "Wheels", "Glass", "Trim", "Leather", "Fabric"] as const;
export const coatingToday = () => athensDateKey(new Date());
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
      nextDue: coatingDueDate(old?.lastMaintainedOn ?? action.appliedOn) };
    return { ...data, coatings: [...rows.filter(c => c.id !== row.id), row] };
  }
  if (!("date" in action)) return data;
  return { ...data, coatings: rows.map(c => c.id !== action.id ? c : action.action === "contacted"
    ? { ...c, lastContactedOn: c.lastContactedOn && c.lastContactedOn > action.date ? c.lastContactedOn : action.date,
      events: [...c.events, { type: "contacted", date: action.date }] }
    : { ...c, lastMaintainedOn: action.date, nextDue: coatingDueDate(action.date),
      events: [...c.events, { type: "maintained", date: action.date }] }) };
}
