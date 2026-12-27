// server/entries/testing-workspace.ts
import { z as z3 } from "zod";

// server/testingDayBlocks.ts
import { addDays as addDays2, format as format2, parseISO as parseISO3 } from "date-fns";
import { formatInTimeZone as formatInTimeZone3, zonedTimeToUtc as zonedTimeToUtc4 } from "date-fns-tz";

// server/testingWorkspace.ts
import { formatInTimeZone as formatInTimeZone2, zonedTimeToUtc as zonedTimeToUtc3 } from "date-fns-tz";
import { z } from "zod";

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

// src/lib/bookingSchedule.ts
import { formatInTimeZone, zonedTimeToUtc } from "date-fns-tz";
import { addDays, format, parseISO } from "date-fns";
var zone = "Europe/Athens";
function bookingWorkMinutes(date, serviceMinutes, addons) {
  const extra = isExtraStaffPeriod(date);
  return scheduledServiceMinutes(serviceMinutes, extra) + addons.reduce((sum, a) => sum + scheduledAddonMinutes(a.duration_min, extra, a.slug), 0);
}
function appointmentWindow(date, time2, serviceMinutes, addons, overrideMinutes) {
  const start = zonedTimeToUtc(date + "T" + time2 + ":00", zone);
  if (!Number.isFinite(start.getTime()) || formatInTimeZone(start, zone, "yyyy-MM-dd HH:mm") !== date + " " + time2) throw new Error("Invalid appointment date");
  const extra = isExtraStaffPeriod(date);
  let remaining = overrideMinutes ?? bookingWorkMinutes(date, serviceMinutes, addons);
  if (!Number.isInteger(remaining) || remaining < 0) throw new Error("Invalid appointment duration");
  if (remaining === 0) {
    return { preferredAt: start.toISOString(), occupiedUntil: start.toISOString(), durationMinutes: 0, capacity: extra ? 2 : 1 };
  }
  let day = date;
  let minute = Number(time2.slice(0, 2)) * 60 + Number(time2.slice(3));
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

// src/lib/vehicleNames.ts
var brands = /* @__PURE__ */ new Set([
  "alfa",
  "alfa-romeo",
  "audi",
  "aston",
  "bentley",
  "bmw",
  "bugatti",
  "cadillac",
  "chevrolet",
  "citroen",
  "citro\xEBn",
  "cupra",
  "dacia",
  "dodge",
  "ds",
  "ferrari",
  "fiat",
  "ford",
  "honda",
  "hyundai",
  "infiniti",
  "jaguar",
  "jeep",
  "kia",
  "lamborghini",
  "land",
  "lexus",
  "lotus",
  "maserati",
  "mazda",
  "mclaren",
  "mercedes",
  "mercedes-benz",
  "mini",
  "mitsubishi",
  "nissan",
  "opel",
  "peugeot",
  "porsche",
  "range",
  "renault",
  "rolls",
  "seat",
  "skoda",
  "\u0161koda",
  "smart",
  "subaru",
  "suzuki",
  "tesla",
  "toyota",
  "volkswagen",
  "vw",
  "volvo",
  "mg",
  "byd",
  "\u03B2\u03CC\u03BB\u03B2\u03BF",
  "\u03B2\u03BF\u03BB\u03B2\u03BF",
  "\u03B1\u03BF\u03C5\u03BD\u03C4\u03B9",
  "\u03BC\u03C0\u03B5\u03BC\u03B2\u03B5",
  "\u03C4\u03BF\u03B3\u03B9\u03CC\u03C4\u03B1",
  "\u03C4\u03BF\u03B3\u03B9\u03BF\u03C4\u03B1",
  "\u03BC\u03B5\u03C1\u03BA\u03B5\u03BD\u03C4\u03B5\u03C2",
  "\u03BC\u03B5\u03C1\u03C3\u03B5\u03BD\u03C4\u03B5\u03C2"
]);
var key = (s) => s.normalize("NFKD").replace(new RegExp("\\p{M}", "gu"), "").toLowerCase().trim().replace(/\s+/g, " ");
var startsWithBrand = (s) => brands.has(key(s).split(/[\s-]/)[0] ?? "");
var descriptor = /^(?:plug[ -]?in|hybrid|electric|diesel|petrol|gasoline|automatic|manual|turbo|awd|4wd|2wd|phev|ev)\b/i;
function splitVehicleName(name) {
  const explicit = name.split(/\s+(?:and|και|κι)\s+|\s*[&+]\s*|[;\n]+|\s+\/\s+/iu);
  const parts = [];
  for (const piece of explicit) {
    const commaParts = piece.split(",");
    for (const raw of commaParts) {
      const part = raw.trim();
      if (!part) continue;
      if (parts.length && (descriptor.test(part) || commaParts.length > 1 && !startsWithBrand(part) && raw !== commaParts[0])) {
        parts[parts.length - 1] += ", " + part;
      } else parts.push(part);
    }
  }
  return parts.length ? parts : [name.trim()].filter(Boolean);
}
function normalizeVehicles(vehicles, makeId2) {
  const result = [];
  const idMap = {};
  for (const vehicle of vehicles) {
    const names = splitVehicleName(vehicle.name);
    if (!names.length) continue;
    names.forEach((name, i) => {
      const item = i === 0 ? { ...vehicle, name } : { id: makeId2(), name, color: "", plate: "", notes: "" };
      const same = result.find((v) => key(v.name) === key(name) && ["color", "plate", "notes"].every((field) => {
        const a = v[field], b = item[field];
        return !a || !b || key(a) === key(b);
      }));
      if (same) {
        same.color ||= item.color;
        same.plate ||= item.plate;
        same.notes ||= item.notes;
        if (i === 0) idMap[vehicle.id] = same.id;
      } else {
        result.push(item);
        if (i === 0) idMap[vehicle.id] = item.id;
      }
    });
  }
  for (const item of [...result]) {
    const name = key(item.name);
    if (name.includes(" ") || item.color || item.plate || item.notes || !startsWithBrand(name)) continue;
    const specific = result.filter((v) => key(v.name).startsWith(name + " ") || name === "ds" && /^citroen ds \d/.test(key(v.name)));
    if (specific.length !== 1) continue;
    const replacement = specific[0].id;
    for (const id of Object.keys(idMap)) if (idMap[id] === item.id) idMap[id] = replacement;
    result.splice(result.indexOf(item), 1);
  }
  return { vehicles: result, idMap };
}

// server/testingWorkspace.ts
import { randomUUID } from "node:crypto";

// src/lib/clientContact.ts
function phoneKey(value) {
  let digits = (value ?? "").replace(/\D/g, "");
  if (/^\s*(\+|00)/.test(value ?? "") && digits.length >= 11 && digits.length <= 15) digits = digits.slice(-10);
  else if (digits.length === 12 && digits.startsWith("30")) digits = digits.slice(2);
  return digits;
}

// src/lib/bookingContact.ts
var OWNER_EMAIL = "kimonsmirlianos@gmail.com";
var isOwnerEmail = (email) => (email ?? "").trim().toLowerCase() === OWNER_EMAIL;
var isInternalBookingEmail = (email) => /^admin-booking-[a-z0-9-]+@internal\.invalid$/i.test((email ?? "").trim());
var isBookingEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
var isClientContactEmail = (email) => isBookingEmail(email) && !isOwnerEmail(email) && !isInternalBookingEmail(email);
var hasClientBookingContact = (email, phone) => isClientContactEmail(email ?? "") || !!phoneKey(phone);

// src/lib/technicianNotes.ts
function cleanImportedTechnicianNotes(notes) {
  const lines = notes.replace(/\r\n?/g, "\n").split("\n");
  if (!lines.some((line) => /^Source: Detailing Clients, row \d+$/i.test(line.trim()))) return notes;
  return lines.filter((line) => !/^(?:Source: Detailing Clients, row \d+|Source hm:.*|Source time taken:.*|Review:.*)$/i.test(line.trim())).join("\n").replace(/^\n+|\n+$/g, "");
}

// server/testingWorkspace.ts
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
async function readLegacyBookings(db) {
  const [bookings, customers, services, addons, serviceLinks, addonLinks, metadata] = await Promise.all([
    allRows(db, "booking", "id,created_at,preferred_at,status,vehicle_info,notes,customer_id"),
    allRows(db, "customer", "id,full_name,email,phone"),
    allRows(db, "service", "id,name,base_price,duration_min,min_minutes"),
    allRows(db, "addon", "id,slug,name,base_price,duration_min"),
    allRows(db, "booking_service", "booking_id,quantity,price_at_booking,service_id"),
    allRows(db, "booking_addon", "booking_id,quantity,price_at_booking,addon_id"),
    allRows(db, "testing_workspace_meta", "kind,entity_id,payload")
  ]);
  const meta = new Map(metadata.map((row) => [row.kind + ":" + row.entity_id, row.payload]));
  const byId = (rows) => new Map(rows.map((row) => [row.id, row]));
  const group = (rows) => {
    const result = /* @__PURE__ */ new Map();
    for (const row of rows) result.set(row.booking_id, [...result.get(row.booking_id) ?? [], row]);
    return result;
  };
  const customerMap = byId(customers), serviceMap = byId(services), addonMap = byId(addons);
  const serviceGroups = group(serviceLinks), addonGroups = group(addonLinks);
  return bookings.sort((a, b) => a.preferred_at.localeCompare(b.preferred_at)).map((booking) => {
    const customer = customerMap.get(booking.customer_id);
    const saved = meta.get("booking:" + booking.id);
    const servicesForBooking = serviceGroups.get(booking.id) ?? [];
    const addonsForBooking = addonGroups.get(booking.id) ?? [];
    const linkedTotal = servicesForBooking.reduce((sum, link) => sum + Number(link.price_at_booking ?? serviceMap.get(link.service_id)?.base_price ?? 0) * Number(link.quantity ?? 1), 0) + addonsForBooking.reduce((sum, link) => sum + Number(link.price_at_booking ?? addonMap.get(link.addon_id)?.base_price ?? 0) * Number(link.quantity ?? 1), 0);
    const estimate = saved?.price != null && Number.isFinite(Number(saved.price)) ? Number(saved.price) : servicesForBooking.length || addonsForBooking.length ? linkedTotal : null;
    const displayServices = servicesForBooking.map((link) => meta.get("catalog:" + link.service_id)?.name ?? serviceMap.get(link.service_id)?.name).filter(Boolean);
    if (!displayServices.length && saved?.service) displayServices.push(saved.service);
    const displayAddons = addonsForBooking.map((link) => meta.get("catalog:" + link.addon_id)?.name ?? addonMap.get(link.addon_id)?.name).filter(Boolean);
    if (!displayAddons.length) displayAddons.push(...(saved?.addonDetails ?? []).map((a) => a.name));
    return {
      ...booking,
      customer: customer ?? { full_name: "Unknown", email: null, phone: null },
      estimate,
      displayServices,
      displayAddons,
      booking_service: (serviceGroups.get(booking.id) ?? []).map((link) => ({
        quantity: link.quantity,
        price_at_booking: link.price_at_booking,
        service: serviceMap.get(link.service_id) ?? null
      })),
      booking_addon: (addonGroups.get(booking.id) ?? []).map((link) => ({
        quantity: link.quantity,
        price_at_booking: link.price_at_booking,
        addon: addonMap.get(link.addon_id) ?? null
      }))
    };
  });
}
async function readWorkspace(db) {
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
    allRows(db, "testing_coating_maintenance_skips", "coating_id,base_due,due_on")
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
    durationMinutes: m.payload.durationMinutes,
    bookingDescription: m.payload.bookingDescription,
    detailDescription: m.payload.detailDescription,
    included: m.payload.included,
    category: m.payload.category,
    enabled: !!m.payload.enabled,
    compatible: m.payload.compatible ?? [],
    quote: !!m.payload.quote,
    sortOrder: m.payload.sortOrder,
    adminOnly: !!m.payload.adminOnly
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
      fallbackEmail: extra?.fallbackEmail ?? "",
      fallbackPhone: extra?.fallbackPhone ?? "",
      nameAliases: extra?.nameAliases ?? [],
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
    ) : customBookingMinutes(extra.duration ?? "") ?? 120;
    return {
      id: b.id,
      clientId: b.customer_id ?? "",
      clientName: extra.clientName ?? void 0,
      studioServiceId: extra.studioServiceId,
      adminCustomTime: extra.adminCustomTime,
      vehicleSize: extra.vehicleSize,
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
      notes: cleanImportedTechnicianNotes(b.notes ?? ""),
      assignedTo: extra.assignedTo,
      workStatus: extra.workStatus,
      estimatedMinutes: extra.estimatedMinutes ?? workMinutes,
      tip: extra.tip ?? 0,
      vehicleId: extra.vehicleId ?? void 0,
      vehicleName: b.vehicle_info ?? extra.vehicleName ?? void 0,
      hidden: status === "completed" && hiddenIds.has(b.id),
      dateOnly: !!extra.dateOnly,
      maintenanceCoatingIds: extra.maintenanceCoatingIds
    };
  });
  for (const row of unlinked) {
    result.push({ ...row.payload, notes: cleanImportedTechnicianNotes(row.payload?.notes ?? ""), id: row.id, clientId: "" });
  }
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
  const coatings = coatingRows.map((c) => ({
    id: c.id,
    clientId: c.client_id,
    vehicleId: c.vehicle_id,
    coatingType: c.coating_type,
    appliedOn: c.applied_on,
    lastMaintainedOn: c.last_maintained_on,
    annualMaintainedOn: c.annual_maintained_on,
    lastContactedOn: c.last_contacted_on,
    nextDue: c.suggested_maintenance_on ?? c.next_due,
    notes: c.notes,
    events: [...c.events ?? [], ...annualVisits.filter((v) => v.coating_id === c.id).map((v) => ({ type: "maintained", date: v.maintained_on, bookingId: v.booking_id }))].sort((a, b) => a.date.localeCompare(b.date)),
    sourceBookingId: c.source_booking_id,
    longevityMinMonths: c.longevity_min_months,
    longevityMaxMonths: c.longevity_max_months,
    productName: c.product_name,
    skippedMaintenanceDates: coatingSkips.filter((s) => s.coating_id === c.id && s.base_due === (c.suggested_maintenance_on ?? c.next_due)).map((s) => s.due_on).sort()
  }));
  const coatingPresets = presets.map((p) => ({ id: p.id, name: p.name, longevityMonths: p.longevity_months })).sort((a, b) => a.name.localeCompare(b.name));
  return { data: { clients, bookings: result, catalog, coatings, coatingPresets, clientImportReviews, dismissedClientMatches }, employee };
}
function employeeProjection(data, employeeName, today = formatInTimeZone2(/* @__PURE__ */ new Date(), studioZone, "yyyy-MM-dd")) {
  const bookings = data.bookings.filter((b) => !b.hidden && (b.status === "Pending" || b.status === "Confirmed" || b.status === "Completed" && (b.date === today || !!employeeName && b.assignedTo === employeeName)));
  const clients = bookings.map((b) => {
    const client = data.clients.find((c) => c.id === b.clientId);
    const showName = b.date === today || b.status === "Pending" || b.status === "Confirmed";
    return {
      id: "vehicle-" + b.id,
      name: showName ? client?.name || b.clientName || "Client" : "",
      email: "",
      phone: "",
      vehicle: b.vehicleName ?? client?.vehicle ?? "Vehicle not set"
    };
  });
  return { catalog: [], clients, bookings: bookings.map((b) => ({
    id: b.id,
    clientId: "vehicle-" + b.id,
    service: b.service,
    addons: [],
    addonNames: b.addonDetails?.map((a) => a.name) ?? b.addons.map((id) => data.catalog.find((a) => a.id === id)?.name).filter((name) => !!name),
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
  const ignored = list.some((c) => c.kind === "client" && c.op !== "delete") ? await allRows(db, "testing_ignored_contacts", "kind,value") : [];
  const existingNames = list.some((c) => c.kind === "client" && c.op === "update") ? await allRows(db, "customer", "id,full_name") : [];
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
      const oldName = existingNames.find((c) => c.id === change.id)?.full_name;
      if (oldName && oldName !== client.name) client.nameAliases = [.../* @__PURE__ */ new Set([...client.nameAliases ?? [], oldName])].slice(0, 100);
      const email = client.email?.toLowerCase() ?? "";
      const phone = client.phone.replace(/\D/g, "").replace(/^30(?=\d{10}$)/, "");
      const ignoredEmail = (v2) => ignored.some((r) => r.kind === "email" && r.value === v2.toLowerCase().trim());
      const ignoredPhone = (v2) => ignored.some((r) => r.kind === "phone" && r.value === v2.replace(/\D/g, "").replace(/^30(?=\d{10}$)/, ""));
      const explicitEdit = change.op === "update" && client.contactEdited === true;
      const usableEmail = !isOwnerEmail(email) && (explicitEdit || !ignoredEmail(email)) ? client.email : null;
      const usablePhone = !explicitEdit && ignoredPhone(phone) ? "" : client.phone;
      if (change.op === "create" && !usableEmail && !/\d/.test(usablePhone))
        throw new Error("Invalid client: a client email or phone is required. The owner email is for notifications only.");
      return { ...change, value: {
        ...client,
        reentry: false,
        email: usableEmail,
        phone: usablePhone,
        fallbackEmail: explicitEdit ? "" : ignoredEmail(email) ? email : client.fallbackEmail,
        fallbackPhone: explicitEdit ? "" : ignoredPhone(phone) ? client.phone : client.fallbackPhone,
        emails: client.emails?.filter((v2) => !isOwnerEmail(v2) && !ignoredEmail(v2)),
        phones: client.phones?.filter((v2) => !ignoredPhone(v2))
      } };
    }
    if (change.kind === "catalog") {
      const v2 = catalogSchema.parse(change.value);
      return { ...change, value: { ...v2, durationMinutes: v2.durationMinutes ?? durationFromLabel(v2.duration) } };
    }
    const v = bookingSchema.parse(change.value);
    v.notes = cleanImportedTechnicianNotes(v.notes);
    const preferredAt = zonedTimeToUtc3(v.date + "T" + v.time + ":00", studioZone);
    if (Number.isNaN(preferredAt.getTime()) || formatInTimeZone2(preferredAt, studioZone, "yyyy-MM-dd HH:mm") !== v.date + " " + v.time) throw new Error("Invalid appointment date");
    if (v.studioServiceId && v.status !== "Completed" && (formatInTimeZone2(preferredAt, studioZone, "i") === "7" || !v.adminCustomTime && !getBookingStartTimes(v.date).includes(v.time))) {
      throw new Error("Invalid studio appointment time");
    }
    const service = v.studioServiceId ? void 0 : serviceRows.find((s) => s.id === v.serviceId) ?? serviceRows.find((s) => s.name === v.service);
    const details = v.addonDetails ?? v.addons.map((id) => {
      const a = addonRows.find((row) => row.id === id);
      return a ? { id, name: a.name, price: Number(a.base_price ?? 0) } : null;
    }).filter(Boolean);
    const linked = details.filter((a) => addonRows.some((row) => row.id === a.id));
    const window = appointmentWindow(
      v.date,
      v.time,
      Number(service?.duration_min ?? customBookingMinutes(v.duration) ?? durationFromLabel(v.duration)),
      linked.map((a) => {
        const row = addonRows.find((r) => r.id === a.id);
        return { duration_min: Number(row.duration_min ?? 0), slug: row.slug?.replace(/^testing_/, "") };
      }),
      v.estimatedMinutes
    );
    return { ...change, value: {
      ...v,
      clientId: v.clientId || null,
      serviceId: service?.id,
      ...window,
      capacity: v.studioServiceId ? 1 : window.capacity,
      durationMinutes: Math.max(1, window.durationMinutes),
      allowOverlap: !v.studioServiceId || !!v.adminCustomTime,
      addonDetails: details,
      linkedAddonDetails: linked,
      servicePrice: Math.max(0, v.price - details.reduce((sum, a) => sum + a.price, 0))
    } };
  });
}
function validateEmployeeUpdate(previous, next) {
  if (next.notifications !== previous.notifications || new Set(next.attendance.map((a) => a.id)).size !== next.attendance.length || new Set(next.corrections.map((r) => r.id)).size !== next.corrections.length) return false;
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

// server/testingDayBlocks.ts
var zone2 = "Europe/Athens";
function dayBlockRange(date) {
  const day = parseISO3(date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(day.getTime()) || format2(day, "yyyy-MM-dd") !== date)
    throw new Error("Invalid date.");
  const start = zonedTimeToUtc4(date + "T00:00:00", zone2);
  const end = zonedTimeToUtc4(format2(addDays2(day, 1), "yyyy-MM-dd") + "T00:00:00", zone2);
  return { start: start.toISOString(), minutes: (end.getTime() - start.getTime()) / 6e4 };
}
async function listDayBlocks(db) {
  const rows = await allRows(db, "admin_block", "start_at,minutes");
  return rows.flatMap((row) => {
    const date = formatInTimeZone3(row.start_at, zone2, "yyyy-MM-dd");
    const range = dayBlockRange(date);
    return Date.parse(row.start_at) === Date.parse(range.start) && Number(row.minutes) === range.minutes ? [date] : [];
  }).sort();
}
async function changeDayBlock(db, date, blocked) {
  const range = dayBlockRange(date);
  if (blocked) {
    if ((await listDayBlocks(db)).includes(date)) return;
    const { error } = await db.from("admin_block").insert({ start_at: range.start, minutes: range.minutes });
    if (error) throw error;
  } else {
    const { error } = await db.from("admin_block").delete().eq("start_at", range.start).eq("minutes", range.minutes);
    if (error) throw error;
  }
}

// server/entries/testing-workspace.ts
import { randomUUID as randomUUID2 } from "node:crypto";
import { formatInTimeZone as formatInTimeZone7 } from "date-fns-tz";

// src/lib/testingEmployeeReview.ts
import { formatInTimeZone as formatInTimeZone5, zonedTimeToUtc as zonedTimeToUtc5 } from "date-fns-tz";

// src/lib/testingEmployeeData.ts
import { subDays as subDays2 } from "date-fns";
import { formatInTimeZone as formatInTimeZone4 } from "date-fns-tz";

// src/lib/testingAdminData.ts
import { addDays as addDays3, format as format3, startOfWeek, subDays } from "date-fns";

// src/lib/employeeTitles.ts
var junior = ["Maintenance Wash", "Exterior Detailing"];
var senior = [...junior, "Interior Detailing", "Chemical Decontamination", "Fabric Extraction", "Engine Bay Detailing"];
var juniorPaint = [
  ...senior,
  "DA & Rotary polishing",
  "Paint Defect identification",
  "Correct pad & compound selection",
  "Single-stage & two-stage corrections",
  "Entry level ceramic coating application"
];
var seniorPaint = [
  ...juniorPaint,
  "Advanced multi-stage correction",
  "Safe isolated defect removal",
  "Professional level ceramic coating application",
  "Independently completing jobs",
  "Training Junior detailers"
];
var master = [
  ...seniorPaint,
  "Advanced wet sanding where needed",
  "Experience with classic, exotic, luxury vehicles",
  "Professional certifications",
  "Advanced Paint correction"
];
var lead = ["Supervising other detailers", "Allocating tasks and managing workflow", "Training new employees", "Ensuring deadlines are met"];
var employeeTitles = [
  { title: "Junior Detailer", skills: junior },
  { title: "Senior Detailer", skills: senior },
  { title: "Junior Paint Correction & Detailing technician", skills: juniorPaint },
  { title: "Senior Paint Correction & Detailing technician", skills: seniorPaint },
  { title: "Master Detailer", skills: master },
  { title: "Lead Detailer", skills: lead }
];
var unassignedTitle = "Unassigned";
var skillKey = (skill) => skill.trim().toLowerCase();
function hasApprovedSkill(skills, skill) {
  return skills.some((value) => skillKey(value) === skillKey(skill));
}
function missingTitleSkills(title, skills) {
  const preset = employeeTitles.find((item) => item.title === title);
  return preset ? preset.skills.filter((skill) => !hasApprovedSkill(skills, skill)) : null;
}
function validTitleUpdate(previous, title, skills) {
  if (title === unassignedTitle) return true;
  const missing = missingTitleSkills(title, skills);
  return missing ? missing.length === 0 : title === previous;
}
var titleSkills = [...new Set(employeeTitles.flatMap((item) => [...item.skills]))];

// src/lib/testingEmployeeData.ts
var existingSkills = ["Maintenance wash", "Exterior detailing", "Interior detailing", "Paint correction", "Ceramic coating", "Glass coating", "Wheel coating", "Leather care"];
var skillOptions = [...existingSkills, ...titleSkills.filter((skill) => !hasApprovedSkill(existingSkills, skill))];
function defaultEmployeeProfile(id, name, email) {
  return {
    id,
    name,
    email,
    title: "Detailing Technician",
    status: "Active",
    skills: [],
    skillRequests: [],
    workDays: [0, 1, 2, 3, 4],
    startTime: "08:00",
    endTime: "16:00"
  };
}
var employeeZone = "Europe/Athens";

// src/lib/testingEmployeeReview.ts
function reviewCorrection(employee, id, status) {
  const request = employee.corrections.find((r) => r.id === id && !r.status);
  if (!request) throw new Error("Employee data changed");
  let attendance = employee.attendance;
  if (status === "Approved") {
    const matches = attendance.filter((a) => formatInTimeZone5(new Date(a.clockIn), employeeZone, "yyyy-MM-dd") === request.date);
    if (matches.length > 1 || matches.some((a) => !a.clockOut)) throw new Error("Resolve the active or multiple shifts before approving.");
    const clockIn = zonedTimeToUtc5(request.date + "T" + request.clockIn, employeeZone).toISOString();
    const clockOut = zonedTimeToUtc5(request.date + "T" + request.clockOut, employeeZone).toISOString();
    if (clockOut <= clockIn) throw new Error("Invalid correction times");
    const entry = { id: matches[0]?.id ?? request.id, clockIn, clockOut };
    attendance = matches.length ? attendance.map((a) => a.id === entry.id ? entry : a) : [entry, ...attendance];
  }
  return { ...employee, attendance, corrections: employee.corrections.map((r) => r.id === id ? { ...r, status } : r) };
}

// server/testingEmployees.ts
import { isDeepStrictEqual } from "node:util";
import { z as z2 } from "zod";
var time = z2.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
var profileUpdateSchema = z2.object({
  name: z2.string().trim().min(1).max(100),
  title: z2.string().trim().min(1).max(100),
  status: z2.enum(["Active", "Inactive"]),
  skills: z2.array(z2.string().trim().min(1).max(100)).max(50),
  skillRequests: z2.array(z2.string().trim().min(1).max(100)).max(50),
  workDays: z2.array(z2.number().int().min(0).max(6)).max(7).refine((a) => new Set(a).size === a.length),
  startTime: time,
  endTime: time
}).refine((p) => p.endTime > p.startTime, "End time must be after start time.");
var createEmployeeSchema = z2.object({
  email: z2.string().trim().email().max(320),
  password: z2.string().min(8).max(128),
  name: z2.string().trim().min(1).max(100),
  title: z2.literal(unassignedTitle)
});
function accountProfile(account) {
  const name = String(account.app_metadata?.employee_name ?? account.user_metadata?.full_name ?? "Employee");
  const profile = defaultEmployeeProfile(account.id, name, account.email ?? "");
  if (account.app_metadata?.employee_name === "Haris") profile.skills = skillOptions.slice(0, 3);
  return profile;
}
function attendanceKey(account) {
  return account.app_metadata?.employee_name === "Haris" ? "Haris" : account.id;
}
async function readMeta(db, key2) {
  const { data, error } = await db.from("testing_workspace_meta").select("payload").eq("kind", "employee").eq("entity_id", key2).maybeSingle();
  if (error) throw error;
  return data?.payload ?? null;
}
async function readEmployee(db, account) {
  const [savedProfile, savedData] = await Promise.all([readMeta(db, "profile:" + account.id), readMeta(db, attendanceKey(account))]);
  return {
    profile: { ...accountProfile(account), ...savedProfile ?? {}, id: account.id, email: account.email ?? "" },
    employee: savedData ?? emptyEmployee()
  };
}
async function saveEmployeeMeta(db, key2, previous, next) {
  const { data: current, error: readError } = await db.from("testing_workspace_meta").select("payload,updated_at").eq("kind", "employee").eq("entity_id", key2).maybeSingle();
  if (readError) throw readError;
  const stored = current?.payload ?? null;
  if (!isDeepStrictEqual(stored, previous)) throw new Error("Employee data changed");
  const updated = Math.max(Date.now(), current ? new Date(current.updated_at).getTime() + 1 : 0);
  const row = { kind: "employee", entity_id: key2, payload: next, updated_at: new Date(updated).toISOString() };
  if (stored === null) {
    const { error } = await db.from("testing_workspace_meta").insert(row);
    if (error?.code === "23505") throw new Error("Employee data changed");
    if (error) throw error;
  } else {
    const { data, error } = await db.from("testing_workspace_meta").update(row).eq("kind", "employee").eq("entity_id", key2).eq("updated_at", current.updated_at).select("entity_id");
    if (error) throw error;
    if (!data?.length) throw new Error("Employee data changed");
  }
}
async function listEmployees(db) {
  const accounts = [];
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1e3 });
    if (error) throw error;
    accounts.push(...data.users.filter((u) => u.app_metadata?.workspace_role === "employee"));
    if (data.users.length < 1e3) break;
  }
  return Promise.all(accounts.map(async (account) => await readEmployee(db, account)));
}
async function employeeAccount(db, id) {
  const { data, error } = await db.auth.admin.getUserById(id);
  if (error || !data.user || data.user.app_metadata?.workspace_role !== "employee") throw new Error("Employee not found");
  return data.user;
}
async function saveProfile(db, account, previousProfile, profile) {
  const key2 = "profile:" + account.id;
  const previous = await readMeta(db, key2);
  const normalized = { ...accountProfile(account), ...previous ?? {}, id: account.id, email: account.email ?? "" };
  if (!isDeepStrictEqual(normalized, previousProfile)) throw new Error("Employee data changed");
  if (!validTitleUpdate(normalized.title, profile.title, profile.skills)) throw new Error("Approve all required skills before assigning this title.");
  await saveEmployeeMeta(db, key2, previous, profile);
}
async function saveAttendance(db, account, previous, next) {
  const key2 = attendanceKey(account);
  const stored = await readMeta(db, key2);
  if (!isDeepStrictEqual(stored ?? emptyEmployee(), previous)) throw new Error("Employee data changed");
  await saveEmployeeMeta(db, key2, stored, next);
}

