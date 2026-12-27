import { addDays, format, startOfWeek, subDays } from "date-fns";
import { availableBookingAddons, bookingAddons, bookingServiceCategory } from "./testingBookingAddons";

export type BookingStatus = "Pending" | "Confirmed" | "Completed";
export type EmployeeName = "Haris" | "John";
export type WorkStatus = "Scheduled" | "In progress" | "Completed";
export type CatalogItem = {
  id: string;
  type: "service" | "addon";
  name: string;
  description: string;
  price: number;
  duration: string;
  durationMinutes?: number;
  bookingDescription?: string;
  detailDescription?: string;
  included?: { title: string; items: string[] }[];
  category?: "detailing" | "paint";
  enabled: boolean;
  adminOnly?: boolean;
  compatible: string[];
  quote?: boolean;
  sortOrder?: number;
};
export type AdminVehicle = { id: string; name: string; color: string; plate: string; notes: string };
export type VehicleCoating = {
  id: string; clientId: string; vehicleId: string; coatingType: string; appliedOn: string;
  lastMaintainedOn?: string | null; lastContactedOn?: string | null; nextDue: string; notes: string;
  annualMaintainedOn?: string | null;
  sourceBookingId?: string | null;
  productName?: string | null;
  longevityMinMonths?: number | null; longevityMaxMonths?: number | null;
  skippedMaintenanceDates?: string[];
  events: { type: "contacted" | "maintained"; date: string; bookingId?: string }[];
};
export type CoatingPreset = { id: string; name: string; longevityMonths: number };
export type CoatingPresetAction =
  | { action: "save"; id: string; name: string; longevityMonths: number }
  | { action: "delete"; id: string };
export type ChangeCoatingPreset = (action: CoatingPresetAction) => Promise<void>;
export type CoatingAction =
  | { action: "create" | "update"; id: string; clientId: string; vehicleId: string; coatingType: string; appliedOn: string; notes: string;
      longevityMinMonths?: number | null; longevityMaxMonths?: number | null; productName?: string | null }
  | { action: "delete"; id: string }
  | { action: "contacted" | "maintained" | "skip_maintenance" | "undo_maintenance_skip" | "set_next_due"; id: string; date: string };
export type ChangeCoating = (action: CoatingAction) => Promise<void>;
export type AdminClient = {
  id: string;
  name: string;
  email: string;
  phone: string;
  fallbackEmail?: string;
  fallbackPhone?: string;
  nameAliases?: string[];
  emails?: string[];
  phones?: string[];
  deleted?: boolean;
  archived?: boolean;
  reentry?: boolean;
  contactEdited?: boolean;
  vehicle: string;
  profession?: string;
  vehicles?: AdminVehicle[];
};
export type AdminBooking = {
  studioServiceId?: string;
  adminCustomTime?: boolean;
  vehicleSize?: string;
  id: string;
  clientId: string;
  clientName?: string;
  service: string;
  serviceId?: string;
  addons: string[];
  addonNames?: string[];
  date: string;
  time: string;
  price: number;
  duration: string;
  status: BookingStatus;
  receipt: boolean;
  notes: string;
  assignedTo?: EmployeeName;
  workStatus?: WorkStatus;
  estimatedMinutes?: number;
  tip?: number;
  suppressEmail?: boolean;
  notificationEmail?: string;
  vehicleId?: string;
  vehicleName?: string;
  hidden?: boolean;
  dateOnly?: boolean;
  addonDetails?: { id: string; name: string; price: number }[];
  coatingTypesToLog?: string[];
  maintenanceCoatingIds?: string[];
  coatingLongevity?: Record<string, { longevityMinMonths: number | null; longevityMaxMonths: number | null; productName?: string | null }>;
};

export function bookingClientName(data: AdminData, booking: AdminBooking): string {
  return data.clients.find((c) => c.id === booking.clientId)?.name || booking.clientName || "Unknown client";
}
export type AdminData = {
  clients: AdminClient[];
  bookings: AdminBooking[];
  catalog: CatalogItem[];
  employeeBlockedDates?: string[];
  coatings?: VehicleCoating[];
  coatingPresets?: CoatingPreset[];
  clientImportReviews?: { id: string; name: string; email: string; phone: string; vehicle: string; plate: string; candidateIds: string[] }[];
  dismissedClientMatches?: [string, string][];
  employeeSamplesAdded?: boolean;
  bookingAddonsUpdated?: boolean;
};
export type QuickCompletedEntry = { id: string; name: string; vehicle: string; phone: string; email: string;
  date: string; price: number; tip: number; service: string; serviceId?: string; reentry?: boolean };
