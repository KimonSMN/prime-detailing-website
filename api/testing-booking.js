// server/testingNotifications.ts
import { Resend } from "resend";
import { formatInTimeZone, zonedTimeToUtc } from "date-fns-tz";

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

// src/lib/bookingContact.ts
var OWNER_EMAIL = "kimonsmirlianos@gmail.com";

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
  const at = zonedTimeToUtc(input.date + "T" + input.time + ":00", "Europe/Athens");
  const dateStr = formatInTimeZone(at, "Europe/Athens", "EEEE, dd/MM/yyyy");
  const timeStr = formatInTimeZone(at, "Europe/Athens", "HH:mm");
  const preferredHuman = dateStr + " " + timeStr;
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
    ...input.email ? { replyTo: input.email } : {}
  })];
  if (input.email) {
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
      to: input.email,
      subject: input.confirmed ? "Booking Confirmed \u2705 \u2014 Prime Detailing Cholargos" : "Prime Detailing appointment request",
      html,
      replyTo: OWNER_EMAIL
    }));
  }
  const results = await Promise.allSettled(messages);
  return results.every((r) => r.status === "fulfilled" && !r.value.error);
}

// server/entries/testing-booking.ts
import { z as z2 } from "zod";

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
  if (role === "employee" && data.user.app_metadata?.employee_name === "Haris") {
    return { role: "employee", id: data.user.id };
  }
  return null;
}

// server/testingPublicBooking.ts
import { z } from "zod";

// server/testingSchedule.ts
import { zonedTimeToUtc as zonedTimeToUtc3 } from "date-fns-tz";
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
import { formatInTimeZone as formatInTimeZone2, zonedTimeToUtc as zonedTimeToUtc2 } from "date-fns-tz";
import { addDays, format, parseISO } from "date-fns";
var zone = "Europe/Athens";
function bookingWorkMinutes(date, serviceMinutes, addons) {
  const extra = isExtraStaffPeriod(date);
  return scheduledServiceMinutes(serviceMinutes, extra) + addons.reduce((sum, a) => sum + scheduledAddonMinutes(a.duration_min, extra, a.slug), 0);
}
function appointmentWindow(date, time, serviceMinutes, addons, overrideMinutes) {
  const start = zonedTimeToUtc2(date + "T" + time + ":00", zone);
  if (!Number.isFinite(start.getTime()) || formatInTimeZone2(start, zone, "yyyy-MM-dd HH:mm") !== date + " " + time) throw new Error("Invalid appointment date");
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
          const end = zonedTimeToUtc2(day + "T" + endTime + ":00", zone);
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
  const start = zonedTimeToUtc3(date + "T" + time + ":00", zone2);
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

// server/entries/testing-booking.ts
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
      if (!req.query.date) return res.status(200).json({ catalog });
      const date = String(req.query.date);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ error: "Invalid date." });
      const { service: service2, addons: addons2 } = selection(catalog, String(req.query.serviceId ?? ""), String(req.query.addonIds ?? "").split(",").filter(Boolean));
      const times = getBookingStartTimes(date, bookingServiceCategoryForMaintenance(service2.name)).filter((t) => checkStart(date, t, service2));
      const available = await Promise.all(times.map(async (time) => {
        const window2 = bookingWindow(date, time, service2, addons2);
        const { error: error2 } = await db.rpc("testing_workspace_assert_slot", { p_at: window2.preferredAt, p_minutes: Math.max(1, window2.durationMinutes), p_capacity: window2.capacity });
        if (error2 && !/no longer available|studio block/.test(error2.message)) throw error2;
        return error2 ? null : time;
      }));
      return res.status(200).json({ times: available.filter(Boolean) });
    }
    const input = publicRequest.parse(req.body);
    const { service, addons } = selection(catalog, input.serviceId, input.addonIds);
    if (!checkStart(input.date, input.time, service)) return res.status(400).json({ error: "Choose a valid future appointment time." });
    const window = bookingWindow(input.date, input.time, service, addons);
    const details = addons.map((a) => ({ id: a.id, name: a.name, price: a.quote ? 0 : Number(a.base_price ?? 0) }));
    const servicePrice = service.quote ? 0 : Number(service.base_price ?? 0);
    const price = servicePrice + details.reduce((sum, a) => sum + a.price, 0);
    const customer = {
      name: input.name,
      email: input.email.toLowerCase(),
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
        email: input.email,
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
    if (error instanceof z2.ZodError || message.startsWith("Invalid")) return res.status(400).json({ error: "Check the appointment details." });
    console.error("Testing booking request failed", message);
    return res.status(500).json({ error: "Could not complete the booking request." });
  }
}
function bookingServiceCategoryForMaintenance(name) {
  return ["Exterior Maintenance Wash", "Complete Maintenance Detail"].includes(name);
}
export {
  handler as default
};
