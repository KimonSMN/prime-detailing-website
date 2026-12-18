// ../../../tmp/prime-contact-deploy/server/testingWorkspaceAuth.ts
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

// ../../../tmp/prime-contact-deploy/server/testingPublicBooking.ts
import { z } from "zod";

// ../../../tmp/prime-contact-deploy/server/testingSchedule.ts
import { zonedTimeToUtc as zonedTimeToUtc2 } from "date-fns-tz";
import { parseISO as parseISO2 } from "date-fns";

// ../../../tmp/prime-contact-deploy/src/lib/bookingDuration.ts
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
function getBookingStartTimes(date, maintenance = false) {
  if (isExtraStaffPeriod(date)) return extraStaffBookingTimes;
  return maintenance ? maintenanceBookingTimes : morningBookingTimes;
}

// ../../../tmp/prime-contact-deploy/src/lib/bookingSchedule.ts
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

// ../../../tmp/prime-contact-deploy/server/testingSchedule.ts
var zone2 = "Europe/Athens";
function validStart(date, time, maintenance) {
  const day = parseISO2(date);
  if (!Number.isFinite(day.getTime()) || day.getDay() === 0 || !getBookingStartTimes(date, maintenance).includes(time)) return false;
  const start = zonedTimeToUtc2(date + "T" + time + ":00", zone2);
  return Number.isFinite(start.getTime()) && start.getTime() > Date.now();
}

// ../../../tmp/prime-contact-deploy/src/lib/testingBookingAddons.ts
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

// ../../../tmp/prime-contact-deploy/server/testingPublicBooking.ts
async function publicCatalog(db) {
  const [services, addons, meta] = await Promise.all([
    db.from("service").select("id,name,base_price,duration_min,active"),
    db.from("addon").select("id,slug,name,base_price,duration_min,active"),
    db.from("testing_workspace_meta").select("entity_id,payload").eq("kind", "catalog")
  ]);
  if (services.error) throw services.error;
  if (addons.error) throw addons.error;
  if (meta.error) throw meta.error;
  const managed = (meta.data ?? []).filter((m) => m.payload?.testingManaged && m.payload?.enabled);
  const extra = new Map(managed.map((m) => [m.entity_id, m.payload]));
  return {
    services: (services.data ?? []).filter((s) => extra.get(s.id)?.type === "service").sort((a, b) => (extra.get(a.id)?.sortOrder ?? 9999) - (extra.get(b.id)?.sortOrder ?? 9999)).map((s) => ({
      ...s,
      name: String(extra.get(s.id).name),
      base_price: Number(extra.get(s.id).price),
      description: String(extra.get(s.id).description ?? ""),
      quote: !!extra.get(s.id).quote,
      active: true
    })),
    addons: (addons.data ?? []).filter((a) => extra.get(a.id)?.type === "addon").sort((a, b) => (extra.get(a.id)?.sortOrder ?? 9999) - (extra.get(b.id)?.sortOrder ?? 9999)).map((a) => ({
      ...a,
      name: String(extra.get(a.id).name),
      slug: a.slug?.replace(/^testing_/, ""),
      base_price: Number(extra.get(a.id).price),
      description: String(extra.get(a.id).description ?? ""),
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
  const addons = [...new Set(addonIds)].map((id) => allowed.find((a) => a.id === id));
  if (addons.some((a) => !a)) throw new Error("Invalid add-on");
  return { service, addons: addons.filter((a) => !!a) };
}
var publicRequest = z.object({
  requestId: z.string().uuid(),
  name: z.string().trim().min(1).max(200),
  email: z.string().trim().email().max(320),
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

// ../../../tmp/prime-contact-deploy/api/testing-admin-availability.ts
import { zonedTimeToUtc as zonedTimeToUtc3 } from "date-fns-tz";
async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed." });
  try {
    const identity = await workspaceIdentity(req);
    if (identity?.role !== "admin") return res.status(403).json({ error: "Admin access required." });
    const date = String(req.query.date ?? "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ error: "Invalid date." });
    const db = serverSupabase();
    const catalog = await publicCatalog(db);
    const { service, addons } = selection(catalog, String(req.query.serviceId ?? ""), String(req.query.addonIds ?? "").split(",").filter(Boolean));
    const maintenance = ["Exterior Maintenance Wash", "Complete Maintenance Detail"].includes(service.name);
    const times = getBookingStartTimes(date, maintenance);
    const start = zonedTimeToUtc3(date + "T00:00:00", "Europe/Athens");
    const end = new Date(start.getTime() + 26 * 60 * 60 * 1e3);
    const { data: bookings, error: bookingError } = await db.from("booking").select("preferred_at").in("status", ["pending", "confirmed"]).gte("preferred_at", start.toISOString()).lt("preferred_at", end.toISOString());
    if (bookingError) throw bookingError;
    const bookedStarts = new Set((bookings ?? []).map((b) => new Date(b.preferred_at).getTime()));
    const slots = await Promise.all(times.map(async (time) => {
      if (!checkStart(date, time, service)) return { time, status: "unavailable", booked: false };
      const window = bookingWindow(date, time, service, addons);
      const booked = bookedStarts.has(new Date(window.preferredAt).getTime());
      const { error } = await db.rpc("testing_workspace_assert_slot", { p_at: window.preferredAt, p_minutes: window.durationMinutes, p_capacity: window.capacity });
      if (error && !/no longer available|studio block/.test(error.message)) throw error;
      return { time, status: error ? booked ? "booked" : "unavailable" : "available", booked };
    }));
    return res.status(200).json({ slots, times: slots.filter((s) => s.status === "available").map((s) => s.time) });
  } catch {
    return res.status(400).json({ error: "Could not check availability." });
  }
}
export {
  handler as default
};