export type ClientArchiveAction = { action: "restore" | "restore_all" | "promote_reentry"; id?: string };
export type BookingVisibilityAction = { action: "restore" | "restore_all"; id?: string };

export const makeId = () => globalThis.crypto?.randomUUID?.() ?? String(Date.now()) + Math.random().toString(36).slice(2);
export const dateKey = (date: Date) => format(date, "yyyy-MM-dd");
export const todayKey = () => dateKey(new Date());
export const money = (amount: number) => new Intl.NumberFormat("en-IE", {
  style: "currency", currency: "EUR", minimumFractionDigits: 0, maximumFractionDigits: 2,
}).format(amount);
export const bookingTotalPaid = (booking: Pick<AdminBooking, "price" | "tip">) =>
  Math.round((booking.price + (booking.tip ?? 0)) * 100) / 100;
export const clientVehicles = (client: AdminClient): AdminVehicle[] => client.vehicles ??
  (client.vehicle ? [{ id: "legacy-" + client.id, name: client.vehicle, color: "", plate: "", notes: "" }] : []);
export function bookingVehicle(data: AdminData, booking: AdminBooking): string {
  const client = data.clients.find((c) => c.id === booking.clientId);
  if (booking.vehicleName) return booking.vehicleName;
  if (!client) return "Vehicle not set";
  const vehicles = clientVehicles(client);
  return vehicles.find((v) => v.id === booking.vehicleId)?.name ?? vehicles[0]?.name ?? "Vehicle not set";
}

export function seedAdminData(): AdminData {
  const services = [
    ["Exterior Maintenance Wash", "A maintenance wash for regularly cared-for vehicles.", 30, "~2 hours"],
    ["Complete Maintenance Detail", "Exterior care with a quick interior refresh.", 50, "~3 hours"],
    ["Interior Deep Cleaning", "Deep cleaning for upholstery, leather and surfaces.", 100, "~4 hours"],
    ["Full Interior & Exterior Detail", "A complete interior and exterior reset.", 120, "~5 hours"],
    ["Premium Full Detail", "Our most comprehensive detailing service.", 250, "~7 hours"],
    ["Gloss Enhancement", "Single-stage finishing polish and spray sealant.", 300, "1–2 working days"],
    ["Paint Enhancement", "Two-stage correction and ceramic sealant.", 600, "2–3 working days"],
    ["Paint Correction And Ceramic Coating", "Multi-stage correction and paint ceramic coating.", 1500, "4–6 working days"],
  ] as const;
  const catalog: CatalogItem[] = [
    ...services.map(([name, description, price, duration], i) => ({
      id: "service-" + i, type: "service" as const, name, description, price, duration, enabled: true, compatible: [],
    })),
    ...bookingAddons.map((addon, i) => ({
      id: "addon-" + i, type: "addon" as const, name: addon.name, description: addon.description,
      price: addon.price ?? 0, quote: addon.price === undefined, duration: "", enabled: true,
      compatible: services.flatMap(([name], index) => availableBookingAddons(name, bookingServiceCategory(name))
        .some((option) => option.name === addon.name) ? ["service-" + index] : []),
    })),
  ];
  const people = [
    ["Alex Morgan", "BMW M3 Competition"], ["Nina Bell", "Mercedes C63 AMG"],
    ["Theo Reed", "Audi RS6 Avant"], ["Eleni West", "Porsche 911 GT3"],
    ["Sam Taylor", "Tesla Model 3"], ["Maya Clark", "VW Golf R"],
  ];
  const clients = people.map(([name, vehicle], i) => ({
    id: "client-" + i, name, vehicle, email: "client" + (i + 1) + "@example.com", phone: "—",
  }));
  const bookings: AdminBooking[] = Array.from({ length: 18 }, (_, i) => {
    const service = catalog[i % 5];
    const date = i < 6 ? addDays(new Date(), Math.floor(i / 2) + 1) : subDays(new Date(), (i - 5) * 3);
    if (i < 6 && date.getDay() === 0) date.setDate(date.getDate() + 1);
    return {
      id: "booking-" + i, clientId: clients[i % clients.length].id, service: service.name,
      addons: [], date: dateKey(date), time: i % 2 === 0 ? "08:00" : "10:00",
      price: service.price, duration: service.duration,
      status: i < 6 ? (i % 3 === 0 ? "Pending" : "Confirmed") : "Completed",
      receipt: i >= 6 && i % 2 === 0, notes: "",
    };
  });
  return addBookingAddons(addEmployeeSamples({ clients, bookings, catalog }));
}