// server/testingNotifications.ts
import { Resend } from "resend";
import { formatInTimeZone as formatInTimeZone6, zonedTimeToUtc as zonedTimeToUtc6 } from "date-fns-tz";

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
  const at = zonedTimeToUtc6(input.date + "T" + input.time + ":00", "Europe/Athens");
  const dateStr = formatInTimeZone6(at, "Europe/Athens", "EEEE, dd/MM/yyyy");
  const timeStr = formatInTimeZone6(at, "Europe/Athens", "HH:mm");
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

// server/testingWorkspaceAuth.ts
import { createClient } from "@supabase/supabase-js";
function serverSupabase() {
  const url = process.env.SUPABASE_URL;
  const key2 = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key2) throw new Error("Missing Supabase server configuration");
  return createClient(url, key2, { auth: { persistSession: false, autoRefreshToken: false } });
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

// server/entries/testing-workspace.ts
async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!["GET", "POST"].includes(req.method ?? "")) return res.status(405).json({ error: "Method not allowed." });
  try {
    const identity = await workspaceIdentity(req);
    if (!identity) return res.status(401).json({ error: "A workspace account is required." });
    const db = serverSupabase();
    const self = identity.role === "employee" ? {
      id: identity.id,
      email: identity.email,
      app_metadata: identity.legacyHaris ? { employee_name: "Haris" } : {},
      user_metadata: { full_name: identity.name }
    } : null;
    const selfRecord = self ? await readEmployee(db, self) : null;
    if (selfRecord?.profile.status === "Inactive") return res.status(403).json({ error: "Your employee workspace is inactive. Contact the owner." });
    if (req.method === "GET") {
      if (req.query.view === "employees") {
        if (identity.role !== "admin") return res.status(403).json({ error: "Admin access required." });
        return res.status(200).json({ employees: await listEmployees(db) });
      }
      if (req.query.view === "day-blocks") {
        if (identity.role !== "admin") return res.status(403).json({ error: "Admin access required." });
        return res.status(200).json({ dates: await listDayBlocks(db) });
      }
      if (req.query.view === "legacy-bookings") {
        if (identity.role !== "admin") return res.status(403).json({ error: "Admin access required." });
        return res.status(200).json({ bookings: await readLegacyBookings(db) });
      }
      const snapshot = await readWorkspace(db);
      const data = identity.role === "admin" ? snapshot.data : {
        ...employeeProjection(snapshot.data, identity.role === "employee" && identity.legacyHaris ? "Haris" : selfRecord?.profile.name),
        employeeBlockedDates: await listDayBlocks(db)
      };
      return res.status(200).json({ ...snapshot, ...selfRecord ?? {}, data, role: identity.role });
    }
    if (req.body?.employeeManagement !== void 0) {
      if (identity.role !== "admin") return res.status(403).json({ error: "Admin access required." });
      const action = req.body.employeeManagement;
      if (action?.action === "create") {
        const input = createEmployeeSchema.parse(action);
        const { data, error } = await db.auth.admin.createUser({
          email: input.email,
          password: input.password,
          email_confirm: true,
          app_metadata: { workspace_role: "employee" },
          user_metadata: { full_name: input.name }
        });
        if (error || !data.user) return res.status(400).json({ error: "Could not create the employee account. Check whether the email is already in use." });
        const profile = { ...defaultEmployeeProfile(data.user.id, input.name, data.user.email ?? ""), title: input.title };
        await saveEmployeeMeta(db, "profile:" + data.user.id, null, profile);
        return res.status(200).json({ ok: true });
      }
      if (action?.action === "profile") {
        const parsed = z3.object({ id: z3.string().uuid(), previous: z3.unknown(), profile: profileUpdateSchema }).parse(action);
        const account = await employeeAccount(db, parsed.id);
        const profile = { ...parsed.profile, id: account.id, email: account.email ?? "" };
        await saveProfile(db, account, parsed.previous, profile);
      } else if (action?.action === "correction") {
        const parsed = z3.object({ id: z3.string().uuid(), requestId: z3.string().min(1).max(100), status: z3.enum(["Approved", "Rejected"]) }).parse(action);
        const account = await employeeAccount(db, parsed.id);
        const record = await readEmployee(db, account);
        await saveAttendance(db, account, record.employee, reviewCorrection(record.employee, parsed.requestId, parsed.status));
      } else return res.status(400).json({ error: "Invalid employee action." });
      return res.status(200).json({ ok: true });
    }
    if (req.body?.coating !== void 0) {
      if (identity.role !== "admin") return res.status(403).json({ error: "Admin access required." });
      const date = z3.string().regex(/^\d{4}-\d{2}-\d{2}$/);
      const id = z3.string().uuid();
      if (req.body.coating?.action === "set_next_due") {
        const parsed2 = z3.object({ coating: z3.object({ action: z3.literal("set_next_due"), id, date }) }).strict().safeParse(req.body);
        if (!parsed2.success) return res.status(400).json({ error: "Invalid maintenance date." });
        const { error: error2 } = await db.rpc("testing_set_coating_next_due", { p_id: parsed2.data.coating.id, p_due_on: parsed2.data.coating.date });
        if (error2?.message.includes("Coating not found")) return res.status(409).json({ error: "Coating changed. Refresh and try again." });
        if (error2?.message.includes("Invalid maintenance date") || error2?.code === "22007" || error2?.code === "22008")
          return res.status(400).json({ error: "Choose a maintenance date within the coating\u2019s lifetime." });
        if (error2) throw error2;
        return res.status(200).json({ ok: true });
      }
      if (["skip_maintenance", "undo_maintenance_skip"].includes(req.body.coating?.action)) {
        const parsed2 = z3.object({ coating: z3.object({ action: z3.enum(["skip_maintenance", "undo_maintenance_skip"]), id, date }) }).strict().safeParse(req.body);
        if (!parsed2.success) return res.status(400).json({ error: "Invalid maintenance suggestion." });
        const action = parsed2.data.coating;
        const { error: error2 } = await db.rpc("testing_change_coating_maintenance_skip", {
          p_id: action.id,
          p_action: action.action === "skip_maintenance" ? "skip" : "undo",
          p_due_on: action.date
        });
        if (error2?.message.includes("Coating not found") || error2?.message.includes("Maintenance suggestion changed"))
          return res.status(409).json({ error: "The maintenance suggestion changed. Refresh and try again." });
        if (error2) throw error2;
        return res.status(200).json({ ok: true });
      }
      const coating = z3.discriminatedUnion("action", [
        z3.object({
          action: z3.enum(["create", "update"]),
          id,
          clientId: id,
          vehicleId: z3.string().min(1).max(100),
          coatingType: z3.string().trim().min(1).max(100),
          appliedOn: date,
          notes: z3.string().max(5e3),
          productName: z3.string().trim().min(1).max(100).nullable().optional(),
          longevityMinMonths: z3.number().int().min(1).max(1200).nullable().optional(),
          longevityMaxMonths: z3.number().int().min(1).max(1200).nullable().optional()
        }),
        z3.object({ action: z3.literal("delete"), id }),
        z3.object({ action: z3.enum(["contacted", "maintained"]), id, date })
      ]);
      const parsed = z3.object({ coating }).strict().safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Invalid coating details." });
      const { error } = await db.rpc("testing_change_vehicle_coating", { p_action: parsed.data.coating });
      if (error?.message.includes("Coating not found")) return res.status(409).json({ error: "Coating changed. Refresh and try again." });
      if (error?.message.includes("Invalid coating") || error?.code === "22007" || error?.code === "22008")
        return res.status(400).json({ error: "Check the coating details and dates." });
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }
    if (req.body?.coatingPreset !== void 0) {
      if (identity.role !== "admin") return res.status(403).json({ error: "Admin access required." });
      const preset = z3.discriminatedUnion("action", [
        z3.object({
          action: z3.literal("save"),
          id: z3.string().uuid(),
          name: z3.string().trim().min(1).max(100),
          longevityMonths: z3.number().int().min(1).max(1200)
        }),
        z3.object({ action: z3.literal("delete"), id: z3.string().uuid() })
      ]);
      const parsed = z3.object({ coatingPreset: preset }).strict().safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Enter a name and a valid longevity in months." });
      const p = parsed.data.coatingPreset;
      const { error } = p.action === "delete" ? await db.from("testing_coating_presets").delete().eq("id", p.id) : await db.from("testing_coating_presets").upsert({ id: p.id, name: p.name, longevity_months: p.longevityMonths, updated_at: (/* @__PURE__ */ new Date()).toISOString() });
      if (error?.code === "23505") return res.status(409).json({ error: "A preset with this name already exists." });
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }
    if (req.body?.dayBlock !== void 0) {
      if (identity.role !== "admin") return res.status(403).json({ error: "Admin access required." });
      const parsed = z3.object({ dayBlock: z3.object({ date: z3.string().regex(/^\d{4}-\d{2}-\d{2}$/), blocked: z3.boolean() }) }).strict().safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Invalid date block." });
      try {
        await changeDayBlock(db, parsed.data.dayBlock.date, parsed.data.dayBlock.blocked);
      } catch (e) {
        if (e instanceof Error && e.message === "Invalid date.") return res.status(400).json({ error: e.message });
        throw e;
      }
      return res.status(200).json({ dates: await listDayBlocks(db) });
    }
    const body = z3.object({
      changes: z3.unknown().optional(),
      employee: employeeSchema.optional(),
      previousEmployee: employeeSchema.optional(),
      mergeClients: z3.object({
        target: z3.string().uuid(),
        sources: z3.array(z3.string().uuid()).min(1).max(99).refine((ids) => new Set(ids).size === ids.length),
        name: z3.string().trim().min(1).max(200),
        email: z3.union([z3.string().trim().email().max(320), z3.literal("")]),
        phone: z3.string().max(100)
      }).optional(),
      deleteVehicle: z3.object({ clientId: z3.string().uuid(), vehicleId: z3.string().min(1).max(100) }).optional(),
      mergeVehicles: z3.object({
        clientId: z3.string().uuid(),
        vehicleIds: z3.array(z3.string().min(1).max(100)).min(2).max(100),
        name: z3.string().trim().min(1).max(200)
      }).optional(),
      review: z3.object({ action: z3.enum(["merge", "dismiss", "resolve_import", "keep_import_separate"]), source: z3.string().uuid(), target: z3.string().uuid() }).optional(),
      clientArchive: z3.object({ action: z3.enum(["restore", "restore_all", "promote_reentry"]), id: z3.string().uuid().optional() }).optional(),
      deleteCompleted: z3.string().uuid().optional(),
      visibility: z3.object({ action: z3.enum(["restore", "restore_all"]), id: z3.string().uuid().optional() }).optional(),
      quickEntry: z3.object({
        id: z3.string().uuid(),
        name: z3.string().trim().min(1).max(200),
        vehicle: z3.string().trim().min(1).max(200),
        phone: z3.string().trim().max(100),
        email: z3.union([z3.string().email().max(320), z3.literal("")]),
        date: z3.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        price: z3.number().finite().nonnegative(),
        tip: z3.number().finite().nonnegative(),
        service: z3.string().trim().max(200),
        serviceId: z3.string().uuid().optional(),
        reentry: z3.boolean().optional()
      }).optional()
    }).parse(req.body);
    if ([body.review, body.visibility, body.quickEntry, body.clientArchive, body.deleteCompleted, body.mergeClients, body.mergeVehicles, body.deleteVehicle, body.changes, body.employee].filter((v) => v !== void 0).length !== 1)
      return res.status(400).json({ error: "Provide one update." });
    if (body.mergeClients) {
      if (identity.role !== "admin") return res.status(403).json({ error: "Admin access required." });
      const { target, sources, name, email, phone } = body.mergeClients;
      if (isOwnerEmail(email) || !email && !phoneKey(phone))
        return res.status(400).json({ error: "Choose a client email or phone. The owner email cannot be used." });
      const { error } = await db.rpc("testing_merge_clients_selected", {
        p_target: target,
        p_sources: sources,
        p_name: name,
        p_email: email,
        p_phone: phoneKey(phone)
      });
      if (error?.message.includes("Contact belongs to another client"))
        return res.status(409).json({ error: "That contact belongs to another client. Include that profile or choose different details." });
      if (error?.message.includes("Client selection changed"))
        return res.status(409).json({ error: "The selected clients changed. Refresh and try again." });
      if (error?.message.includes("Invalid merge details"))
        return res.status(400).json({ error: "Check the name, email and phone before merging." });
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }
    if (body.deleteVehicle) {
      if (identity.role !== "admin") return res.status(403).json({ error: "Admin access required." });
      const { clientId, vehicleId } = body.deleteVehicle;
      const { error } = await db.rpc("testing_delete_client_vehicle", { p_client_id: clientId, p_vehicle_id: vehicleId });
      if (error?.message.includes("Vehicle not found")) return res.status(409).json({ error: "Vehicle changed. Refresh and try again." });
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }
    if (body.mergeVehicles) {
      if (identity.role !== "admin") return res.status(403).json({ error: "Admin access required." });
      const { clientId, vehicleIds, name } = body.mergeVehicles;
      const { error } = await db.rpc("testing_merge_client_vehicles", { p_client_id: clientId, p_vehicle_ids: vehicleIds, p_name: name });
      if (error?.message.includes("Vehicle selection changed")) return res.status(409).json({ error: "Vehicles changed. Refresh and try again." });
      if (error?.message.includes("Combined vehicle details are too long")) return res.status(400).json({ error: "Combined vehicle notes are too long. Shorten them before merging." });
      if (error?.message.includes("Invalid vehicle selection") || error?.message.includes("Client not found") || error?.message.includes("Client was deleted"))
        return res.status(400).json({ error: "Invalid client or vehicle selection." });
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }
    if (body.clientArchive || body.deleteCompleted) {
      if (identity.role !== "admin") return res.status(403).json({ error: "Admin access required." });
      if (body.clientArchive?.action === "restore" && !body.clientArchive.id) return res.status(400).json({ error: "Client ID required." });
      if (body.deleteCompleted) {
        const { data: removed, error: error2 } = await db.rpc("testing_delete_unlinked_completed", { p_id: body.deleteCompleted });
        if (error2) throw error2;
        if (removed) return res.status(200).json({ ok: true });
      }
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
        if (v.date > formatInTimeZone7(/* @__PURE__ */ new Date(), "Europe/Athens", "yyyy-MM-dd")) return res.status(400).json({ error: "Completed dates cannot be in the future." });
        const hasContact = !!v.email.trim() || /\d/.test(v.phone);
        let existingByName = false;
        if (!hasContact) {
          const { data: match, error: nameError } = await db.rpc("testing_find_client_by_name", { p_name: v.name });
          if (nameError) throw nameError;
          existingByName = !!match;
        }
        const linked = hasContact || existingByName;
        const clientId = linked ? randomUUID2() : "";
        const booking = (await normalizeChanges([{ kind: "booking", op: "create", id: v.id, value: {
          id: v.id,
          clientId,
          clientName: linked ? void 0 : v.name,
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
        const { error } = linked ? await db.rpc("testing_log_completed_booking", { p_client: {
          id: clientId,
          name: v.name,
          email: v.email,
          phone: v.phone,
          vehicle: v.vehicle,
          vehicleId: randomUUID2()
        }, p_booking: booking.value }) : await db.rpc("testing_workspace_apply_with_unlinked", { p_changes: [booking] });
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
      for (const change of changes) {
        if (change.kind !== "booking" || change.op !== "create") continue;
        const booking = change.value;
        if (booking.status === "Completed") continue;
        const clientChange = changes.find((c) => c.kind === "client" && c.id === booking.clientId && c.op !== "delete");
        let contact = clientChange?.value;
        if (!contact && booking.clientId) {
          const { data, error: error2 } = await db.from("customer").select("email,phone").eq("id", booking.clientId).maybeSingle();
          if (error2) throw error2;
          contact = data ?? void 0;
        }
        if (!contact || !hasClientBookingContact(contact.email, contact.phone))
          return res.status(400).json({ error: "Enter a client phone number or email." });
      }
      const recipients = /* @__PURE__ */ new Map();
      for (const change of Array.isArray(body.changes) ? body.changes : []) {
        if (change?.kind !== "booking" || change?.op !== "create" || !change?.value?.notificationEmail) continue;
        const address = z3.string().email().max(320).safeParse(change.value.notificationEmail);
        if (!address.success) return res.status(400).json({ error: "Invalid notification email." });
        recipients.set(change.id, address.data.trim().toLowerCase());
      }
      const { error } = await db.rpc("testing_apply_visit_coatings", { p_changes: changes });
      if (error) throw error;
      const created = changes.filter((c) => c.kind === "booking" && c.op === "create" && c.value.status !== "Completed");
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
              id: booking.id,
              name: client.name,
              email: recipients.get(booking.id) ?? client.email,
              phone: client.phone,
              vehicle: booking.vehicleName ?? client.vehicle,
              notes: booking.notes,
              date: booking.date,
              time: booking.time,
              service: booking.service,
              confirmed: booking.status === "Confirmed",
              price: booking.price,
              durationMinutes: booking.estimatedMinutes,
              addons: booking.addonDetails?.map((a) => a.name) ?? [],
              suppressClient: !!change.value.suppressEmail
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
      if (self) {
        const next = body.employee;
        const prior = new Map(previous.attendance.map((a) => [a.id, a]));
        const stamp = (/* @__PURE__ */ new Date()).toISOString();
        const attendance = next.attendance.map((a) => !prior.has(a.id) ? { ...a, clockIn: stamp } : !prior.get(a.id)?.clockOut && a.clockOut ? { ...a, clockOut: stamp } : a);
        await saveAttendance(db, self, previous, { ...next, attendance });
      } else {
        const { error } = await db.rpc("testing_workspace_save_employee", { p_previous: previous, p_next: body.employee });
        if (error) throw error;
      }
    }
    return res.status(200).json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error?.message ?? "");
    if (message.includes("Catalog item is used")) return res.status(409).json({ error: "This item is used by bookings. Disable it instead." });
    if (message.includes("Vehicle has coating records")) return res.status(409).json({ error: "Move or remove this vehicle\u2019s coating records before deleting it." });
    if (message.includes("Contact belongs to another client")) return res.status(409).json({ error: "This contact belongs to another client. Use Merge clients to combine their records." });
    if (message.includes("Visit coating")) return res.status(400).json({ error: "Choose a linked client and vehicle for the coating, and check the completed visit date." });
    if (message.includes("Employee not found")) return res.status(404).json({ error: "Employee not found." });
    if (message.includes("Approve all required skills")) return res.status(400).json({ error: message });
    if (message.includes("Resolve the active or multiple shifts")) return res.status(409).json({ error: message });
    if (message.includes("Employee data changed")) return res.status(409).json({ error: "Attendance changed elsewhere. The workspace has been refreshed." });
    if (message.includes("no longer available") || message.includes("studio block")) return res.status(409).json({ error: "That appointment time is no longer available." });
    if (error instanceof z3.ZodError || message.startsWith("Invalid")) return res.status(400).json({ error: "Invalid workspace data." });
    console.error("Testing workspace request failed", message);
    return res.status(500).json({ error: "Could not save or load workspace data." });
  }
}
export {
  handler as default
};
