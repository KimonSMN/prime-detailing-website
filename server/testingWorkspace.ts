import { formatInTimeZone, zonedTimeToUtc } from "date-fns-tz";
import { z } from "zod";
import type { AdminBooking, AdminData, CatalogItem, VehicleCoating } from "../src/lib/testingAdminData";
import type { EmployeeData, EmployeeProfile } from "../src/lib/testingEmployeeData";
import { appointmentWindow } from "./testingSchedule";
import { serverSupabase } from "./testingWorkspaceAuth";
import { getBookingStartTimes } from "../src/lib/bookingDuration";
import { bookingWorkMinutes } from "../src/lib/bookingSchedule";
import { customBookingMinutes } from "../src/lib/customBookingDuration";
import { normalizeVehicles } from "../src/lib/vehicleNames";
import { randomUUID } from "node:crypto";
import { isOwnerEmail } from "../src/lib/bookingContact";
import { cleanImportedTechnicianNotes } from "../src/lib/technicianNotes";

export const studioZone = "Europe/Athens";
export const emptyEmployee = (): EmployeeData => ({ attendance: [], corrections: [], notifications: true });
type Db = ReturnType<typeof serverSupabase>;

export async function allRows(db: Db, table: string, columns = "*") {
  const rows: any[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from(table).select(columns).range(from, from + 999);
    if (error) throw error;
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < 1000) return rows;
  }
}

// The legacy CRM uses the same bookings as the workspace. Read them with the
// server credentials only after the caller has verified the admin role.
export async function readLegacyBookings(db: Db) {
  const [bookings, customers, services, addons, serviceLinks, addonLinks, metadata] = await Promise.all([
    allRows(db, "booking", "id,created_at,preferred_at,status,vehicle_info,notes,customer_id"),
    allRows(db, "customer", "id,full_name,email,phone"),
    allRows(db, "service", "id,name,base_price,duration_min,min_minutes"),
    allRows(db, "addon", "id,slug,name,base_price,duration_min"),
    allRows(db, "booking_service", "booking_id,quantity,price_at_booking,service_id"),
    allRows(db, "booking_addon", "booking_id,quantity,price_at_booking,addon_id"),
    allRows(db, "testing_workspace_meta", "kind,entity_id,payload"),
  ]);
  const meta = new Map(metadata.map((row) => [row.kind + ":" + row.entity_id, row.payload]));
  const byId = (rows: any[]) => new Map(rows.map((row) => [row.id, row]));
  const group = (rows: any[]) => {
    const result = new Map<string, any[]>();
    for (const row of rows) result.set(row.booking_id, [...(result.get(row.booking_id) ?? []), row]);
    return result;
  };
  const customerMap = byId(customers), serviceMap = byId(services), addonMap = byId(addons);
  const serviceGroups = group(serviceLinks), addonGroups = group(addonLinks);
  return bookings.sort((a, b) => a.preferred_at.localeCompare(b.preferred_at)).map((booking) => {
    const customer = customerMap.get(booking.customer_id);
    const saved = meta.get("booking:" + booking.id);
    const servicesForBooking = serviceGroups.get(booking.id) ?? [];
    const addonsForBooking = addonGroups.get(booking.id) ?? [];
    const linkedTotal = servicesForBooking.reduce((sum, link) => sum + Number(link.price_at_booking ??
      serviceMap.get(link.service_id)?.base_price ?? 0) * Number(link.quantity ?? 1), 0) +
      addonsForBooking.reduce((sum, link) => sum + Number(link.price_at_booking ??
        addonMap.get(link.addon_id)?.base_price ?? 0) * Number(link.quantity ?? 1), 0);
    const estimate = saved?.price != null && Number.isFinite(Number(saved.price)) ? Number(saved.price)
      : servicesForBooking.length || addonsForBooking.length ? linkedTotal : null;
    const displayServices = servicesForBooking.map((link) => meta.get("catalog:" + link.service_id)?.name ??
      serviceMap.get(link.service_id)?.name).filter(Boolean);
    if (!displayServices.length && saved?.service) displayServices.push(saved.service);
    const displayAddons = addonsForBooking.map((link) => meta.get("catalog:" + link.addon_id)?.name ??
      addonMap.get(link.addon_id)?.name).filter(Boolean);
    if (!displayAddons.length) displayAddons.push(...(saved?.addonDetails ?? []).map((a: { name: string }) => a.name));
    return { ...booking, customer: customer ?? { full_name: "Unknown", email: null, phone: null },
      estimate, displayServices, displayAddons,
      booking_service: (serviceGroups.get(booking.id) ?? []).map((link) => ({
        quantity: link.quantity, price_at_booking: link.price_at_booking, service: serviceMap.get(link.service_id) ?? null,
      })),
      booking_addon: (addonGroups.get(booking.id) ?? []).map((link) => ({
        quantity: link.quantity, price_at_booking: link.price_at_booking, addon: addonMap.get(link.addon_id) ?? null,
      })),
    };
  });
}

