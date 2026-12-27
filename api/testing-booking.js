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

// server/studioBooking.ts
import { z as z3 } from "zod";
import { formatInTimeZone as formatInTimeZone3 } from "date-fns-tz";
import { parseISO as parseISO3, isValid, eachDayOfInterval, endOfMonth, format as format2 } from "date-fns";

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

// src/lib/studioCatalog.ts
import { z } from "zod";
var id = z.string().regex(/^[a-z0-9-]{1,100}$/);
var amount = z.number().finite().min(0).max(9999999).multipleOf(0.01);
var range = z.string().regex(/^(?:\d+(?:[.–-]\d+)?\+?)?$/);
var categorySchema = z.object({
  id,
  name: z.string().trim().min(1).max(200),
  nameEl: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1).max(4e3),
  descriptionEl: z.string().trim().min(1).max(4e3),
  image: z.string().max(2048).regex(/^(?:full|paint|hero|ceramic|wash|https:\/\/[^\s]+|\/(?!\/)[^\s]+)$/),
  active: z.boolean(),
  featured: z.boolean(),
  order: z.number().int()
});
var itemSchema = categorySchema.extend({
  category: id,
  surface: z.boolean().default(false),
  archived: z.boolean().optional(),
  price: amount.nullable(),
  sizes: z.array(amount).length(3).nullable(),
  labour: range,
  days: range,
  years: range,
  minutes: z.number().int().min(0).max(1e5).nullable(),
  mode: z.enum(["quote", "appointment", "consultation", "upgrade"]),
  included: z.string().max(8e3),
  includedEl: z.string().max(8e3),
  upgrades: z.array(id).max(100),
  group: z.union([id, z.literal("")]),
  covers: z.array(id).max(100)
});
var studioSchema = z.object({
  categories: z.array(categorySchema).max(50),
  items: z.array(itemSchema).max(500)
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
function published(c) {
  const byOrder = (a, b) => a.order - b.order;
  const categories = c.categories.filter((g) => g.active).sort(byOrder);
  const items = c.items.filter((t) => !t.archived && t.active && categories.some((g) => g.id === t.category)).sort(byOrder);
  return {
    categories: categories.filter((g) => items.some((t) => t.category === g.id && t.mode !== "upgrade")),
    items
  };
}
function isInspectionEnquiry(item) {
  return item.category === "correction" || item.category === "ceramic";
}
function availableUpgrades(c, service) {
  return c.items.filter(
    (t) => !t.archived && t.active && t.group && service.upgrades.includes(t.id) && !conflicts(service, t)
  );
}
function priceFor(t, size) {
  return t.sizes ? t.sizes[sizes.indexOf(size)] : t.price;
}
function estimate(catalog, serviceId, size, ids) {
  const c = published(catalog);
  const service = c.items.find((t) => t.id === serviceId && t.mode !== "upgrade");
  if (!service || !sizes.includes(size)) throw new Error("Invalid service or size");
  const options = availableUpgrades(c, service);
  const addons = [];
  for (const id2 of ids) {
    const item = options.find((t) => t.id === id2);
    if (!item || addons.some((a) => conflicts(a, item))) throw new Error("Invalid upgrade combination");
    addons.push(item);
  }
  const lines = [service, ...addons];
  const price = lines.some((t) => priceFor(t, size) == null) ? null : lines.reduce((sum, t) => sum + Math.round(priceFor(t, size) * 100), 0) / 100;
  const minutes = lines.some((t) => t.minutes == null) ? null : lines.reduce((sum, t) => sum + t.minutes, 0);
  const bookable = !isInspectionEnquiry(service) && service.mode === "appointment" && price != null && !!minutes && minutes <= 600 && !lines.some((t) => t.days);
  const estimatedMinutes = (item) => item.minutes ?? (item.labour ? Number(item.labour.replace(/\+$/, "").split(/[.–-]/).at(-1)) * 60 : 0);
  const calendarMinutes = lines.reduce((total, item) => total + estimatedMinutes(item), 0);
  const canUseCalendar = !isInspectionEnquiry(service) && estimatedMinutes(service) > 0 && !lines.some((item) => item.days) && fitsBookingDay("08:00", calendarMinutes);
  return { service, addons, price, minutes, bookable, calendarMinutes, canUseCalendar };
}
function bookingEstimate(catalog, serviceId, size, ids) {
  if (size) return estimate(catalog, serviceId, size, ids);
  const estimates = sizes.map((candidate) => estimate(catalog, serviceId, candidate, ids));
  return estimates.reduce(
    (lowest, candidate) => (candidate.price ?? Infinity) < (lowest.price ?? Infinity) ? candidate : lowest
  );
}

// server/testingSchedule.ts
import { zonedTimeToUtc as zonedTimeToUtc2 } from "date-fns-tz";
import { parseISO as parseISO2 } from "date-fns";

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
async function readBookedWindows(db, before) {
  const bookings = [];
  for (let offset = 0; ; offset += 1e3) {
    const { data, error } = await db.from("booking").select("id,preferred_at,status").in("status", ["pending", "confirmed"]).lt("preferred_at", before).order("preferred_at").order("id").range(offset, offset + 999);
    if (error) throw error;
    bookings.push(...data ?? []);
    if ((data?.length ?? 0) < 1e3) break;
  }
  const metadata2 = /* @__PURE__ */ new Map();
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
    for (const row of meta.data ?? []) metadata2.set(row.entity_id, row.payload);
    for (const row of legacy.data ?? []) {
      const key = new Date(row.preferred_at).getTime() + ":" + row.status;
      legacyMinutes.set(key, Math.max(legacyMinutes.get(key) ?? 0, Number(row.total_minutes) || 0));
    }
  }
  return bookings.flatMap((booking) => {
    const start = new Date(booking.preferred_at).getTime();
    const payload = metadata2.get(booking.id);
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

// server/testingPublicBooking.ts
import { z as z2 } from "zod";

// src/lib/bookingContact.ts
var OWNER_EMAIL = "kimonsmirlianos@gmail.com";
var isAdminBookingEmail = (email) => (email ?? "").trim().toLowerCase() === "admin";
var isInternalBookingEmail = (email) => /^admin-booking-[a-z0-9-]+@internal\.invalid$/i.test((email ?? "").trim());
var isBookingEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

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
var publicRequest = z2.object({
  requestId: z2.string().uuid(),
  name: z2.string().trim().min(1).max(200),
  email: z2.string().trim().max(320).refine((v) => isAdminBookingEmail(v) || isBookingEmail(v)),
  phone: z2.string().trim().min(1).max(100),
  vehicle: z2.string().trim().min(1).max(200),
  notes: z2.string().max(5e3).default(""),
  date: z2.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z2.string().regex(/^\d{2}:\d{2}$/),
  serviceId: z2.string().min(1).max(100),
  addonIds: z2.array(z2.string().max(100)).max(30).default([])
});

// server/studioBooking.ts
var catalogKey = "studio-v1";
var metadata = (db) => db.from("testing_workspace_meta");
async function readStudio(db) {
  const { data, error } = await metadata(db).select("payload,updated_at").eq("kind", "catalog").eq("entity_id", catalogKey).single();
  if (error) throw error;
  return { catalog: studioSchema.parse(data.payload), revision: String(data.updated_at) };
}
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
function createQuote(input, selection2) {
  const { requestId, name, email, phone, vehicle, notes, size, serviceId, addonIds } = input;
  return {
    requestId,
    name,
    email,
    phone,
    vehicle,
    notes,
    size,
    serviceId,
    addonIds,
    created: (/* @__PURE__ */ new Date()).toISOString(),
    service: selection2.service.name,
    upgrades: selection2.addons.map((t) => t.name),
    price: selection2.price,
    status: "open"
  };
}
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
async function studioTimes(db, date, minutes, manual = false) {
  const slots = studioWindows(date, minutes, manual);
  if (!slots.length) return [];
  const available = await loadCalendar(db, slots[slots.length - 1].occupiedUntil);
  return slots.filter(available).map(displaySlot);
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

// server/internalBookingEmail.ts
import { randomBytes } from "node:crypto";
function makeInternalBookingEmail() {
  return `admin-booking-${Date.now()}-${randomBytes(6).toString("hex")}@internal.invalid`;
}

// server/testingNotifications.ts
import { Resend } from "resend";
import { formatInTimeZone as formatInTimeZone4, zonedTimeToUtc as zonedTimeToUtc3 } from "date-fns-tz";

// server/bookingEmail.ts
function bookingConfirmationHtml(input) {
  const { name, serviceName, dateStr, timeStr, preferredHuman, estimatedPrice, estimatedDuration, addonsHtml } = input;
  const escapeHtml = (value) => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");
  return `
 <div style="margin:0;padding:0;background:#f6f7fb;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">
    \u0397 \u03BA\u03C1\u03AC\u03C4\u03B7\u03C3\u03B7 \u03C3\u03B1\u03C2 \u03B5\u03C0\u03B9\u03B2\u03B5\u03B2\u03B1\u03B9\u03CE\u03B8\u03B7\u03BA\u03B5 \u2014 Prime Detailing Cholargos
  </div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
    <tr>
      <td align="center" style="padding:28px 16px;">

        <!-- Container -->
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:600px;border-collapse:collapse;">
          <tr>
            <td style="padding:0 0 14px 0;">
              <!-- Top brand row -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
                <tr>
                  <td align="left" style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial; font-size:14px; color:#475569;">
                    <span style="font-weight:700; color:#0f172a;">Prime Detailing</span>
                    <span style="color:#94a3b8;"> \xB7 Cholargos</span>
                  </td>
                  <td align="right" style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial; font-size:12px; color:#94a3b8;">
                    Booking Confirmed \u2705
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Card -->
          <tr>
            <td style="background:#ffffff;border:1px solid #e5e7eb;border-radius:16px;overflow:hidden;box-shadow:0 8px 24px rgba(15,23,42,0.08);">

              <!-- Header -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
                <tr>
                  <td style="padding:22px 22px 14px 22px;background:linear-gradient(135deg,#0ea5e9 0%,#2563eb 60%,#1d4ed8 100%);">
                    <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial; color:#ffffff;">
                      <div style="font-size:18px;font-weight:800;letter-spacing:-0.2px;">
                        \u0397 \u03BA\u03C1\u03AC\u03C4\u03B7\u03C3\u03B7 \u03C3\u03B1\u03C2 \u03B5\u03C0\u03B9\u03B2\u03B5\u03B2\u03B1\u03B9\u03CE\u03B8\u03B7\u03BA\u03B5 \u2705
                      </div>
                      <div style="margin-top:6px;font-size:13px;opacity:0.92;">
                        \u0391\u03BD \u03C7\u03C1\u03B5\u03B9\u03B1\u03C3\u03C4\u03B5\u03AF\u03C4\u03B5 \u03B1\u03BB\u03BB\u03B1\u03B3\u03AE, \u03B1\u03C0\u03B1\u03BD\u03C4\u03AE\u03C3\u03C4\u03B5 \u03C3\u03B5 \u03B1\u03C5\u03C4\u03CC \u03C4\u03BF email \u03AE \u03BA\u03B1\u03BB\u03AD\u03C3\u03C4\u03B5 \u03BC\u03B1\u03C2.
                      </div>
                    </div>
                  </td>
                </tr>
              </table>

              <!-- Body -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
                <tr>
                  <td style="padding:18px 22px 8px 22px;font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial;color:#0f172a;">
                    <div style="font-size:14px;line-height:1.6;">
                      \u0393\u03B5\u03B9\u03B1 \u03C3\u03BF\u03C5 <b>${escapeHtml(name)}</b>,
                      <br />
                      \u03A3\u03B5 \u03C0\u03B5\u03C1\u03B9\u03BC\u03AD\u03BD\u03BF\u03C5\u03BC\u03B5! \u03A0\u03B1\u03C1\u03B1\u03BA\u03AC\u03C4\u03C9 \u03B8\u03B1 \u03B2\u03C1\u03B5\u03B9\u03C2 \u03C4\u03B1 \u03C3\u03C4\u03BF\u03B9\u03C7\u03B5\u03AF\u03B1 \u03C4\u03B7\u03C2 \u03BA\u03C1\u03AC\u03C4\u03B7\u03C3\u03B7\u03C2 \u03C3\u03BF\u03C5.
                    </div>
                  </td>
                </tr>

                <!-- Summary box -->
                <tr>
                  <td style="padding:10px 22px 0 22px;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:#f8fafc;border:1px solid #e5e7eb;border-radius:14px;">
                      <tr>
                        <td style="padding:14px 14px;">
                          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
                            <tr>
                              <td style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial;font-size:12px;color:#64748b;padding-bottom:4px;">
                                \u03A5\u03C0\u03B7\u03C1\u03B5\u03C3\u03AF\u03B1
                              </td>
                            </tr>
                            <tr>
                              <td style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial;font-size:15px;font-weight:800;color:#0f172a;padding-bottom:12px;">
                                ${escapeHtml(serviceName ?? "\u2014")}
                              </td>
                            </tr>

                            <tr>
                              <td>
                                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
                                  <tr>
                                    <td width="50%" style="padding-right:8px;vertical-align:top;">
                                      <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial;font-size:12px;color:#64748b;margin-bottom:4px;">\u03A0\u03CC\u03C4\u03B5</div>
                                      <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial;font-size:14px;font-weight:700;color:#0f172a;">
                                        ${escapeHtml(dateStr ?? preferredHuman ?? "\u2014")}
                                      </div>
                                    </td>
                                    <td width="50%" style="padding-left:8px;vertical-align:top;">
                                      <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial;font-size:12px;color:#64748b;margin-bottom:4px;">\u038F\u03C1\u03B1</div>
                                      <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial;font-size:14px;font-weight:700;color:#0f172a;">
                                        ${escapeHtml(timeStr ?? "\u2014")}
                                      </div>
                                    </td>
                                  </tr>
                                </table>
                              </td>
                            </tr>

                            <tr>
                              <td style="padding-top:12px;">
                                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
                                  <tr>
                                    <td width="50%" style="padding-right:8px;vertical-align:top;">
                                      <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial;font-size:12px;color:#64748b;margin-bottom:4px;">\u0395\u03BA\u03C4\u03B9\u03BC\u03CE\u03BC\u03B5\u03BD\u03BF \u03BA\u03CC\u03C3\u03C4\u03BF\u03C2</div>
                                      <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial;font-size:14px;font-weight:800;color:#0f172a;">
                                        ${escapeHtml(estimatedPrice ?? "\u2014")}
                                      </div>
                                    </td>
                                    <td width="50%" style="padding-left:8px;vertical-align:top;">
                                      <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial;font-size:12px;color:#64748b;margin-bottom:4px;">\u0395\u03BA\u03C4\u03B9\u03BC\u03CE\u03BC\u03B5\u03BD\u03BF\u03C2 \u03C7\u03C1\u03CC\u03BD\u03BF\u03C2 \u03C5\u03C0\u03B7\u03C1\u03B5\u03C3\u03AF\u03B1\u03C2</div>
                                      <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial;font-size:14px;font-weight:800;color:#0f172a;">
                                        ${escapeHtml(estimatedDuration ?? "\u2014")}
                                      </div>
                                    </td>
                                  </tr>
                                </table>
                              </td>
                            </tr>

                            <tr>
                              <td style="padding-top:12px;">
                               
                              </td>
                            </tr>

                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Add-ons (kept) -->
                <tr>
                  <td style="padding:16px 22px 0 22px;">
                    <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial;font-size:13px;font-weight:800;color:#0f172a;margin-bottom:10px;">
                      Add-ons
                    </div>

                    <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial;font-size:13px;color:#0f172a;line-height:1.6;text-align:left;">
                      ${addonsHtml}
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Outer footer spacing -->
          <tr><td style="height:16px;line-height:16px;font-size:1px;">&nbsp;</td></tr>
        </table>

      </td>
    </tr>
  </table>
</div>
      `;
}

// server/testingNotifications.ts
var escape = (v) => String(v ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");
function durationLabel(minutes) {
  const hours = Math.floor(minutes / 60), rest = Math.round(minutes % 60);
  return [hours ? hours + " \u03CE\u03C1\u03B5\u03C2" : "", rest ? rest + " \u03BB\u03B5\u03C0\u03C4\u03AC" : ""].filter(Boolean).join(" ") || "\u2014";
}
async function notifyBooking(input) {
  const { RESEND_API_KEY, RESEND_FROM } = process.env;
  if (!RESEND_API_KEY || !RESEND_FROM) return false;
  const resend = new Resend(RESEND_API_KEY);
  const at = zonedTimeToUtc3(input.date + "T" + input.time + ":00", "Europe/Athens");
  const dateStr = formatInTimeZone4(at, "Europe/Athens", "EEEE, dd/MM/yyyy");
  const timeStr = formatInTimeZone4(at, "Europe/Athens", "HH:mm");
  const preferredHuman = dateStr + " " + timeStr;
  const recipient = isInternalBookingEmail(input.email) ? "" : input.email.trim();
  const addonsHtml = input.addons.length ? "<ul>" + input.addons.map((a) => "<li>" + escape(a) + "</li>").join("") + "</ul>" : "<em>None</em>";
  const summary = `<ul><li><b>Name:</b> ${escape(input.name)}</li><li><b>Email:</b> ${escape(input.email || "\u2014")}</li>
    <li><b>Phone:</b> ${escape(input.phone)}</li><li><b>Date/Time:</b> ${escape(preferredHuman)}</li>
    <li><b>Status:</b> ${input.confirmed ? "confirmed" : "pending"}</li><li><b>Service:</b> ${escape(input.service)}</li>
    <li><b>Vehicle:</b> ${escape(input.vehicle)}</li><li><b>Notes:</b> ${escape(input.notes)}</li><li><b>Booking ID:</b> ${escape(input.id)}</li></ul>
    <h3>Selected Add-ons</h3>${addonsHtml}`;
  const messages = [resend.emails.send({
    from: RESEND_FROM,
    to: OWNER_EMAIL,
    subject: `New Booking: ${input.name} \u2014 ${preferredHuman}`,
    html: "<h2>New Booking</h2>" + summary,
    ...recipient ? { replyTo: recipient } : {}
  })];
  if (recipient && !input.suppressClient && recipient.toLowerCase() !== OWNER_EMAIL.toLowerCase()) {
    const html = input.confirmed ? bookingConfirmationHtml({
      name: input.name,
      serviceName: input.service,
      dateStr,
      timeStr,
      preferredHuman,
      estimatedPrice: input.price === void 0 ? "\u2014" : input.price.toFixed(2) + "\u20AC",
      estimatedDuration: input.durationMinutes ? durationLabel(input.durationMinutes) : "\u2014",
      addonsHtml
    }) : `<p>Thank you, ${escape(input.name)}. Your request is awaiting confirmation.</p>${summary}`;
    messages.push(resend.emails.send({
      from: RESEND_FROM,
      to: recipient,
      subject: input.confirmed ? "Booking Confirmed \u2705 \u2014 Prime Detailing Cholargos" : "Prime Detailing appointment request",
      html,
      replyTo: OWNER_EMAIL
    }));
  }
  const results = await Promise.allSettled(messages);
  return results.every((r) => r.status === "fulfilled" && !r.value.error);
}

// server/entries/testing-booking-legacy.ts
import { z as z4 } from "zod";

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

// server/testingAvailability.ts
import { addDays as addDays2, format as format3, parseISO as parseISO4 } from "date-fns";
import { formatInTimeZone as formatInTimeZone5, zonedTimeToUtc as zonedTimeToUtc4 } from "date-fns-tz";
var zone3 = "Europe/Athens";
function testingWindow(date, time, minutes) {
  const start = zonedTimeToUtc4(date + "T" + time + ":00", zone3);
  if (!Number.isFinite(start.getTime()) || formatInTimeZone5(start, zone3, "yyyy-MM-dd HH:mm") !== date + " " + time)
    throw new Error("Invalid appointment date");
  let remaining = Math.max(0, minutes);
  let day = date, minute = Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  let end = start;
  for (let i = 0; remaining > 0 && i < 400; i++) {
    if (parseISO4(day).getDay() !== 0 && minute < 1200) {
      const used = Math.min(remaining, 1200 - minute);
      remaining -= used;
      const endMinute = minute + used;
      end = zonedTimeToUtc4(day + "T" + String(Math.floor(endMinute / 60)).padStart(2, "0") + ":" + String(endMinute % 60).padStart(2, "0") + ":00", zone3);
    }
    day = format3(addDays2(parseISO4(day), 1), "yyyy-MM-dd");
    minute = 480;
  }
  if (remaining > 0) throw new Error("Invalid duration");
  return {
    preferredAt: start.toISOString(),
    occupiedUntil: end.toISOString(),
    durationMinutes: Math.ceil((end.getTime() - start.getTime()) / 6e4),
    capacity: 1
  };
}
function testingSlots(date, minutes, windows, blocks, now = Date.now()) {
  const step = Math.max(60, Math.ceil(minutes / 60) * 60);
  const slots = [];
  for (let start = 480; start < 1200; start += step) {
    const time = String(Math.floor(start / 60)).padStart(2, "0") + ":00";
    const window = testingWindow(date, time, minutes);
    const from = Date.parse(window.preferredAt), until = Math.max(from + 6e4, Date.parse(window.occupiedUntil));
    const closed = parseISO4(date).getDay() === 0 || from <= now;
    const overlaps = (w) => w.start < until && w.end > from;
    const events = windows.filter(overlaps).flatMap((w) => [
      [Math.max(from, w.start), 1],
      [Math.min(until, w.end), -1]
    ]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    let count = 0, peak = 0;
    for (const [, delta] of events) {
      count += delta;
      peak = Math.max(peak, count);
    }
    const status = closed || minutes <= 720 && start + minutes > 1200 ? "not-enough-time" : peak >= window.capacity ? "booked" : blocks.some(overlaps) ? "not-enough-time" : "available";
    slots.push({ time, status });
  }
  return slots;
}

// server/entries/testing-booking-legacy.ts
import { addDays as addDays3, format as format4, parseISO as parseISO5, endOfMonth as endOfMonth2 } from "date-fns";
import { zonedTimeToUtc as zonedTimeToUtc5 } from "date-fns-tz";
async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!["GET", "POST"].includes(req.method ?? "")) return res.status(405).json({ error: "Method not allowed." });
  try {
    const identity = await workspaceIdentity(req);
    if (!identity) return res.status(401).json({ error: "Please sign in as an admin." });
    if (identity.role !== "admin") return res.status(403).json({ error: "Admin access is required." });
    const db = serverSupabase();
    const catalog = await publicCatalog(db);
    if (req.method === "GET") {
      if (!req.query.date && !req.query.month) return res.status(200).json({ catalog });
      const month = String(req.query.month ?? "");
      const date = String(req.query.date ?? "");
      if (month && !/^\d{4}-\d{2}$/.test(month) || !month && !/^\d{4}-\d{2}-\d{2}$/.test(date))
        return res.status(400).json({ error: "Invalid date." });
      const first = month ? month + "-01" : date;
      const parsed = parseISO5(first);
      if (!Number.isFinite(parsed.getTime()) || format4(parsed, "yyyy-MM-dd") !== first) return res.status(400).json({ error: "Invalid date." });
      const { service: service2, addons: addons2 } = selection(catalog, String(req.query.serviceId ?? ""), String(req.query.addonIds ?? "").split(",").filter(Boolean));
      const minutes2 = Number(service2.duration_min ?? 0) + addons2.reduce((sum, a) => sum + Number(a.duration_min ?? 0), 0);
      const last = month ? endOfMonth2(parsed) : parsed;
      const before = zonedTimeToUtc5(format4(addDays3(last, Math.ceil(minutes2 / 720) * 2 + 2), "yyyy-MM-dd") + "T00:00:00", "Europe/Athens");
      const [windows, blocksResult] = await Promise.all([
        readBookedWindows(db, before.toISOString()),
        db.from("admin_block").select("start_at,minutes").lt("start_at", before.toISOString())
      ]);
      if (blocksResult.error) throw blocksResult.error;
      const blocks = (blocksResult.data ?? []).map((b) => ({ start: Date.parse(b.start_at), end: Date.parse(b.start_at) + Number(b.minutes) * 6e4 }));
      if (month) {
        const days = {};
        for (let d = parsed; d <= last; d = addDays3(d, 1)) {
          const key = format4(d, "yyyy-MM-dd");
          const slots2 = testingSlots(key, minutes2, windows, blocks);
          const available = slots2.filter((s) => s.status === "available").length;
          days[key] = available === 0 ? "full" : available < slots2.length ? "limited" : "open";
        }
        return res.status(200).json({ days });
      }
      const slots = testingSlots(date, minutes2, windows, blocks);
      return res.status(200).json({ slots, times: slots.filter((s) => s.status === "available").map((s) => s.time) });
    }
    if (req.body?.action === "enquire") {
      const input2 = publicRequest.omit({ date: true, time: true }).parse(req.body);
      const { service: service2, addons: addons2 } = selection(catalog, input2.serviceId, input2.addonIds);
      const paint = service2.category ? service2.category === "paint" : bookingServiceCategory(service2.name) === 1;
      if (!paint) throw new Error("Invalid enquiry service");
      const payload = {
        ...input2,
        created: (/* @__PURE__ */ new Date()).toISOString(),
        source: "legacy",
        service: service2.name,
        upgrades: addons2.map((a) => a.name),
        price: null,
        status: "open"
      };
      const { error: error2 } = await metadata(db).upsert(
        { kind: "booking", entity_id: "quote:" + input2.requestId, payload },
        { onConflict: "kind,entity_id", ignoreDuplicates: true }
      );
      if (error2) throw error2;
      return res.status(201).json({ id: input2.requestId });
    }
    const input = publicRequest.parse(req.body);
    const { service, addons } = selection(catalog, input.serviceId, input.addonIds);
    const minutes = Number(service.duration_min ?? 0) + addons.reduce((sum, a) => sum + Number(a.duration_min ?? 0), 0);
    if (!testingSlots(input.date, minutes, [], []).some((s) => s.time === input.time && s.status === "available"))
      return res.status(400).json({ error: "Choose a valid future appointment time." });
    if (service.category ? service.category === "paint" : bookingServiceCategory(service.name) === 1)
      return res.status(400).json({ error: "Send an enquiry to arrange a vehicle inspection." });
    const window = testingWindow(input.date, input.time, minutes);
    const details = addons.map((a) => ({ id: a.id, name: a.name, price: a.quote ? 0 : Number(a.base_price ?? 0) }));
    const servicePrice = service.quote ? 0 : Number(service.base_price ?? 0);
    const price = servicePrice + details.reduce((sum, a) => sum + a.price, 0);
    const internal = isAdminBookingEmail(input.email);
    const customer = {
      name: input.name,
      email: internal ? makeInternalBookingEmail() : input.email.toLowerCase(),
      phone: input.phone,
      vehicle: input.vehicle,
      vehicles: [{ id: crypto.randomUUID(), name: input.vehicle, color: "", plate: "", notes: "" }]
    };
    const booking = {
      requestId: input.requestId,
      ...window,
      durationMinutes: Math.max(1, window.durationMinutes),
      serviceId: service.id,
      service: service.name,
      addons: details.map((a) => a.id),
      addonDetails: details,
      linkedAddonDetails: details,
      servicePrice,
      price,
      duration: String(service.duration_min ?? 0) + " minutes",
      status: "Pending",
      vehicleName: input.vehicle,
      notes: input.notes,
      receipt: false
    };
    const { data: result, error } = await db.rpc("testing_workspace_public_book", { p_customer: customer, p_booking: booking });
    if (error) throw error;
    let emailSent = false;
    try {
      if (result.created) emailSent = await notifyBooking({
        name: input.name,
        email: internal ? "" : input.email,
        phone: input.phone,
        vehicle: input.vehicle,
        notes: input.notes ?? "",
        date: input.date,
        time: input.time,
        service: service.name,
        addons: details.map((a) => a.name)
      });
    } catch {
    }
    return res.status(result.created ? 201 : 200).json({ id: result.id, emailSent });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error?.message ?? "");
    if (/no longer available|studio block/.test(message)) return res.status(409).json({ error: "That time is no longer available. Please choose another." });
    if (error instanceof z4.ZodError || message.startsWith("Invalid")) return res.status(400).json({ error: "Check the appointment details." });
    console.error("Testing booking request failed", message);
    return res.status(500).json({ error: "Could not complete the booking request." });
  }
}

// server/entries/testing-booking.ts
import { z as z5 } from "zod";
async function handler2(req, res) {
  if (req.query.legacy === "1") return handler(req, res);
  res.setHeader("Cache-Control", "no-store");
  if (!["GET", "POST"].includes(req.method ?? "")) return res.status(405).json({ error: "Method not allowed." });
  try {
    const identity = await workspaceIdentity(req);
    if (!identity) return res.status(401).json({ error: "Please sign in as an admin." });
    if (identity.role !== "admin") return res.status(403).json({ error: "Admin access is required." });
    const db = serverSupabase();
    const { catalog, revision } = await readStudio(db);
    const stale = () => res.status(409).json({ error: "The catalogue changed. Reload to review the latest prices." });
    if (req.method === "GET") {
      if (req.query.manage === "1") {
        const { data, error: error2 } = await metadata(db).select("payload").eq("kind", "booking").like("entity_id", "quote:%").eq("payload->>status", "open").order("updated_at", { ascending: true });
        if (error2) throw error2;
        return res.status(200).json({ catalog, revision, quotes: data.map((q) => q.payload) });
      }
      if (!req.query.date && !req.query.month) return res.status(200).json({ catalog: published(catalog), revision });
      const selection3 = bookingEstimate(
        catalog,
        String(req.query.serviceId),
        z5.enum(sizes).optional().parse(req.query.size),
        String(req.query.addonIds ?? "").split(",").filter(Boolean)
      );
      if (req.query.month) {
        if (!selection3.canUseCalendar) throw new Error("Invalid appointment");
        const days = await studioMonth(db, String(req.query.month), selection3.calendarMinutes);
        return res.status(200).json({ days });
      }
      if (!selection3.bookable) throw new Error("Invalid appointment");
      const slots = await studioTimes(db, String(req.query.date), selection3.minutes);
      return res.status(200).json({ slots: slots.map(({ time, until }) => ({ time, until })) });
    }
    const body = req.body;
    if (body?.action === "save") {
      if (body.revision !== revision) return stale();
      const next = studioSchema.parse(body.catalog);
      const { data, error: error2 } = await metadata(db).update({ payload: next, updated_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("kind", "catalog").eq("entity_id", catalogKey).eq("updated_at", revision).select("updated_at").maybeSingle();
      if (error2) throw error2;
      return data ? res.status(200).json({ revision: data.updated_at }) : stale();
    }
    const manual = body?.action === "schedule" || body?.action === "close";
    const decision = manual ? decisionSchema.parse(body) : void 0;
    const updateStatus = async (quote2, status) => {
      const { error: error2 } = await metadata(db).update({ payload: { ...quote2, status }, updated_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("kind", "booking").eq("entity_id", "quote:" + quote2.requestId).eq("payload->>status", "open");
      if (error2) throw error2;
    };
    let input;
    let quote;
    if (decision) {
      const { data, error: error2 } = await metadata(db).select("payload").eq("kind", "booking").eq("entity_id", "quote:" + decision.requestId).maybeSingle();
      if (error2) throw error2;
      if (data?.payload.status !== "open") return res.status(409).json({ error: "This enquiry is no longer open." });
      quote = data.payload;
      if (decision.action === "close") {
        await updateStatus(quote, "closed");
        return res.status(200).json({ id: quote.requestId });
      }
      input = requestSchema.parse({ ...quote, action: "book", revision, date: decision.date, time: decision.time });
    } else {
      input = requestSchema.parse(body);
      if (input.revision !== revision) return stale();
    }
    const archivedSelection = quote && catalog.items.some((item) => item.archived && (item.id === quote.serviceId || quote.addonIds.includes(item.id)));
    const savedSelection = quote?.source === "legacy" || archivedSelection ? quote : void 0;
    const selection2 = savedSelection ? void 0 : bookingEstimate(catalog, input.serviceId, input.size, input.addonIds);
    const serviceName = savedSelection?.service ?? selection2.service.name;
    if (input.action === "quote") {
      if (input.date || input.time) {
        if (!selection2?.canUseCalendar || !input.date || !input.time) throw new Error("Invalid appointment");
        const slots = await studioTimes(db, input.date, selection2.calendarMinutes);
        if (!slots.some((slot2) => slot2.time === input.time))
          return res.status(409).json({ error: "That time is no longer available. Please choose another." });
      }
      const payload = createQuote(input, selection2);
      const { error: error2 } = await metadata(db).upsert(
        { kind: "booking", entity_id: "quote:" + input.requestId, payload },
        { onConflict: "kind,entity_id", ignoreDuplicates: true }
      );
      if (error2) throw error2;
      return res.status(201).json({ id: input.requestId });
    }
    const minutes = decision ? decision.minutes : selection2?.minutes;
    const price = decision ? decision.price : selection2?.price;
    if (!manual && !selection2?.bookable || !minutes || price == null || !input.date || !input.time)
      throw new Error("Invalid appointment");
    const slot = (await studioTimes(db, input.date, minutes, manual)).find((s) => s.time === input.time);
    if (!slot) return res.status(409).json({ error: "That time is no longer available. Please choose another." });
    const details = savedSelection ? input.addonIds.map((id2, i) => ({ id: id2, name: savedSelection.upgrades[i], price: 0 })) : selection2.addons.map((a) => ({
      id: a.id,
      name: a.name,
      price: (input.size ? priceFor(a, input.size) : a.sizes ? Math.min(...a.sizes) : a.price) ?? 0
    }));
    const internal = isAdminBookingEmail(input.email);
    const customer = {
      name: input.name,
      email: internal ? makeInternalBookingEmail() : input.email.toLowerCase(),
      phone: input.phone,
      vehicle: input.vehicle,
      vehicles: [{ id: crypto.randomUUID(), name: input.vehicle, color: "", plate: "", notes: "" }]
    };
    const booking = {
      requestId: input.requestId,
      ...slot,
      estimatedMinutes: minutes,
      service: serviceName,
      ...quote?.source !== "legacy" && { studioServiceId: input.serviceId },
      vehicleSize: input.size,
      addons: input.addonIds,
      addonDetails: details,
      linkedAddonDetails: [],
      price,
      duration: minutes + " minutes",
      status: "Pending",
      vehicleName: input.vehicle,
      notes: [input.size && "Vehicle size " + input.size, input.notes].filter(Boolean).join("\n"),
      receipt: false
    };
    const { data: result, error } = await db.rpc("testing_workspace_public_book", {
      p_customer: customer,
      p_booking: booking
    });
    if (error) throw error;
    if (quote) await updateStatus(quote, "scheduled");
    let emailSent = false;
    try {
      if (result.created)
        emailSent = await notifyBooking({
          name: input.name,
          email: internal ? "" : input.email,
          phone: input.phone,
          vehicle: input.vehicle,
          notes: input.notes,
          date: input.date,
          time: input.time,
          service: serviceName,
          addons: details.map((a) => a.name)
        });
    } catch {
    }
    return res.status(result.created ? 201 : 200).json({ id: result.id, emailSent });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error?.message ?? "");
    if (/no longer available|studio block/.test(message))
      return res.status(409).json({ error: "That time is no longer available. Please choose another." });
    if (error instanceof z5.ZodError || message.startsWith("Invalid"))
      return res.status(400).json({ error: "Check the submitted details." });
    console.error("Testing booking request failed", message);
    return res.status(500).json({ error: "Could not complete the request." });
  }
}
export {
  handler2 as default
};
