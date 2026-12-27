// server/testingWorkspaceAuth.ts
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
  if (role === "employee") {
    return {
      role: "employee",
      id: data.user.id,
      email: data.user.email ?? "",
      name: String(data.user.app_metadata?.employee_name ?? data.user.user_metadata?.full_name ?? "Employee"),
      legacyHaris: data.user.app_metadata?.employee_name === "Haris"
    };
  }
  return null;
}

// server/testingPublicBooking.ts
import { z } from "zod";

// src/lib/bookingContact.ts
var isAdminBookingEmail = (email) => (email ?? "").trim().toLowerCase() === "admin";
var isBookingEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

// server/testingSchedule.ts
import { zonedTimeToUtc as zonedTimeToUtc2 } from "date-fns-tz";
import { parseISO as parseISO2 } from "date-fns";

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
var bookingStartTimes = [
  "08:00",
  "09:00",
  "10:00",
  "11:00",
  "12:00",
  "13:00",
  "14:00",
  "17:00",
  "18:00",
  "19:00"
];
function getBookingStartTimes(_date, _maintenance = false) {
  return bookingStartTimes;
}
function fitsBookingDay(time, durationMinutes) {
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  if (!match || !Number.isFinite(durationMinutes) || durationMinutes < 0) return false;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return false;
  const start = hours * 60 + minutes;
  const open = 8 * 60;
  const quietStart = 15 * 60;
  const quietEnd = 17 * 60;
  const close = 20 * 60;
  if (start < open || start >= close || start >= quietStart && start < quietEnd) return false;
  const remaining = start < quietStart ? quietStart - start + close - quietEnd : close - start;
  return durationMinutes <= remaining;
}

// src/lib/bookingSchedule.ts
import { formatInTimeZone, zonedTimeToUtc } from "date-fns-tz";
import { addDays, format, parseISO } from "date-fns";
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

// server/testingSchedule.ts
var zone2 = "Europe/Athens";
function validStart(date, time, maintenance) {
  const day = parseISO2(date);
  if (!Number.isFinite(day.getTime()) || day.getDay() === 0 || !getBookingStartTimes(date, maintenance).includes(time)) return false;
  const start = zonedTimeToUtc2(date + "T" + time + ":00", zone2);
  return Number.isFinite(start.getTime()) && start.getTime() > Date.now();
}

// src/lib/testingBookingAddons.ts
var bookingAddons = [
  { name: "Spray Sealant", description: "Quick gloss and hydrophobic protection. Lasts 3 months.", price: 30 },
  { name: "Exterior Trim Ceramic Coating", description: "UV protection and color restoration. Lasts 3 years.", price: 100, from: true },
  { name: "Window Ceramic Coating", description: "Water repellency for clearer rain driving. 2-year option.", price: 150, from: true },
  { name: "Wheel Ceramic Coating", description: "Protects wheel surfaces for 18 months.", price: 150, from: true },
  { name: "Paint Ceramic Coating", description: "2\u20135 year paint ceramic coating. Price upon quote.", from: true },
  { name: "Headlight Restoration & Ceramic Coating", description: "Remove oxidation and seal for crisp night visibility.", price: 100, from: true }
];
function availableBookingAddons(serviceName, category) {
  if (!serviceName || category === null) return [];
  if (category !== 1) return bookingAddons.filter((a) => a.name !== "Paint Ceramic Coating");
  if (serviceName === "Paint Enhancement") return bookingAddons.filter((a) => ["Wheel Ceramic Coating", "Paint Ceramic Coating", "Window Ceramic Coating"].includes(a.name));
  if (serviceName === "Paint Correction And Ceramic Coating") return bookingAddons.filter((a) => ["Wheel Ceramic Coating", "Window Ceramic Coating"].includes(a.name));
  return [];
}
function bookingServiceCategory(name) {
  return ["Gloss Enhancement", "Paint Enhancement", "Paint Correction And Ceramic Coating"].includes(name ?? "") ? 1 : 0;
}
function filterBookingAddons(addons, service, category = bookingServiceCategory(service?.name)) {
  if (!service?.id) return [];
  const defaults = availableBookingAddons(service.name, category);
  return addons.filter((addon) => addon.compatible.length ? addon.compatible.includes(service.id) : defaults.some((item) => item.name === addon.name));
}

