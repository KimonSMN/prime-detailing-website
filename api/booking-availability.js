// server/bookedWindows.ts
import { formatInTimeZone as formatInTimeZone2 } from "date-fns-tz";

// src/lib/bookingSchedule.ts
import { formatInTimeZone, zonedTimeToUtc } from "date-fns-tz";
import { addDays, format, parseISO } from "date-fns";

// src/lib/bookingDuration.ts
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
function scheduledServiceMinutes(minutes, _extraStaff) {
  return Number.isFinite(minutes) ? Math.max(0, minutes) : 0;
}
function scheduledAddonMinutes(minutes, extraStaff, _slug) {
  return scheduledServiceMinutes(minutes, extraStaff);
}

// src/lib/bookingSchedule.ts
var zone = "Europe/Athens";
function bookingWorkMinutes(date, serviceMinutes, addons) {
  const extra = isExtraStaffPeriod(date);
  return scheduledServiceMinutes(serviceMinutes, extra) + addons.reduce((sum, a) => sum + scheduledAddonMinutes(a.duration_min, extra, a.slug), 0);
}
function appointmentWindow(date, time, serviceMinutes, addons, overrideMinutes) {
  const start = zonedTimeToUtc(date + "T" + time + ":00", zone);
  if (!Number.isFinite(start.getTime()) || formatInTimeZone(start, zone, "yyyy-MM-dd HH:mm") !== date + " " + time) throw new Error("Invalid appointment date");
  const extra = isExtraStaffPeriod(date);
  let remaining = overrideMinutes ?? bookingWorkMinutes(date, serviceMinutes, addons);
  if (!Number.isInteger(remaining) || remaining < 0) throw new Error("Invalid appointment duration");
  if (remaining === 0) {
    return { preferredAt: start.toISOString(), occupiedUntil: start.toISOString(), durationMinutes: 0, capacity: extra ? 2 : 1 };
  }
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

// src/lib/customBookingDuration.ts
function customBookingMinutes(label) {
  const match = /^\s*(\d+(?:[.,]\d+)?)\s*(h|hr|hrs|hours?|m|mins?|minutes?|d|days?)?\s*$/i.exec(label);
  if (!match) return void 0;
  const amount = Number(match[1].replace(",", "."));
  const unit = (match[2] ?? "h").toLowerCase();
  const minutes = Math.round(amount * (unit.startsWith("d") ? 480 : unit.startsWith("m") ? 1 : 60));
  return Number.isSafeInteger(minutes) && minutes > 0 && minutes <= 1e5 ? minutes : void 0;
}

// server/bookedWindows.ts
async function readBookedWindows(db, before) {
  const bookings = [];
  for (let offset = 0; ; offset += 1e3) {
    const { data, error } = await db.from("booking").select("id,preferred_at,status").in("status", ["pending", "confirmed"]).lt("preferred_at", before).order("preferred_at").order("id").range(offset, offset + 999);
    if (error) throw error;
    bookings.push(...data ?? []);
    if ((data?.length ?? 0) < 1e3) break;
  }
  const metadata = /* @__PURE__ */ new Map();
  const legacyMinutes = /* @__PURE__ */ new Map();
  const serviceMinutes = /* @__PURE__ */ new Map();
  const addonMinutes = /* @__PURE__ */ new Map();
  const [services, addons] = await Promise.all([
    db.from("service").select("id,duration_min"),
    db.from("addon").select("id,duration_min")
  ]);
  if (services.error) throw services.error;
  if (addons.error) throw addons.error;
  const serviceById = new Map((services.data ?? []).map((s) => [s.id, Number(s.duration_min) || 0]));
  const addonById = new Map((addons.data ?? []).map((a) => [a.id, Number(a.duration_min) || 0]));
  for (let i = 0; i < bookings.length; i += 100) {
    const batch = bookings.slice(i, i + 100);
    const ids = batch.map((b) => b.id);
    const [meta, legacy, serviceLinks, addonLinks] = await Promise.all([
      db.from("testing_workspace_meta").select("entity_id,payload").eq("kind", "booking").in("entity_id", batch.map((b) => b.id)),
      db.from("scheduled_booking_availability").select("preferred_at,status,total_minutes").in("preferred_at", batch.map((b) => b.preferred_at)),
      db.from("booking_service").select("booking_id,service_id,quantity").in("booking_id", ids),
      db.from("booking_addon").select("booking_id,addon_id,quantity").in("booking_id", ids)
    ]);
    if (meta.error) throw meta.error;
    if (legacy.error) throw legacy.error;
    if (serviceLinks.error) throw serviceLinks.error;
    if (addonLinks.error) throw addonLinks.error;
    for (const link of serviceLinks.data ?? []) serviceMinutes.set(
      link.booking_id,
      (serviceMinutes.get(link.booking_id) ?? 0) + (serviceById.get(link.service_id) ?? 0) * Number(link.quantity ?? 1)
    );
    for (const link of addonLinks.data ?? []) addonMinutes.set(
      link.booking_id,
      (addonMinutes.get(link.booking_id) ?? 0) + (addonById.get(link.addon_id) ?? 0) * Number(link.quantity ?? 1)
    );
    for (const row of meta.data ?? []) metadata.set(row.entity_id, row.payload);
    for (const row of legacy.data ?? []) {
      const key = new Date(row.preferred_at).getTime() + ":" + row.status;
      legacyMinutes.set(key, Math.max(legacyMinutes.get(key) ?? 0, Number(row.total_minutes) || 0));
    }
  }
  return bookings.flatMap((booking) => {
    const start = new Date(booking.preferred_at).getTime();
    const payload = metadata.get(booking.id);
    const storedEnd = Date.parse(payload?.occupiedUntil ?? "");
    if (payload?.estimatedMinutes === 0 && storedEnd === start) return [];
    const customMinutes = !serviceMinutes.has(booking.id) && typeof payload?.duration === "string" ? customBookingMinutes(payload.duration) : void 0;
    const nominal = payload?.estimatedMinutes != null ? Number(payload.estimatedMinutes) : customMinutes ?? (serviceMinutes.get(booking.id) ?? 0) + (addonMinutes.get(booking.id) ?? 0);
    const date = formatInTimeZone2(booking.preferred_at, "Europe/Athens", "yyyy-MM-dd");
    const time = formatInTimeZone2(booking.preferred_at, "Europe/Athens", "HH:mm");
    let nominalEnd = start;
    if (Number.isInteger(nominal) && nominal > 0) {
      try {
        nominalEnd = Date.parse(appointmentWindow(date, time, 0, [], nominal).occupiedUntil);
      } catch {
        nominalEnd = start + nominal * 6e4;
      }
    }
    if (Number.isFinite(storedEnd) && storedEnd > start) {
      const end = storedEnd - start >= nominal * 6e4 ? storedEnd : Math.max(storedEnd, nominalEnd);
      return [{ start, end }];
    }
    const legacy = legacyMinutes.get(start + ":" + booking.status);
    if (legacy) return [{ start, end: Math.max(start + legacy * 6e4, nominalEnd) }];
    if (nominalEnd > start) return [{ start, end: nominalEnd }];
    if (nominal === 0 && (payload?.estimatedMinutes === 0 || serviceMinutes.has(booking.id) || addonMinutes.has(booking.id))) return [];
    const minutes = Number(payload?.estimatedMinutes) || 1;
    try {
      const end = Date.parse(appointmentWindow(date, time, 0, [], minutes).occupiedUntil);
      return [{ start, end }];
    } catch {
      return [{ start, end: start + minutes * 6e4 }];
    }
  });
}

// server/testingWorkspace.ts
import { formatInTimeZone as formatInTimeZone3, zonedTimeToUtc as zonedTimeToUtc3 } from "date-fns-tz";
import { z } from "zod";

// server/testingSchedule.ts
import { zonedTimeToUtc as zonedTimeToUtc2 } from "date-fns-tz";
import { parseISO as parseISO2 } from "date-fns";

// server/testingWorkspace.ts
async function allRows(db, table, columns = "*") {
  const rows = [];
  for (let from = 0; ; from += 1e3) {
    const { data, error } = await db.from(table).select(columns).range(from, from + 999);
    if (error) throw error;
    rows.push(...data ?? []);
    if ((data?.length ?? 0) < 1e3) return rows;
  }
}
var vehicleSchema = z.object({ id: z.string().min(1), name: z.string().max(200), color: z.string().max(100), plate: z.string().max(100), notes: z.string().max(5e3) });
var clientSchema = z.object({
  nameAliases: z.array(z.string().max(200)).max(100).optional(),
  fallbackEmail: z.string().max(320).optional(),
  fallbackPhone: z.string().max(100).optional(),
  reentry: z.boolean().optional(),
  contactEdited: z.boolean().optional(),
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
  durationMinutes: z.number().int().min(0).max(10080).optional(),
  bookingDescription: z.string().max(5e3).optional(),
  detailDescription: z.string().max(1e4).optional(),
  category: z.enum(["detailing", "paint"]).optional(),
  included: z.array(z.object({ title: z.string().min(1).max(200), items: z.array(z.string().max(1e3)).max(100) })).max(20).optional(),
  enabled: z.boolean(),
  adminOnly: z.boolean().optional(),
  compatible: z.array(z.string()).max(200),
  quote: z.boolean().optional(),
  sortOrder: z.number().optional()
});
var longevityMonths = z.number().int().min(1).max(1200).nullable();
var coatingLongevitySchema = z.object({
  longevityMinMonths: longevityMonths,
  longevityMaxMonths: longevityMonths,
  productName: z.string().trim().min(1).max(100).nullable().optional()
}).refine((v) => v.longevityMaxMonths === null || v.longevityMinMonths !== null && v.longevityMaxMonths >= v.longevityMinMonths);
var bookingSchema = z.object({
  studioServiceId: z.string().optional(),
  adminCustomTime: z.boolean().optional(),
  vehicleSize: z.string().optional(),
  id: z.string().min(1),
  clientId: z.string(),
  clientName: z.string().trim().min(1).max(200).nullish().transform((v) => v ?? void 0),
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
  vehicleId: z.string().nullish().transform((v) => v ?? void 0),
  vehicleName: z.string().max(200).optional(),
  dateOnly: z.boolean().optional(),
  addonDetails: z.array(z.object({ id: z.string(), name: z.string().max(200), price: z.number().nonnegative().finite() })).max(100).optional(),
  coatingTypesToLog: z.array(z.string().trim().min(1).max(100)).max(12).optional(),
  maintenanceCoatingIds: z.array(z.string().uuid()).max(100).optional(),
  coatingLongevity: z.record(z.string().max(100), coatingLongevitySchema).refine((v) => Object.keys(v).length <= 12).optional()
}).refine((b) => !!b.clientId || !!b.clientName, "A client name is required for an unlinked booking");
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

// server/testingWorkspaceAuth.ts
import { createClient } from "@supabase/supabase-js";
function serverSupabase() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Missing Supabase server configuration");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

// server/publicBookingAvailability.ts
import { addDays as addDays2, format as format2, parseISO as parseISO3 } from "date-fns";
import { formatInTimeZone as formatInTimeZone4, zonedTimeToUtc as zonedTimeToUtc4 } from "date-fns-tz";
var zone2 = "Europe/Athens";
function calendarRange(from, to) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) throw new Error("Invalid date range");
  const start = zonedTimeToUtc4(from + "T00:00:00", zone2);
  const end = zonedTimeToUtc4(to + "T00:00:00", zone2);
  if (!Number.isFinite(+start) || !Number.isFinite(+end) || formatInTimeZone4(start, zone2, "yyyy-MM-dd") !== from || formatInTimeZone4(end, zone2, "yyyy-MM-dd") !== to || end <= start || +end - +start > 94 * 864e5) throw new Error("Invalid date range");
  return { start, end };
}
function busyHours(from, to, windows) {
  calendarRange(from, to);
  const days = {};
  for (let day = from; day < to; day = format2(addDays2(parseISO3(day), 1), "yyyy-MM-dd")) {
    const hours = [];
    for (let hour = 8; hour < 20; hour++) {
      const label = String(hour).padStart(2, "0") + ":00";
      const next = String(hour + 1).padStart(2, "0") + ":00";
      const start = +zonedTimeToUtc4(day + "T" + label + ":00", zone2);
      const end = +zonedTimeToUtc4(day + "T" + next + ":00", zone2);
      if (windows.some((w) => w.start < end && w.end > start)) hours.push(label);
    }
    if (hours.length) days[day] = hours;
  }
  return days;
}

// server/entries/booking-availability.ts
async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed." });
  const from = String(req.query.from ?? ""), to = String(req.query.to ?? "");
  let range;
  try {
    range = calendarRange(from, to);
  } catch {
    return res.status(400).json({ error: "Invalid date range." });
  }
  try {
    const db = serverSupabase();
    const [bookings, blocks] = await Promise.all([
      readBookedWindows(db, range.end.toISOString()),
      allRows(db, "admin_block", "start_at,minutes")
    ]);
    const windows = [...bookings, ...blocks.map((b) => ({
      start: Date.parse(b.start_at),
      end: Date.parse(b.start_at) + Number(b.minutes) * 6e4
    }))].filter((w) => w.start < +range.end && w.end > +range.start);
    return res.status(200).json({ days: busyHours(from, to, windows) });
  } catch (error) {
    console.error("Could not load booking availability", error);
    return res.status(503).json({ error: "Could not load availability. Please try again." });
  }
}
export {
  handler as default
};