export async function readWorkspace(db: Db) {
  const [customers, bookings, services, addons, bs, ba, meta, contacts, imports, dismissals, hiddenBookings, archivedClients, unlinked, coatingRows, presets, annualVisits, coatingSkips] = await Promise.all([
    allRows(db, "customer", "id,full_name,email,phone"),
    allRows(db, "booking", "id,customer_id,preferred_at,status,vehicle_info,notes"),
    allRows(db, "service", "id,name,base_price,duration_min,active"),
    allRows(db, "addon", "id,slug,name,base_price,duration_min,active"),
    allRows(db, "booking_service", "booking_id,service_id,quantity,price_at_booking"),
    allRows(db, "booking_addon", "booking_id,addon_id,quantity,price_at_booking"),
    allRows(db, "testing_workspace_meta", "kind,entity_id,payload"),
    allRows(db, "testing_client_contacts", "kind,value,client_id"),
    allRows(db, "testing_client_imports", "id,status,payload,candidate_ids"),
    allRows(db, "testing_client_review_dismissals", "first_id,second_id"),
    allRows(db, "testing_hidden_bookings", "booking_id"),
    allRows(db, "testing_archived_clients", "client_id"),
    allRows(db, "testing_unlinked_bookings", "id,payload"),
    allRows(db, "testing_vehicle_coatings", "id,client_id,vehicle_id,coating_type,applied_on,last_maintained_on,last_contacted_on,next_due,notes,events,source_booking_id,longevity_min_months,longevity_max_months,product_name,annual_maintained_on,suggested_maintenance_on"),
    allRows(db, "testing_coating_presets", "id,name,longevity_months"),
    allRows(db, "testing_coating_annual_visits", "booking_id,coating_id,maintained_on"),
    allRows(db, "testing_coating_maintenance_skips", "coating_id,base_due,due_on"),
  ]);
  const archivedIds = new Set(archivedClients.map((row) => row.client_id));
  const hiddenIds = new Set(hiddenBookings.map((row) => row.booking_id));
  const metadata = new Map<string, any>(meta.map((m) => [m.kind + ":" + m.entity_id, m.payload]));
  const catalog: CatalogItem[] = meta.filter((m) => m.kind === "catalog" && m.payload?.testingManaged).map((m) => ({
    id: m.entity_id, type: m.payload.type, name: m.payload.name, description: m.payload.description ?? "",
    price: Number(m.payload.price ?? 0), duration: m.payload.duration ?? "", durationMinutes: m.payload.durationMinutes,
    bookingDescription: m.payload.bookingDescription, detailDescription: m.payload.detailDescription,
    included: m.payload.included, category: m.payload.category, enabled: !!m.payload.enabled,
    compatible: m.payload.compatible ?? [], quote: !!m.payload.quote, sortOrder: m.payload.sortOrder, adminOnly: !!m.payload.adminOnly,
  })).sort((a, b) => (a.sortOrder ?? 9999) - (b.sortOrder ?? 9999));
  const clients = customers.map((c) => {
    const extra = metadata.get("client:" + c.id);
    if (extra?.deleted) return { id: c.id, name: "Deleted client", email: "", phone: "", vehicle: "", vehicles: [], deleted: true };
    const latest = bookings.filter((b) => b.customer_id === c.id && b.vehicle_info).sort((a, b) => b.preferred_at.localeCompare(a.preferred_at))[0];
    const vehicle = extra?.vehicle ?? latest?.vehicle_info ?? "";
    const aliases = contacts.filter((contact) => contact.client_id === c.id);
    return { id: c.id, name: c.full_name ?? "", email: extra?.reentry ? (extra.email ?? "") : (c.email ?? ""), phone: extra?.reentry ? (extra.phone ?? "") : (c.phone ?? ""),
      fallbackEmail: extra?.fallbackEmail ?? "", fallbackPhone: extra?.fallbackPhone ?? "", nameAliases: extra?.nameAliases ?? [],
      reentry: !!extra?.reentry, deleted: !!extra?.deleted, archived: archivedIds.has(c.id),
      emails: extra?.reentry ? (extra.emails ?? []) : aliases.filter((a) => a.kind === "email").map((a) => a.value),
      phones: extra?.reentry ? (extra.phones ?? []) : aliases.filter((a) => a.kind === "phone").map((a) => a.value), vehicle,
      profession: extra?.profession ?? "", vehicles: extra?.vehicles ?? (vehicle ? [{ id: "legacy-" + c.id, name: vehicle, color: "", plate: "", notes: "" }] : []) };
  });
  const result: AdminBooking[] = bookings.filter((b) => ["pending", "confirmed", "completed"].includes(String(b.status).toLowerCase())).map((b) => {
    const extra = metadata.get("booking:" + b.id) ?? {};
    const serviceLinks = bs.filter((l) => l.booking_id === b.id);
    const addonLinks = ba.filter((l) => l.booking_id === b.id);
    const service = services.find((s) => s.id === serviceLinks[0]?.service_id);
    const addonDetails = addonLinks.map((l) => {
      const a = addons.find((row) => row.id === l.addon_id);
      return { id: l.addon_id, name: metadata.get("catalog:" + l.addon_id)?.name ?? a?.name ?? "Add-on", price: Number(l.price_at_booking ?? a?.base_price ?? 0) * Number(l.quantity ?? 1) };
    });
    const servicePrice = serviceLinks.reduce((sum, l) => sum + Number(l.price_at_booking ?? services.find((s) => s.id === l.service_id)?.base_price ?? 0) * Number(l.quantity ?? 1), 0);
    const status = String(b.status).toLowerCase();
    const date = formatInTimeZone(b.preferred_at, studioZone, "yyyy-MM-dd");
    const workMinutes = service ? bookingWorkMinutes(date, Number(service.duration_min ?? 0),
      addonLinks.map((l) => { const a = addons.find((row) => row.id === l.addon_id);
        return { duration_min: Number(a?.duration_min ?? 0), slug: a?.slug?.replace(/^testing_/, "") }; })) : customBookingMinutes(extra.duration ?? "") ?? 120;
    return { id: b.id, clientId: b.customer_id ?? "", clientName: extra.clientName ?? undefined, studioServiceId: extra.studioServiceId, adminCustomTime: extra.adminCustomTime, vehicleSize: extra.vehicleSize, serviceId: service?.id, service: (service && metadata.get("catalog:" + service.id)?.name) ?? service?.name ?? extra.service ?? "Custom service",
      addons: addonDetails.map((a) => a.id), addonDetails: extra.addonDetails ?? addonDetails,
      date, time: formatInTimeZone(b.preferred_at, studioZone, "HH:mm"),
      price: extra.price ?? servicePrice + addonDetails.reduce((sum, a) => sum + a.price, 0),
      duration: extra.duration ?? (service ? String(service.duration_min ?? 0) + " minutes" : "Custom"),
      status: status === "completed" ? "Completed" : status === "confirmed" ? "Confirmed" : "Pending",
      receipt: !!extra.receipt, notes: cleanImportedTechnicianNotes(b.notes ?? ""), assignedTo: extra.assignedTo, workStatus: extra.workStatus,
      estimatedMinutes: extra.estimatedMinutes ?? workMinutes, tip: extra.tip ?? 0, vehicleId: extra.vehicleId ?? undefined, vehicleName: b.vehicle_info ?? extra.vehicleName ?? undefined,
      hidden: status === "completed" && hiddenIds.has(b.id), dateOnly: !!extra.dateOnly, maintenanceCoatingIds: extra.maintenanceCoatingIds };
  });
  for (const row of unlinked) {
    result.push({ ...row.payload, notes: cleanImportedTechnicianNotes(row.payload?.notes ?? ""), id: row.id, clientId: "" } as AdminBooking);
  }
  const employee: EmployeeData = metadata.get("employee:Haris") ?? emptyEmployee();
  const clientImportReviews = imports.filter((i) => i.status === "pending").map((i) => ({
    id: i.id, name: i.payload?.name ?? "", email: i.payload?.email ?? "", phone: i.payload?.phone ?? "",
    vehicle: i.payload?.vehicle ?? "", plate: i.payload?.plate ?? "", candidateIds: i.candidate_ids ?? [],
  }));
  const dismissedClientMatches = dismissals.map((d) => [d.first_id, d.second_id] as [string, string]);
  const coatings: VehicleCoating[] = coatingRows.map((c) => ({
    id: c.id, clientId: c.client_id, vehicleId: c.vehicle_id, coatingType: c.coating_type, appliedOn: c.applied_on,
    lastMaintainedOn: c.last_maintained_on, annualMaintainedOn: c.annual_maintained_on, lastContactedOn: c.last_contacted_on, nextDue: c.suggested_maintenance_on ?? c.next_due,
    notes: c.notes, events: [...(c.events ?? []), ...annualVisits.filter(v => v.coating_id === c.id)
      .map(v => ({ type: "maintained" as const, date: v.maintained_on, bookingId: v.booking_id }))]
      .sort((a, b) => a.date.localeCompare(b.date)), sourceBookingId: c.source_booking_id,
    longevityMinMonths: c.longevity_min_months, longevityMaxMonths: c.longevity_max_months,
    productName: c.product_name,
    skippedMaintenanceDates: coatingSkips.filter(s => s.coating_id === c.id && s.base_due === (c.suggested_maintenance_on ?? c.next_due))
      .map(s => s.due_on).sort(),
  }));
  const coatingPresets = presets.map(p => ({ id: p.id, name: p.name, longevityMonths: p.longevity_months }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return { data: { clients, bookings: result, catalog, coatings, coatingPresets, clientImportReviews, dismissedClientMatches } as AdminData, employee };
}

export function employeeProjection(data: AdminData, employeeName?: string, today = formatInTimeZone(new Date(), studioZone, "yyyy-MM-dd")): AdminData {
  const bookings = data.bookings.filter((b) => !b.hidden && (b.status === "Pending" || b.status === "Confirmed" ||
    (b.status === "Completed" && (b.date === today || (!!employeeName && b.assignedTo === employeeName)))));
  const clients = bookings.map((b) => {
    const client = data.clients.find(c => c.id === b.clientId);
    const showName = b.date === today || b.status === "Pending" || b.status === "Confirmed";
    return { id: "vehicle-" + b.id, name: showName ? client?.name || b.clientName || "Client" : "",
      email: "", phone: "", vehicle: b.vehicleName ?? client?.vehicle ?? "Vehicle not set" };
  });
  return { catalog: [], clients, bookings: bookings.map((b) => ({
    id: b.id, clientId: "vehicle-" + b.id, service: b.service, addons: [],
    addonNames: b.addonDetails?.map(a => a.name) ?? b.addons.map(id => data.catalog.find(a => a.id === id)?.name).filter((name): name is string => !!name),
    date: b.date, time: b.time,
    price: 0, duration: b.duration, status: b.status, receipt: false, notes: "", assignedTo: b.assignedTo,
    workStatus: b.workStatus, estimatedMinutes: b.estimatedMinutes,
  })) };
}

const vehicleSchema = z.object({ id: z.string().min(1), name: z.string().max(200), color: z.string().max(100), plate: z.string().max(100), notes: z.string().max(5000) });
const clientSchema = z.object({ nameAliases: z.array(z.string().max(200)).max(100).optional(), fallbackEmail: z.string().max(320).optional(), fallbackPhone: z.string().max(100).optional(), reentry: z.boolean().optional(), contactEdited: z.boolean().optional(), id: z.string().min(1), name: z.string().min(1).max(200),
  email: z.union([z.string().email().max(320), z.literal("")]).transform((value) => value || null),
  phone: z.string().max(100), emails: z.array(z.string().email().max(320)).max(100).optional(),
  phones: z.array(z.string().min(1).max(100)).max(100).optional(),
  vehicle: z.string().max(200), profession: z.string().max(200).optional(), vehicles: z.array(vehicleSchema).max(100).optional() });
const catalogSchema = z.object({ id: z.string().min(1), type: z.enum(["service", "addon"]), name: z.string().min(1).max(200),
  description: z.string().max(5000), price: z.number().nonnegative().finite(), duration: z.string().max(100),
  durationMinutes: z.number().int().min(0).max(10080).optional(),
  bookingDescription: z.string().max(5000).optional(), detailDescription: z.string().max(10000).optional(),
  category: z.enum(["detailing", "paint"]).optional(),
  included: z.array(z.object({ title: z.string().min(1).max(200), items: z.array(z.string().max(1000)).max(100) })).max(20).optional(),
  enabled: z.boolean(), adminOnly: z.boolean().optional(), compatible: z.array(z.string()).max(200), quote: z.boolean().optional(), sortOrder: z.number().optional() });
const longevityMonths = z.number().int().min(1).max(1200).nullable();
const coatingLongevitySchema = z.object({ longevityMinMonths: longevityMonths, longevityMaxMonths: longevityMonths,
  productName: z.string().trim().min(1).max(100).nullable().optional() })
  .refine(v => v.longevityMaxMonths === null || (v.longevityMinMonths !== null && v.longevityMaxMonths >= v.longevityMinMonths));
export const bookingSchema = z.object({ studioServiceId:z.string().optional(), adminCustomTime:z.boolean().optional(), vehicleSize:z.string().optional(), id: z.string().min(1), clientId: z.string(), clientName: z.string().trim().min(1).max(200).nullish().transform(v => v ?? undefined), serviceId: z.string().optional(), service: z.string().min(1).max(200),
  addons: z.array(z.string()).max(100), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  price: z.number().nonnegative().finite(), duration: z.string().max(100), status: z.enum(["Pending", "Confirmed", "Completed"]),
  receipt: z.boolean(), notes: z.string().max(10000), suppressEmail: z.boolean().optional(), assignedTo: z.enum(["Haris", "John"]).optional(),
  workStatus: z.enum(["Scheduled", "In progress", "Completed"]).optional(), estimatedMinutes: z.number().int().positive().max(100000).optional(),
  tip: z.number().nonnegative().finite().optional(), vehicleId: z.string().nullish().transform(v => v ?? undefined), vehicleName: z.string().max(200).optional(), dateOnly: z.boolean().optional(),
  addonDetails: z.array(z.object({ id: z.string(), name: z.string().max(200), price: z.number().nonnegative().finite() })).max(100).optional(),
  coatingTypesToLog: z.array(z.string().trim().min(1).max(100)).max(12).optional(),
  maintenanceCoatingIds: z.array(z.string().uuid()).max(100).optional(),
  coatingLongevity: z.record(z.string().max(100), coatingLongevitySchema).refine(v => Object.keys(v).length <= 12).optional() })
  .refine((b) => !!b.clientId || !!b.clientName, "A client name is required for an unlinked booking");
export const employeeSchema = z.object({
  attendance: z.array(z.object({ id: z.string(), clockIn: z.string().datetime(), clockOut: z.string().datetime().nullable() })).max(20000),
  corrections: z.array(z.object({ id: z.string(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), clockIn: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    clockOut: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), reason: z.string().min(1).max(5000), status: z.enum(["Approved", "Rejected"]).optional() })).max(10000),
  notifications: z.boolean(),
});

function durationFromLabel(label: string) {
  const numbers = (label.match(/\d+/g) ?? ["2"]).map(Number);
  const n = numbers[0];
  if (/day/i.test(label)) return Math.max(1, ...numbers) * 480;
  if (/hour|\bh\b/i.test(label)) return Math.max(1, n) * 60;
  if (/minute|min/i.test(label)) return Math.max(1, n);
  return 120;
}

export async function normalizeChanges(raw: unknown, db: Db) {
  const list = z.array(z.object({ kind: z.enum(["client", "booking", "catalog"]), op: z.enum(["create", "update", "delete"]), id: z.string().min(1).max(100), value: z.unknown() })).max(100).parse(raw);
  const serviceRows = await allRows(db, "service", "id,name,base_price,duration_min");
  const addonRows = await allRows(db, "addon", "id,name,slug,base_price,duration_min");
  const ignored = list.some((c) => c.kind === "client" && c.op !== "delete")
    ? await allRows(db, "testing_ignored_contacts", "kind,value") : [];
  const existingNames = list.some((c) => c.kind === "client" && c.op === "update")
    ? await allRows(db, "customer", "id,full_name") : [];
  return list.map((change) => {
    if (change.kind === "client") {
      if (change.op === "delete") return { ...change, value: { id: change.id } };
      const client = clientSchema.parse(change.value);
      if (client.vehicles?.length) {
        client.vehicles = normalizeVehicles(client.vehicles, randomUUID).vehicles;
        client.vehicle = client.vehicles[0]?.name ?? "";
      }
      if (change.op === "create" && !client.email && !/\d/.test(client.phone))
        throw new Error("Invalid client: email or phone is required.");
      const oldName = existingNames.find((c) => c.id === change.id)?.full_name as string | undefined;
      if (oldName && oldName !== client.name) client.nameAliases = [...new Set([...(client.nameAliases ?? []), oldName])].slice(0, 100);
      const email = client.email?.toLowerCase() ?? "";
      const phone = client.phone.replace(/\D/g, "").replace(/^30(?=\d{10}$)/, "");
      const ignoredEmail = (v: string) => ignored.some((r) => r.kind === "email" && r.value === v.toLowerCase().trim());
      const ignoredPhone = (v: string) => ignored.some((r) => r.kind === "phone" && r.value === v.replace(/\D/g, "").replace(/^30(?=\d{10}$)/, ""));
      const explicitEdit = change.op === "update" && client.contactEdited === true;
      const usableEmail = !isOwnerEmail(email) && (explicitEdit || !ignoredEmail(email)) ? client.email : null;
      const usablePhone = !explicitEdit && ignoredPhone(phone) ? "" : client.phone;
      if (change.op === "create" && !usableEmail && !/\d/.test(usablePhone))
        throw new Error("Invalid client: a client email or phone is required. The owner email is for notifications only.");
      return { ...change, value: { ...client, reentry: false,
        email: usableEmail,
        phone: usablePhone,
        fallbackEmail: explicitEdit ? "" : ignoredEmail(email) ? email : client.fallbackEmail,
        fallbackPhone: explicitEdit ? "" : ignoredPhone(phone) ? client.phone : client.fallbackPhone,
        emails: client.emails?.filter((v) => !isOwnerEmail(v) && !ignoredEmail(v)),
        phones: client.phones?.filter((v) => !ignoredPhone(v)) } };
    }
    if (change.kind === "catalog") {
      const v = catalogSchema.parse(change.value);
      return { ...change, value: { ...v, durationMinutes: v.durationMinutes ?? durationFromLabel(v.duration) } };
    }
    const v = bookingSchema.parse(change.value);
    v.notes = cleanImportedTechnicianNotes(v.notes);
    const preferredAt = zonedTimeToUtc(v.date + "T" + v.time + ":00", studioZone);
    if (Number.isNaN(preferredAt.getTime()) || formatInTimeZone(preferredAt, studioZone, "yyyy-MM-dd HH:mm") !== v.date + " " + v.time) throw new Error("Invalid appointment date");
    if (v.studioServiceId && v.status !== "Completed" &&
        (formatInTimeZone(preferredAt, studioZone, "i") === "7" || (!v.adminCustomTime && !getBookingStartTimes(v.date).includes(v.time)))) {
      throw new Error("Invalid studio appointment time");
    }
    const service = v.studioServiceId ? undefined : serviceRows.find((s) => s.id === v.serviceId) ?? serviceRows.find((s) => s.name === v.service);
    const details = v.addonDetails ?? v.addons.map((id) => {
      const a = addonRows.find((row) => row.id === id);
      return a ? { id, name: a.name, price: Number(a.base_price ?? 0) } : null;
    }).filter(Boolean) as { id: string; name: string; price: number }[];
    const linked = details.filter((a) => addonRows.some((row) => row.id === a.id));
    const window = appointmentWindow(v.date, v.time, Number(service?.duration_min ?? customBookingMinutes(v.duration) ?? durationFromLabel(v.duration)),
      linked.map((a) => { const row = addonRows.find((r) => r.id === a.id)!; return { duration_min: Number(row.duration_min ?? 0), slug: row.slug?.replace(/^testing_/, "") }; }), v.estimatedMinutes);
    return { ...change, value: { ...v, clientId: v.clientId || null, serviceId: service?.id, ...window, capacity: v.studioServiceId ? 1 : window.capacity, durationMinutes: Math.max(1, window.durationMinutes), allowOverlap: !v.studioServiceId || !!v.adminCustomTime, addonDetails: details, linkedAddonDetails: linked,
      servicePrice: Math.max(0, v.price - details.reduce((sum, a) => sum + a.price, 0)) } };
  });
}

export function validateEmployeeUpdate(previous: EmployeeData, next: EmployeeData) {
  if (next.notifications !== previous.notifications ||
    new Set(next.attendance.map(a => a.id)).size !== next.attendance.length ||
    new Set(next.corrections.map(r => r.id)).size !== next.corrections.length) return false;
  const now = Date.now();
  const closeToNow = (value: string) => Math.abs(new Date(value).getTime() - now) < 120000;
  const old = new Map(previous.attendance.map((a) => [a.id, a]));
  let changes = 0;
  for (const entry of next.attendance) {
    const prior = old.get(entry.id);
    if (!prior) {
      if (entry.clockOut || !closeToNow(entry.clockIn) || previous.attendance.some((a) => !a.clockOut)) return false;
      changes++;
    } else {
      old.delete(entry.id);
      if (entry.clockIn !== prior.clockIn) return false;
      if (entry.clockOut !== prior.clockOut) {
        if (prior.clockOut || !entry.clockOut || !closeToNow(entry.clockOut) || entry.clockOut < entry.clockIn) return false;
        changes++;
      }
    }
  }
  if (old.size || changes > 1) return false;
  const priorRequests = new Map(previous.corrections.map((r) => [r.id, JSON.stringify(r)]));
  for (const request of next.corrections) {
    if (priorRequests.has(request.id)) {
      if (priorRequests.get(request.id) !== JSON.stringify(request)) return false;
      priorRequests.delete(request.id);
    } else if (request.status || request.date > formatInTimeZone(new Date(), studioZone, "yyyy-MM-dd") || request.clockOut <= request.clockIn) return false;
  }
  return priorRequests.size === 0;
}

export async function saveEmployee(db: Db, employee: EmployeeData) {
  const { error } = await db.from("testing_workspace_meta").upsert({ kind: "employee", entity_id: "Haris", payload: employee, updated_at: new Date().toISOString() }, { onConflict: "kind,entity_id" });
  if (error) throw error;
}