// server/testingPublicBooking.ts
async function publicCatalog(db, includeAdminOnly = false) {
  const [services, addons, meta] = await Promise.all([
    db.from("service").select("id,name,base_price,duration_min,active"),
    db.from("addon").select("id,slug,name,base_price,duration_min,active"),
    db.from("testing_workspace_meta").select("entity_id,payload").eq("kind", "catalog")
  ]);
  if (services.error) throw services.error;
  if (addons.error) throw addons.error;
  if (meta.error) throw meta.error;
  const managed = (meta.data ?? []).filter((m) => {
    const item = m.payload;
    return item?.testingManaged && (item.enabled || includeAdminOnly && item.type === "service" && item.adminOnly);
  });
  const extra = new Map(managed.map((m) => [m.entity_id, m.payload]));
  return {
    services: (services.data ?? []).filter((s) => extra.get(s.id)?.type === "service").sort((a, b) => (extra.get(a.id)?.sortOrder ?? 9999) - (extra.get(b.id)?.sortOrder ?? 9999)).map((s) => ({
      ...s,
      name: String(extra.get(s.id).name),
      base_price: Number(extra.get(s.id).price),
      description: String(extra.get(s.id).bookingDescription ?? extra.get(s.id).description ?? ""),
      duration: extra.get(s.id).duration,
      detailDescription: extra.get(s.id).detailDescription,
      included: extra.get(s.id).included,
      category: extra.get(s.id).category,
      quote: !!extra.get(s.id).quote,
      active: true
    })),
    addons: (addons.data ?? []).filter((a) => extra.get(a.id)?.type === "addon").sort((a, b) => (extra.get(a.id)?.sortOrder ?? 9999) - (extra.get(b.id)?.sortOrder ?? 9999)).map((a) => ({
      ...a,
      name: String(extra.get(a.id).name),
      slug: a.slug?.replace(/^testing_/, ""),
      base_price: Number(extra.get(a.id).price),
      description: String(extra.get(a.id).bookingDescription ?? extra.get(a.id).description ?? ""),
      bookingDescription: extra.get(a.id).bookingDescription,
      quote: !!extra.get(a.id).quote,
      compatible: extra.get(a.id).compatible ?? [],
      active: true
    }))
  };
}
function allowedAddons(catalog, service) {
  return filterBookingAddons(catalog.addons, service);
}
function selection(catalog, serviceId, addonIds) {
  const service = catalog.services.find((s) => s.id === serviceId);
  if (!service) throw new Error("Invalid service");
  const allowed = allowedAddons(catalog, service);
  const addons = [...new Set(addonIds)].map((id2) => allowed.find((a) => a.id === id2));
  if (addons.some((a) => !a)) throw new Error("Invalid add-on");
  return { service, addons: addons.filter((a) => !!a) };
}
var publicRequest = z.object({
  requestId: z.string().uuid(),
  name: z.string().trim().min(1).max(200),
  email: z.string().trim().max(320).refine((v) => isAdminBookingEmail(v) || isBookingEmail(v)),
  phone: z.string().trim().min(1).max(100),
  vehicle: z.string().trim().min(1).max(200),
  notes: z.string().max(5e3).default(""),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  serviceId: z.string().min(1).max(100),
  addonIds: z.array(z.string().max(100)).max(30).default([])
});
function bookingWindow(date, time, service, addons) {
  return appointmentWindow(date, time, Number(service.duration_min ?? 0), addons.map((a) => ({ duration_min: Number(a.duration_min ?? 0), slug: a.slug ?? void 0 })));
}
function checkStart(date, time, service) {
  return validStart(date, time, bookingServiceCategory(service.name) === 0);
}

// server/bookedWindows.ts
import { formatInTimeZone as formatInTimeZone2 } from "date-fns-tz";

// src/lib/customBookingDuration.ts
function customBookingMinutes(label) {
  const match = /^\s*(\d+(?:[.,]\d+)?)\s*(h|hr|hrs|hours?|m|mins?|minutes?|d|days?)?\s*$/i.exec(label);
  if (!match) return void 0;
  const amount2 = Number(match[1].replace(",", "."));
  const unit = (match[2] ?? "h").toLowerCase();
  const minutes = Math.round(amount2 * (unit.startsWith("d") ? 480 : unit.startsWith("m") ? 1 : 60));
  return Number.isSafeInteger(minutes) && minutes > 0 && minutes <= 1e5 ? minutes : void 0;
}

// server/bookedWindows.ts
var isBookedAt = (at, windows) => {
  const time = new Date(at).getTime();
  return windows.some((window) => window.start <= time && time < window.end);
};
function isBookedDuring(start, end, windows) {
  const from = Date.parse(start), until = Date.parse(end);
  if (until <= from) return isBookedAt(start, windows);
  return windows.some((window) => window.start < until && window.end > from);
}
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

// server/studioBooking.ts
import { z as z3 } from "zod";
import { formatInTimeZone as formatInTimeZone3 } from "date-fns-tz";
import { parseISO as parseISO3, isValid, eachDayOfInterval, endOfMonth, format as format2 } from "date-fns";

