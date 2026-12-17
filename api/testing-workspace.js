// ../../../tmp/prime-review-sync-vCAvKG/server/testingWorkspaceHandler.ts
import { z as z2 } from "zod";
import { randomUUID } from "node:crypto";
import { formatInTimeZone as formatInTimeZone3 } from "date-fns-tz";

// ../../../tmp/prime-review-sync-vCAvKG/server/testingNotifications.ts
import { Resend } from "resend";
var escape = (v) => String(v ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
async function notifyBooking(input) {
  const { RESEND_API_KEY, RESEND_FROM, ADMIN_EMAIL } = process.env;
  if (!RESEND_API_KEY || !RESEND_FROM || !ADMIN_EMAIL) return false;
  const resend = new Resend(RESEND_API_KEY);
  const summary = `<p>${escape(input.service)} \xB7 ${escape(input.date)} ${escape(input.time)} (Athens)</p><p>${escape(input.vehicle)}</p><p>${escape(input.addons.join(", ") || "No enhancements")}</p>`;
  const results = await Promise.allSettled([
    resend.emails.send({ from: RESEND_FROM, to: input.email, subject: "Prime Detailing appointment request", html: `<p>Thank you, ${escape(input.name)}. ${input.confirmed ? "Your appointment is confirmed." : "Your request is awaiting confirmation."}</p>${summary}` }),
    resend.emails.send({ from: RESEND_FROM, to: ADMIN_EMAIL, subject: "New appointment request", html: `<p>${escape(input.name)} \xB7 ${escape(input.email)} \xB7 ${escape(input.phone)}</p>${summary}<p>${escape(input.notes)}</p>` })
  ]);
  return results.every((r) => r.status === "fulfilled" && !r.value.error);
}

// ../../../tmp/prime-review-sync-vCAvKG/server/testingWorkspaceAuth.ts
import { createClient } from "@supabase/supabase-js";
function serverSupabase() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Missing Supabase server configuration");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
async function workspaceIdentity(req) {
  const token = req.headers.authorization?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return null;
  const { data, error } = await serverSupabase().auth.getUser(token);
  if (error || !data.user) return null;
  const role = data.user.app_metadata?.workspace_role;
  if (role === "admin") return { role: "admin", id: data.user.id };
  if (role === "employee" && data.user.app_metadata?.employee_name === "Haris") {
    return { role: "employee", id: data.user.id };
  }
  return null;
}

// ../../../tmp/prime-review-sync-vCAvKG/server/testingWorkspace.ts
import { formatInTimeZone as formatInTimeZone2, zonedTimeToUtc as zonedTimeToUtc3 } from "date-fns-tz";
import { z } from "zod";

// ../../../tmp/prime-review-sync-vCAvKG/server/testingSchedule.ts
import { zonedTimeToUtc as zonedTimeToUtc2 } from "date-fns-tz";
import { parseISO as parseISO2 } from "date-fns";

// ../../../tmp/prime-review-sync-vCAvKG/src/lib/bookingDuration.ts
var athensDate = new Intl.DateTimeFormat("en", {
  timeZone: "Europe/Athens",
  year: "numeric",
  month: "2-digit",
  day: "2-digit"
});
function athensDateKey(appointmentDate) {
  const parts = athensDate.formatToParts(appointmentDate);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  return `${year}-${month}-${day}`;
}
function isExtraStaffPeriod(appointmentDate) {
  const date = typeof appointmentDate === "string" ? appointmentDate : athensDateKey(appointmentDate);
  return date >= "2026-12-07" && date <= "2026-12-31";
}
function scheduledServiceMinutes(minutes, extraStaff) {
  return extraStaff ? Math.ceil(minutes / 120) * 60 : minutes;
}
function scheduledAddonMinutes(minutes, extraStaff, slug) {
  if (slug === "engineBay" || slug === "headlightRestoration" || slug === "windowCoating") return minutes;
  return extraStaff && minutes <= 60 ? 0 : scheduledServiceMinutes(minutes, extraStaff);
}
var morningBookingTimes = ["08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00"];
var maintenanceBookingTimes = [...morningBookingTimes, "17:00"];
var extraStaffBookingTimes = [...maintenanceBookingTimes, "18:00", "19:00"];

// ../../../tmp/prime-review-sync-vCAvKG/src/lib/bookingSchedule.ts
import { formatInTimeZone, zonedTimeToUtc } from "date-fns-tz";
import { addDays, format, parseISO } from "date-fns";
var zone = "Europe/Athens";
function bookingWorkMinutes(date, serviceMinutes, addons) {
  const extra = isExtraStaffPeriod(date);
  return Math.max(1, scheduledServiceMinutes(serviceMinutes, extra) + addons.reduce((sum, a) => sum + scheduledAddonMinutes(a.duration_min, extra, a.slug), 0));
}
function appointmentWindow(date, time, serviceMinutes, addons, overrideMinutes) {
  const start = zonedTimeToUtc(date + "T" + time + ":00", zone);
  if (!Number.isFinite(start.getTime()) || formatInTimeZone(start, zone, "yyyy-MM-dd HH:mm") !== date + " " + time) throw new Error("Invalid appointment date");
  const extra = isExtraStaffPeriod(date);
  let remaining = overrideMinutes ?? bookingWorkMinutes(date, serviceMinutes, addons);
  if (!Number.isInteger(remaining) || remaining < 1) throw new Error("Invalid appointment duration");
  let day = date;
  let minute = Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  for (let i = 0; i < 400; i++) {
    const weekday = parseISO(day).getDay();
    if (weekday !== 0) {
      for (const [from, to] of [[480, 900], [1020, 1200]]) {
        const begin = Math.max(minute, from);
        if (begin >= to) continue;
        const used = Math.min(remaining, to - begin);
        remaining -= used;
        if (!remaining) {
          const endTime = String(Math.floor((begin + used) / 60)).padStart(2, "0") + ":" + String((begin + used) % 60).padStart(2, "0");
          const end = zonedTimeToUtc(day + "T" + endTime + ":00", zone);
          return { preferredAt: start.toISOString(), occupiedUntil: end.toISOString(), durationMinutes: Math.max(1, Math.ceil((end.getTime() - start.getTime()) / 6e4)), capacity: extra ? 2 : 1 };
        }
        minute = to;
      }
    }
    day = format(addDays(parseISO(day), 1), "yyyy-MM-dd");
    minute = 480;
  }
  throw new Error("Appointment duration is too long");
}

// ../../../tmp/prime-review-sync-vCAvKG/server/testingWorkspace.ts
var studioZone = "Europe/Athens";
var emptyEmployee = () => ({ attendance: [], corrections: [], notifications: true });
async function allRows(db, table, columns = "*") {
  const rows = [];
  for (let from = 0; ; from += 1e3) {
    const { data, error } = await db.from(table).select(columns).range(from, from + 999);
    if (error) throw error;
    rows.push(...data ?? []);
    if ((data?.length ?? 0) < 1e3) return rows;
  }
}
async function readWorkspace(db) {
  const [customers, bookings, services, addons, bs, ba, meta, contacts, imports, dismissals, hiddenBookings, archivedClients] = await Promise.all([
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
    allRows(db, "testing_archived_clients", "client_id")
  ]);
  const archivedIds = new Set(archivedClients.map((row) => row.client_id));
  const hiddenIds = new Set(hiddenBookings.map((row) => row.booking_id));
  const metadata = new Map(meta.map((m) => [m.kind + ":" + m.entity_id, m.payload]));
  const catalog = meta.filter((m) => m.kind === "catalog" && m.payload?.testingManaged).map((m) => ({
    id: m.entity_id,
    type: m.payload.type,
    name: m.payload.name,
    description: m.payload.description ?? "",
    price: Number(m.payload.price ?? 0),
    duration: m.payload.duration ?? "",
    enabled: !!m.payload.enabled,
    compatible: m.payload.compatible ?? [],
    quote: !!m.payload.quote,
    sortOrder: m.payload.sortOrder
  })).sort((a, b) => (a.sortOrder ?? 9999) - (b.sortOrder ?? 9999));
  const clients = customers.map((c) => {
    const extra = metadata.get("client:" + c.id);
    if (extra?.deleted) return { id: c.id, name: "Deleted client", email: "", phone: "", vehicle: "", vehicles: [], deleted: true };
    const latest = bookings.filter((b) => b.customer_id === c.id && b.vehicle_info).sort((a, b) => b.preferred_at.localeCompare(a.preferred_at))[0];
    const vehicle = extra?.vehicle ?? latest?.vehicle_info ?? "";
    const aliases = contacts.filter((contact) => contact.client_id === c.id);
    return {
      id: c.id,
      name: c.full_name ?? "",
      email: extra?.reentry ? extra.email ?? "" : c.email ?? "",
      phone: extra?.reentry ? extra.phone ?? "" : c.phone ?? "",
      reentry: !!extra?.reentry,
      deleted: !!extra?.deleted,
      archived: archivedIds.has(c.id),
      emails: extra?.reentry ? extra.emails ?? [] : aliases.filter((a) => a.kind === "email").map((a) => a.value),
      phones: extra?.reentry ? extra.phones ?? [] : aliases.filter((a) => a.kind === "phone").map((a) => a.value),
      vehicle,
      profession: extra?.profession ?? "",
      vehicles: extra?.vehicles ?? (vehicle ? [{ id: "legacy-" + c.id, name: vehicle, color: "", plate: "", notes: "" }] : [])
    };
  });
  const result = bookings.filter((b) => ["pending", "confirmed", "completed"].includes(String(b.status).toLowerCase())).map((b) => {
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
    const date = formatInTimeZone2(b.preferred_at, studioZone, "yyyy-MM-dd");
    const workMinutes = service ? bookingWorkMinutes(
      date,
      Number(service.duration_min ?? 0),
      addonLinks.map((l) => {
        const a = addons.find((row) => row.id === l.addon_id);
        return { duration_min: Number(a?.duration_min ?? 0), slug: a?.slug?.replace(/^testing_/, "") };
      })
    ) : 120;
    return {
      id: b.id,
      clientId: b.customer_id ?? "",
      serviceId: service?.id,
      service: (service && metadata.get("catalog:" + service.id)?.name) ?? service?.name ?? extra.service ?? "Custom service",
      addons: addonDetails.map((a) => a.id),
      addonDetails: extra.addonDetails ?? addonDetails,
      date,
      time: formatInTimeZone2(b.preferred_at, studioZone, "HH:mm"),
      price: extra.price ?? servicePrice + addonDetails.reduce((sum, a) => sum + a.price, 0),
      duration: extra.duration ?? (service ? String(service.duration_min ?? 0) + " minutes" : "Custom"),
      status: status === "completed" ? "Completed" : status === "confirmed" ? "Confirmed" : "Pending",
      receipt: !!extra.receipt,
      notes: b.notes ?? "",
      assignedTo: extra.assignedTo,
      workStatus: extra.workStatus,
      estimatedMinutes: extra.estimatedMinutes ?? workMinutes,
      tip: extra.tip ?? 0,
      vehicleId: extra.vehicleId,
      vehicleName: b.vehicle_info ?? extra.vehicleName,
      hidden: status === "completed" && hiddenIds.has(b.id),
      dateOnly: !!extra.dateOnly
    };
  });
  const employee = metadata.get("employee:Haris") ?? emptyEmployee();
  const clientImportReviews = imports.filter((i) => i.status === "pending").map((i) => ({
    id: i.id,
    name: i.payload?.name ?? "",
    email: i.payload?.email ?? "",
    phone: i.payload?.phone ?? "",
    vehicle: i.payload?.vehicle ?? "",
    plate: i.payload?.plate ?? "",
    candidateIds: i.candidate_ids ?? []
  }));
  const dismissedClientMatches = dismissals.map((d) => [d.first_id, d.second_id]);
  return { data: { clients, bookings: result, catalog, clientImportReviews, dismissedClientMatches }, employee };
}
function employeeProjection(data) {
  const bookings = data.bookings.filter((b) => !b.hidden && b.assignedTo && b.status !== "Pending");
  const clients = bookings.map((b) => ({ id: "vehicle-" + b.id, name: "", email: "", phone: "", vehicle: b.vehicleName ?? data.clients.find((c) => c.id === b.clientId)?.vehicle ?? "Vehicle not set" }));
  return { catalog: [], clients, bookings: bookings.map((b) => ({
    id: b.id,
    clientId: "vehicle-" + b.id,
    service: b.service,
    addons: [],
    date: b.date,
    time: b.time,
    price: 0,
    duration: b.duration,
    status: b.status,
    receipt: false,
    notes: "",
    assignedTo: b.assignedTo,
    workStatus: b.workStatus,
    estimatedMinutes: b.estimatedMinutes
  })) };
}
var vehicleSchema = z.object({ id: z.string().min(1), name: z.string().max(200), color: z.string().max(100), plate: z.string().max(100), notes: z.string().max(5e3) });
var clientSchema = z.object({
  reentry: z.boolean().optional(),
  id: z.string().min(1),
  name: z.string().min(1).max(200),
  email: z.union([z.string().email().max(320), z.literal("")]).transform((value) => value || null),
  phone: z.string().max(100),
  emails: z.array(z.string().email().max(320)).max(100).optional(),
  phones: z.array(z.string().min(1).max(100)).max(100).optional(),
  vehicle: z.string().max(200),
  profession: z.string().max(200).optional(),
  vehicles: z.array(vehicleSchema).max(100).optional()
});
var catalogSchema = z.object({
  id: z.string().min(1),
  type: z.enum(["service", "addon"]),
  name: z.string().min(1).max(200),
  description: z.string().max(5e3),
  price: z.number().nonnegative().finite(),
  duration: z.string().max(100),
  enabled: z.boolean(),
  compatible: z.array(z.string()).max(200),
  quote: z.boolean().optional(),
  sortOrder: z.number().optional()
});
var bookingSchema = z.object({
  id: z.string().min(1),
  clientId: z.string().min(1),
  serviceId: z.string().optional(),
  service: z.string().min(1).max(200),
  addons: z.array(z.string()).max(100),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  price: z.number().nonnegative().finite(),
  duration: z.string().max(100),
  status: z.enum(["Pending", "Confirmed", "Completed"]),
  receipt: z.boolean(),
  notes: z.string().max(1e4),
  suppressEmail: z.boolean().optional(),
  assignedTo: z.enum(["Haris", "John"]).optional(),
  workStatus: z.enum(["Scheduled", "In progress", "Completed"]).optional(),
  estimatedMinutes: z.number().int().positive().max(1e5).optional(),
  tip: z.number().nonnegative().finite().optional(),
  vehicleId: z.string().optional(),
  vehicleName: z.string().max(200).optional(),
  dateOnly: z.boolean().optional(),
  addonDetails: z.array(z.object({ id: z.string(), name: z.string().max(200), price: z.number().nonnegative().finite() })).max(100).optional()
});
var employeeSchema = z.object({
  attendance: z.array(z.object({ id: z.string(), clockIn: z.string().datetime(), clockOut: z.string().datetime().nullable() })).max(2e4),
  corrections: z.array(z.object({
    id: z.string(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    clockIn: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    clockOut: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    reason: z.string().min(1).max(5e3),
    status: z.enum(["Approved", "Rejected"]).optional()
  })).max(1e4),
  notifications: z.boolean()
});
function durationFromLabel(label) {
  const numbers = (label.match(/\d+/g) ?? ["2"]).map(Number);
  const n = numbers[0];
  if (/day/i.test(label)) return Math.max(1, ...numbers) * 480;
  if (/hour|\bh\b/i.test(label)) return Math.max(1, n) * 60;
  if (/minute|min/i.test(label)) return Math.max(1, n);
  return 120;
}
async function normalizeChanges(raw, db) {
  const list = z.array(z.object({ kind: z.enum(["client", "booking", "catalog"]), op: z.enum(["create", "update", "delete"]), id: z.string().min(1).max(100), value: z.unknown() })).max(100).parse(raw);
  const serviceRows = await allRows(db, "service", "id,name,base_price,duration_min");
  const addonRows = await allRows(db, "addon", "id,name,slug,base_price,duration_min");
  return list.map((change) => {
    if (change.kind === "client") return { ...change, value: change.op === "delete" ? { id: change.id } : clientSchema.parse(change.value) };
    if (change.kind === "catalog") {
      const v2 = catalogSchema.parse(change.value);
      return { ...change, value: { ...v2, durationMinutes: durationFromLabel(v2.duration) } };
    }
    const v = bookingSchema.parse(change.value);
    const preferredAt = zonedTimeToUtc3(v.date + "T" + v.time + ":00", studioZone);
    if (Number.isNaN(preferredAt.getTime()) || formatInTimeZone2(preferredAt, studioZone, "yyyy-MM-dd HH:mm") !== v.date + " " + v.time) throw new Error("Invalid appointment date");
    const service = serviceRows.find((s) => s.id === v.serviceId) ?? serviceRows.find((s) => s.name === v.service);
    const details = v.addonDetails ?? v.addons.map((id) => {
      const a = addonRows.find((row) => row.id === id);
      return a ? { id, name: a.name, price: Number(a.base_price ?? 0) } : null;
    }).filter(Boolean);
    const linked = details.filter((a) => addonRows.some((row) => row.id === a.id));
    const window = appointmentWindow(
      v.date,
      v.time,
      Number(service?.duration_min ?? durationFromLabel(v.duration)),
      linked.map((a) => {
        const row = addonRows.find((r) => r.id === a.id);
        return { duration_min: Number(row.duration_min ?? 0), slug: row.slug?.replace(/^testing_/, "") };
      }),
      v.estimatedMinutes
    );
    return { ...change, value: {
      ...v,
      serviceId: service?.id,
      ...window,
      allowOverlap: true,
      addonDetails: details,
      linkedAddonDetails: linked,
      servicePrice: Math.max(0, v.price - details.reduce((sum, a) => sum + a.price, 0))
    } };
  });
}
function validateEmployeeUpdate(previous, next) {
  const now = Date.now();
  const closeToNow = (value) => Math.abs(new Date(value).getTime() - now) < 12e4;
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
    } else if (request.status || request.date > formatInTimeZone2(/* @__PURE__ */ new Date(), studioZone, "yyyy-MM-dd") || request.clockOut <= request.clockIn) return false;
  }
  return priorRequests.size === 0;
}