function addBookingAddons(data: AdminData): AdminData {
  if (data.bookingAddonsUpdated) return data;
  const catalog = data.catalog.map((item) => item.name === "Paint Ceramic Coating" && item.type === "addon" ? { ...item, quote: true } : item);
  for (const [index, addon] of bookingAddons.entries()) {
    if (!catalog.some((item) => item.type === "addon" && item.name === addon.name)) {
      catalog.push({ id: "client-addon-" + index, type: "addon", name: addon.name, description: addon.description,
        price: addon.price ?? 0, quote: addon.price === undefined, enabled: true, duration: "", compatible: [] });
    }
  }
  return { ...data, catalog, bookingAddonsUpdated: true };
}

function addEmployeeSamples(data: AdminData): AdminData {
  if (data.employeeSamplesAdded) return data;
  const today = new Date();
  const monday = startOfWeek(today, { weekStartsOn: 1 });
  const samples: Array<[string, number, string, string, EmployeeName, WorkStatus, number]> = [
    ["today-1", 0, "08:00", "Two-stage correction", "Haris", "Completed", 240],
    ["today-2", 0, "13:00", "Maintenance wash", "Haris", "In progress", 120],
    ["today-3", 0, "16:00", "Ceramic coating", "John", "Scheduled", 120],
    ["week-1", -1, "08:00", "Full detail", "Haris", "Scheduled", 240],
    ["week-2", 0, "10:00", "Maintenance wash", "John", "Scheduled", 120],
    ["week-3", 2, "08:00", "Two-stage correction", "Haris", "Scheduled", 300],
    ["week-4", 2, "14:00", "Maintenance wash", "Haris", "Scheduled", 120],
    ["week-5", 3, "08:00", "Ceramic coating", "John", "Scheduled", 240],
    ["week-6", 4, "10:00", "Exterior detail", "Haris", "Scheduled", 180],
  ];
  const bookings = samples.filter(([id, offset]) => id.startsWith("today") || dateKey(addDays(monday, offset)) !== dateKey(today)).map(([id, offset, time, service, assignedTo, workStatus, estimatedMinutes], index): AdminBooking => ({
    id: "employee-demo-" + id,
    clientId: data.clients[index % Math.max(data.clients.length, 1)]?.id ?? "",
    service, addons: [], date: dateKey(id.startsWith("today") ? today : addDays(monday, offset)),
    time, assignedTo, workStatus: id.startsWith("today") ? workStatus : "Scheduled",
    estimatedMinutes, price: service === "Two-stage correction" ? 600 : service === "Ceramic coating" ? 450 : service === "Full detail" ? 120 : 50,
    duration: Math.round(estimatedMinutes / 60) + " hours",
    status: workStatus === "Completed" ? "Completed" : "Confirmed", receipt: false, notes: "",
  }));
  return { ...data, bookings: [...data.bookings, ...bookings], employeeSamplesAdded: true };
}

const storageKey = "prime-testing-admin-data-v1";
export function loadAdminData(): AdminData {
  try {
    const stored = sessionStorage.getItem(storageKey);
    if (stored) {
      const data = JSON.parse(stored) as AdminData;
      if (Array.isArray(data.clients) && Array.isArray(data.bookings) && Array.isArray(data.catalog)) return addBookingAddons(addEmployeeSamples(data));
    }
  } catch { /* Start with sample data if storage is unavailable or invalid. */ }
  return seedAdminData();
}
export function saveAdminData(data: AdminData) {
  try { sessionStorage.setItem(storageKey, JSON.stringify(data)); } catch { /* Storage can be disabled. */ }
}