// src/lib/studioCatalog.ts
import { z as z2 } from "zod";
var id = z2.string().regex(/^[a-z0-9-]{1,100}$/);
var amount = z2.number().finite().min(0).max(9999999).multipleOf(0.01);
var range = z2.string().regex(/^(?:\d+(?:[.–-]\d+)?\+?)?$/);
var categorySchema = z2.object({
  id,
  name: z2.string().trim().min(1).max(200),
  nameEl: z2.string().trim().min(1).max(200),
  description: z2.string().trim().min(1).max(4e3),
  descriptionEl: z2.string().trim().min(1).max(4e3),
  image: z2.string().max(2048).regex(/^(?:full|paint|hero|ceramic|wash|https:\/\/[^\s]+|\/(?!\/)[^\s]+)$/),
  active: z2.boolean(),
  featured: z2.boolean(),
  order: z2.number().int()
});
var itemSchema = categorySchema.extend({
  category: id,
  surface: z2.boolean().default(false),
  archived: z2.boolean().optional(),
  price: amount.nullable(),
  sizes: z2.array(amount).length(3).nullable(),
  labour: range,
  days: range,
  years: range,
  minutes: z2.number().int().min(0).max(1e5).nullable(),
  mode: z2.enum(["quote", "appointment", "consultation", "upgrade"]),
  included: z2.string().max(8e3),
  includedEl: z2.string().max(8e3),
  upgrades: z2.array(id).max(100),
  group: z2.union([id, z2.literal("")]),
  covers: z2.array(id).max(100)
});
var studioSchema = z2.object({
  categories: z2.array(categorySchema).max(50),
  items: z2.array(itemSchema).max(500)
}).superRefine(({ categories, items }, ctx) => {
  const fail = (message) => ctx.addIssue({ code: "custom", message });
  for (const list of [categories, items]) {
    if (new Set(list.map((x) => x.id)).size !== list.length) fail("Duplicate identifier");
  }
  for (const item of items) {
    if (!categories.some((c) => c.id === item.category)) fail("Unknown category");
    if (item.mode === "upgrade" && !item.group) fail("Upgrade-only items need a group");
    if (new Set(item.upgrades).size !== item.upgrades.length) fail("Duplicate upgrade");
    if (item.mode === "appointment" && (!item.minutes || item.minutes > 600 || !item.sizes && item.price == null || item.days))
      fail("Appointment services need pricing, 1\u2013600 scheduled minutes and no multi-day range");
    for (const upgrade of item.upgrades) {
      const target = items.find((t) => t.id === upgrade);
      if (!target || target.id === item.id || !target.group || conflicts(item, target))
        fail("Invalid or already included upgrade for " + item.name);
    }
  }
});
var sizes = ["small", "medium", "large"];
function conflicts(a, b) {
  return a.id === b.id || !!a.group && a.group === b.group || a.covers.includes(b.group) || b.covers.includes(a.group);
}

// server/studioBooking.ts
var requestSchema = publicRequest.omit({ date: true, time: true }).extend({
  size: z3.enum(sizes).optional(),
  revision: z3.string().min(1),
  action: z3.enum(["quote", "book"]),
  date: publicRequest.shape.date.optional(),
  time: publicRequest.shape.time.optional()
});
var decisionSchema = z3.object({
  requestId: publicRequest.shape.requestId,
  action: z3.enum(["schedule", "close"]),
  date: publicRequest.shape.date.optional(),
  time: publicRequest.shape.time.optional(),
  minutes: z3.number().int().positive().max(1e5).optional(),
  price: z3.number().finite().min(0).max(9999999).multipleOf(0.01).optional()
});
function studioWindows(date, minutes, manual) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !isValid(parseISO3(date)) || !Number.isInteger(minutes) || minutes <= 0)
    throw new Error("Invalid appointment");
  return getBookingStartTimes(date).filter((time) => validStart(date, time, false) && (manual || fitsBookingDay(time, minutes))).map((time) => ({ time, ...appointmentWindow(date, time, 0, [], minutes), capacity: 1 }));
}
function fitsCalendar(slot, bookings, blocks) {
  const overlaps = (b) => b.start < Date.parse(slot.occupiedUntil) && b.end > Date.parse(slot.preferredAt);
  return !blocks.some(overlaps) && bookings.filter(overlaps).length < slot.capacity;
}
async function loadCalendar(db, before) {
  const [bookings, blocks] = await Promise.all([
    readBookedWindows(db, before),
    db.from("admin_block").select("start_at,minutes").lt("start_at", before)
  ]);
  if (blocks.error) throw blocks.error;
  const holds = blocks.data.map((b) => ({
    start: Date.parse(b.start_at),
    end: Date.parse(b.start_at) + b.minutes * 6e4
  }));
  return (slot) => fitsCalendar(slot, bookings, holds);
}
function displaySlot(slot) {
  return { ...slot, until: formatInTimeZone3(slot.occupiedUntil, "Europe/Athens", "yyyy-MM-dd HH:mm") };
}
async function studioMonth(db, month, minutes, admin = false) {
  const start = parseISO3(month + "-01");
  if (!/^\d{4}-\d{2}$/.test(month) || !isValid(start)) throw new Error("Invalid month");
  const dates = eachDayOfInterval({ start, end: endOfMonth(start) }).map((day) => format2(day, "yyyy-MM-dd"));
  const days = dates.map((date) => {
    const slots = studioWindows(date, minutes ?? 1, false);
    return { date, slots, starts: admin ? studioWindows(date, 1, false) : slots };
  });
  const before = days.flatMap(({ slots, starts }) => [...slots, ...starts]).reduce((latest, slot) => slot.occupiedUntil > latest ? slot.occupiedUntil : latest, "");
  const available = before ? await loadCalendar(db, before) : () => false;
  return Object.fromEntries(
    days.map(({ date, slots, starts }) => {
      const times = slots.filter(available).map((slot) => ({ time: slot.time, until: displaySlot(slot).until }));
      return [
        date,
        {
          status: !starts.length ? "closed" : !times.length ? admin && starts.some(available) ? "limited" : "full" : times.length < slots.length ? "limited" : "open",
          times
        }
      ];
    })
  );
}