// ../../../tmp/prime-review-sync-vCAvKG/server/testingWorkspaceHandler.ts
async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!["GET", "POST"].includes(req.method ?? "")) return res.status(405).json({ error: "Method not allowed." });
  try {
    const identity = await workspaceIdentity(req);
    if (!identity) return res.status(401).json({ error: "A workspace account is required." });
    const db = serverSupabase();
    if (req.method === "GET") {
      const snapshot = await readWorkspace(db);
      return res.status(200).json({ ...snapshot, data: identity.role === "admin" ? snapshot.data : employeeProjection(snapshot.data), role: identity.role });
    }
    const body = z2.object({
      changes: z2.unknown().optional(),
      employee: employeeSchema.optional(),
      previousEmployee: employeeSchema.optional(),
      review: z2.object({ action: z2.enum(["merge", "dismiss", "resolve_import", "keep_import_separate"]), source: z2.string().uuid(), target: z2.string().uuid() }).optional(),
      clientArchive: z2.object({ action: z2.enum(["restore", "restore_all", "promote_reentry"]), id: z2.string().uuid().optional() }).optional(),
      deleteCompleted: z2.string().uuid().optional(),
      visibility: z2.object({ action: z2.enum(["restore", "restore_all"]), id: z2.string().uuid().optional() }).optional(),
      quickEntry: z2.object({
        id: z2.string().uuid(),
        name: z2.string().trim().min(1).max(200),
        vehicle: z2.string().trim().min(1).max(200),
        phone: z2.string().trim().max(100),
        email: z2.union([z2.string().email().max(320), z2.literal("")]),
        date: z2.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        price: z2.number().finite().nonnegative(),
        tip: z2.number().finite().nonnegative(),
        service: z2.string().trim().max(200),
        serviceId: z2.string().uuid().optional(),
        reentry: z2.boolean().optional()
      }).optional()
    }).parse(req.body);
    if ([body.review, body.visibility, body.quickEntry, body.clientArchive, body.deleteCompleted, body.changes, body.employee].filter((v) => v !== void 0).length !== 1)
      return res.status(400).json({ error: "Provide one update." });
    if (body.clientArchive || body.deleteCompleted) {
      if (identity.role !== "admin") return res.status(403).json({ error: "Admin access required." });
      if (body.clientArchive?.action === "restore" && !body.clientArchive.id) return res.status(400).json({ error: "Client ID required." });
      const { error } = body.clientArchive?.action === "promote_reentry" ? await db.rpc("testing_promote_reentry_clients") : body.clientArchive ? await db.rpc("testing_client_archive", { p_action: body.clientArchive.action, p_id: body.clientArchive.id ?? null }) : await db.rpc("testing_delete_completed_booking", { p_id: body.deleteCompleted });
      if (error?.message.includes("Re-entry contact conflict") || error?.code === "23505")
        return res.status(409).json({ error: "Some re-entry contacts still match existing clients. Resolve those records before activating the group." });
      if (error?.message.includes("no longer completed")) return res.status(409).json({ error: "This booking is no longer completed. Refresh and try again." });
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }
    if (body.visibility || body.quickEntry) {
      if (identity.role !== "admin") return res.status(403).json({ error: "Admin access required." });
      if (body.visibility) {
        if (body.visibility.action === "restore" && !body.visibility.id) return res.status(400).json({ error: "Booking ID required." });
        const { error } = await db.rpc("testing_booking_visibility", { p_action: body.visibility.action, p_id: body.visibility.id ?? null });
        if (error) throw error;
      } else if (body.quickEntry) {
        const v = body.quickEntry;
        if (v.date > formatInTimeZone3(/* @__PURE__ */ new Date(), "Europe/Athens", "yyyy-MM-dd")) return res.status(400).json({ error: "Completed dates cannot be in the future." });
        const clientId = randomUUID();
        const booking = (await normalizeChanges([{ kind: "booking", op: "create", id: v.id, value: {
          id: v.id,
          clientId,
          serviceId: v.serviceId,
          service: v.service || "Unspecified service",
          addons: [],
          date: v.date,
          time: "12:00",
          price: v.price,
          tip: v.tip,
          duration: "Not recorded",
          status: "Completed",
          receipt: false,
          notes: "",
          suppressEmail: true,
          dateOnly: true,
          vehicleName: v.vehicle
        } }], db))[0];
        if (v.reentry && !v.date.startsWith("2026-")) return res.status(400).json({ error: "Re-entry dates must be in 2026." });
        const { error } = await db.rpc(v.reentry ? "testing_log_reentry_booking" : "testing_log_completed_booking", { p_client: {
          id: clientId,
          name: v.name,
          email: v.email,
          phone: v.phone,
          vehicle: v.vehicle,
          vehicleId: randomUUID()
        }, p_booking: booking.value });
        if (error?.message.includes("Conflicting client contacts")) return res.status(409).json({ error: "The phone and email match different clients. Check the contact details before saving." });
        if (error) throw error;
      }
      return res.status(200).json({ ok: true });
    }
    if (body.review) {
      if (identity.role !== "admin") return res.status(403).json({ error: "Admin access required." });
      if (body.changes !== void 0 || body.employee !== void 0) return res.status(400).json({ error: "Provide one update." });
      const { action, source, target } = body.review;
      const { error } = action === "keep_import_separate" ? await db.rpc("testing_keep_import_separate", { p_source: source }) : await db.rpc("testing_review_client", { p_action: action, p_source: source, p_target: target });
      if (error) return res.status(409).json({ error: "This client review is no longer available. Refresh and try again." });
      return res.status(200).json({ ok: true });
    }
    if (body.changes !== void 0 === (body.employee !== void 0)) return res.status(400).json({ error: "Provide one update." });
    if (body.changes !== void 0) {
      if (identity.role !== "admin") return res.status(403).json({ error: "Admin access required." });
      const changes = await normalizeChanges(body.changes, db);
      const { error } = await db.rpc("testing_workspace_apply", { p_changes: changes });
      if (error) throw error;
      const created = changes.filter((c) => c.kind === "booking" && c.op === "create" && !c.value.suppressEmail && c.value.status !== "Completed");
      if (created.length) {
        let data;
        try {
          data = (await readWorkspace(db)).data;
        } catch {
          return res.status(200).json({ ok: true, emailSent: false });
        }
        let emailSent = true;
        for (const change of created) {
          const booking = data.bookings.find((b) => b.id === change.id);
          const client = data.clients.find((c) => c.id === booking?.clientId);
          if (!booking || !client) {
            emailSent = false;
            continue;
          }
          try {
            const sent = await notifyBooking({
              name: client.name,
              email: client.email,
              phone: client.phone,
              vehicle: booking.vehicleName ?? client.vehicle,
              notes: booking.notes,
              date: booking.date,
              time: booking.time,
              service: booking.service,
              confirmed: booking.status === "Confirmed",
              addons: booking.addonDetails?.map((a) => a.name) ?? []
            });
            emailSent = emailSent && sent;
          } catch {
            emailSent = false;
          }
        }
        return res.status(200).json({ ok: true, emailSent });
      }
    } else if (body.employee) {
      if (!body.previousEmployee) return res.status(400).json({ error: "Previous attendance data is required." });
      const previous = body.previousEmployee;
      if (identity.role === "employee" && !validateEmployeeUpdate(previous, body.employee))
        return res.status(403).json({ error: "This attendance change is not allowed." });
      const { error } = await db.rpc("testing_workspace_save_employee", { p_previous: previous, p_next: body.employee });
      if (error) throw error;
    }
    return res.status(200).json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error?.message ?? "");
    if (message.includes("Catalog item is used")) return res.status(409).json({ error: "This item is used by bookings. Disable it instead." });
    if (message.includes("Employee data changed")) return res.status(409).json({ error: "Attendance changed elsewhere. The workspace has been refreshed." });
    if (message.includes("no longer available") || message.includes("studio block")) return res.status(409).json({ error: "That appointment time is no longer available." });
    if (error instanceof z2.ZodError || message.startsWith("Invalid")) return res.status(400).json({ error: "Invalid workspace data." });
    console.error("Testing workspace request failed", message);
    return res.status(500).json({ error: "Could not save or load workspace data." });
  }
}
export {
  handler as default
};