// server/entries/testing-admin-availability.ts
async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed." });
  try {
    const identity = await workspaceIdentity(req);
    if (identity?.role !== "admin") return res.status(403).json({ error: "Admin access required." });
    if (typeof req.query.month === "string") {
      const raw = req.query.durationMinutes;
      if (typeof raw !== "string" || !/^\d+$/.test(raw) || Number(raw) < 1 || Number(raw) > 1e5)
        return res.status(400).json({ error: "Invalid duration." });
      const days = await studioMonth(serverSupabase(), req.query.month, Number(raw), true);
      return res.status(200).json({ days });
    }
    const date = String(req.query.date ?? "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ error: "Invalid date." });
    const db = serverSupabase();
    const custom = req.query.customMinutes !== void 0;
    const rawMinutes = custom ? req.query.customMinutes : req.query.durationMinutes;
    if (rawMinutes !== void 0 && (typeof rawMinutes !== "string" || !/^\d+$/.test(rawMinutes) || Number(rawMinutes) < 1 || Number(rawMinutes) > 1e5))
      return res.status(400).json({ error: "Invalid duration." });
    const minutes = rawMinutes === void 0 ? void 0 : Number(rawMinutes);
    const customService = { name: "Custom service", duration_min: 0 };
    const { service, addons } = custom ? { service: customService, addons: [] } : selection(
      await publicCatalog(db, true),
      String(req.query.serviceId ?? ""),
      String(req.query.addonIds ?? "").split(",").filter(Boolean)
    );
    const maintenance = ["Exterior Maintenance Wash", "Complete Maintenance Detail"].includes(service.name);
    const times = getBookingStartTimes(date, maintenance);
    const candidates = times.map((time) => ({
      time,
      window: !checkStart(date, time, service) ? null : minutes !== void 0 ? appointmentWindow(date, time, 0, [], minutes) : bookingWindow(date, time, service, addons)
    }));
    const ends = candidates.flatMap((c) => c.window ? [Date.parse(c.window.occupiedUntil)] : []);
    const bookedWindows = ends.length ? await readBookedWindows(db, new Date(Math.max(...ends) + 1).toISOString()) : [];
    const slots = await Promise.all(
      candidates.map(async ({ time, window }) => {
        if (!window) return { time, status: "unavailable", booked: false };
        if (isBookedDuring(window.preferredAt, window.occupiedUntil, bookedWindows))
          return { time, status: "booked", booked: true };
        const { error } = await db.rpc("testing_workspace_assert_slot", {
          p_at: window.preferredAt,
          p_minutes: Math.max(1, window.durationMinutes),
          p_capacity: window.capacity
        });
        if (error && !/no longer available|studio block/.test(error.message)) throw error;
        return { time, status: error ? "unavailable" : "available", booked: false };
      })
    );
    return res.status(200).json({ slots, times: slots.filter((s) => s.status === "available").map((s) => s.time) });
  } catch {
    return res.status(400).json({ error: "Could not check availability." });
  }
}
export {
  handler as default
};
