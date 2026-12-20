// server/entries/book.ts
import { createClient } from "@supabase/supabase-js";
import { Resend } from "resend";
import { randomUUID } from "node:crypto";

// server/internalBookingEmail.ts
import { randomBytes } from "node:crypto";
function makeInternalBookingEmail() {
  return `admin-booking-${Date.now()}-${randomBytes(6).toString("hex")}@internal.invalid`;
}

// src/lib/bookingContact.ts
var isAdminBookingEmail = (email) => (email ?? "").trim().toLowerCase() === "admin";
var isBookingEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

// server/entries/book.ts
import { formatInTimeZone as formatInTimeZone4 } from "date-fns-tz";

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

// server/bookedWindows.ts
import { formatInTimeZone as formatInTimeZone2 } from "date-fns-tz";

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

// server/publicBookingAvailability.ts
import { addDays as addDays2, format as format2, parseISO as parseISO2 } from "date-fns";
import { formatInTimeZone as formatInTimeZone3, zonedTimeToUtc as zonedTimeToUtc2 } from "date-fns-tz";
function overlapsWindows(start, end, windows) {
  if (start === end) return windows.some((window) => window.start <= start && window.end > start);
  return windows.some((window) => window.start < end && window.end > start);
}

// server/bookingEmail.ts
function bookingConfirmationHtml(input) {
  const { name, serviceName, dateStr, timeStr, preferredHuman, estimatedPrice, estimatedDuration, addonsHtml } = input;
  const escapeHtml2 = (value) => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");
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
                      \u0393\u03B5\u03B9\u03B1 \u03C3\u03BF\u03C5 <b>${escapeHtml2(name)}</b>,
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
                                ${escapeHtml2(serviceName ?? "\u2014")}
                              </td>
                            </tr>

                            <tr>
                              <td>
                                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
                                  <tr>
                                    <td width="50%" style="padding-right:8px;vertical-align:top;">
                                      <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial;font-size:12px;color:#64748b;margin-bottom:4px;">\u03A0\u03CC\u03C4\u03B5</div>
                                      <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial;font-size:14px;font-weight:700;color:#0f172a;">
                                        ${escapeHtml2(dateStr ?? preferredHuman ?? "\u2014")}
                                      </div>
                                    </td>
                                    <td width="50%" style="padding-left:8px;vertical-align:top;">
                                      <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial;font-size:12px;color:#64748b;margin-bottom:4px;">\u038F\u03C1\u03B1</div>
                                      <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial;font-size:14px;font-weight:700;color:#0f172a;">
                                        ${escapeHtml2(timeStr ?? "\u2014")}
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
                                        ${escapeHtml2(estimatedPrice ?? "\u2014")}
                                      </div>
                                    </td>
                                    <td width="50%" style="padding-left:8px;vertical-align:top;">
                                      <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial;font-size:12px;color:#64748b;margin-bottom:4px;">\u0395\u03BA\u03C4\u03B9\u03BC\u03CE\u03BC\u03B5\u03BD\u03BF\u03C2 \u03C7\u03C1\u03CC\u03BD\u03BF\u03C2 \u03C5\u03C0\u03B7\u03C1\u03B5\u03C3\u03AF\u03B1\u03C2</div>
                                      <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial;font-size:14px;font-weight:800;color:#0f172a;">
                                        ${escapeHtml2(estimatedDuration ?? "\u2014")}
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

// src/lib/christmasOffer.ts
function isFullDetail(name) {
  const serviceName = name?.trim().toLowerCase().replace(/[\s_-]+/g, " ") ?? "";
  return /^full (?:(?:exterior (?:&|and) interior|interior (?:&|and) exterior) )?detail(?:ing)?(?: package)?$/.test(serviceName);
}
function qualifiesForChristmasOffer(serviceName, date) {
  return isFullDetail(serviceName) && isExtraStaffPeriod(date);
}

// server/entries/book.ts
var SUPABASE_URL = process.env.SUPABASE_URL;
var SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
var ADMIN_TO = process.env.ADMIN_EMAIL;
var FROM = process.env.RESEND_FROM;
if (!FROM) throw new Error("Missing RESEND_FROM");
var RESEND_API_KEY = process.env.RESEND_API_KEY;
var resend = new Resend(RESEND_API_KEY);
var supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false }
});
function escapeHtml(s) {
  return String(s ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");
}
function formatPreferredAt(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("el-GR", {
    timeZone: "Europe/Athens",
    weekday: "long",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(d);
}
function getDateTimeStrings(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { dateStr: iso, timeStr: iso };
  return {
    dateStr: new Intl.DateTimeFormat("el-GR", {
      timeZone: "Europe/Athens",
      weekday: "long",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(d),
    timeStr: new Intl.DateTimeFormat("el-GR", {
      timeZone: "Europe/Athens",
      hour: "2-digit",
      minute: "2-digit"
    }).format(d)
  };
}
function formatDuration(mins) {
  const m = Math.max(0, Math.round(mins));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return `${r} \u03BB\u03B5\u03C0\u03C4\u03AC`;
  if (r === 0) return `${h} \u03CE\u03C1\u03B5\u03C2`;
  return `${h} \u03CE\u03C1\u03B5\u03C2 ${r} \u03BB\u03B5\u03C0\u03C4\u03AC`;
}
function getAthensStartMinutes(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Athens",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(date);
  const hour = Number(parts.find((part) => part.type === "hour")?.value);
  const minute = Number(parts.find((part) => part.type === "minute")?.value);
  return Number.isFinite(hour) && Number.isFinite(minute) ? hour * 60 + minute : null;
}
function addWorkingDurationMinutes(startMinutes, durationMinutes) {
  let endMinutes = startMinutes;
  let remaining = Math.max(0, durationMinutes);
  if (endMinutes < 15 * 60) {
    const minutesUntilQuietHours = 15 * 60 - endMinutes;
    if (remaining <= minutesUntilQuietHours) return endMinutes + remaining;
    remaining -= minutesUntilQuietHours;
    endMinutes = 17 * 60;
  } else if (endMinutes < 17 * 60) {
    endMinutes = 17 * 60;
  }
  return endMinutes + remaining;
}
async function handler(req, res) {
  if (req.method !== "POST")
    return res.status(405).json({ error: "Method not allowed" });
  try {
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      return res.status(500).json({ error: "Missing Supabase server env vars" });
    }
    if (!RESEND_API_KEY) {
      return res.status(500).json({ error: "Missing RESEND_API_KEY" });
    }
    if (!ADMIN_TO) {
      return res.status(500).json({ error: "Missing ADMIN_EMAIL" });
    }
    const {
      name,
      email,
      phone,
      vehicleInfo,
      notes,
      preferred_at,
      serviceId,
      addonIds,
      addons
    } = req.body || {};
    if (!name || !email || !phone || !preferred_at) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    const isAdminBooking = isAdminBookingEmail(email);
    const isValidEmail = isBookingEmail(email);
    const bookingEmail = isAdminBooking ? makeInternalBookingEmail() : email.trim().toLowerCase();
    if (!isAdminBooking && !isValidEmail) {
      return res.status(400).json({
        error: "Invalid email",
        details: "Provide a valid email address or use admin for admin bookings."
      });
    }
    let normalizedAddons = Array.isArray(
      addons
    ) ? addons.filter((a) => a && typeof a.id === "string").map((a) => ({
      id: a.id,
      quantity: Math.max(1, Number(a.quantity ?? 1))
    })) : Array.isArray(addonIds) ? addonIds.filter((id) => typeof id === "string").map((id) => ({ id, quantity: 1 })) : [];
    const startMinutes = getAthensStartMinutes(preferred_at);
    const appointment = new Date(preferred_at);
    const extraStaff = startMinutes !== null && isExtraStaffPeriod(appointment);
    if (extraStaff && !getBookingStartTimes(appointment).some((time2) => {
      const [hour, minute] = time2.split(":").map(Number);
      return hour * 60 + minute === startMinutes;
    })) {
      return res.status(400).json({ error: "Invalid appointment start time" });
    }
    let requestedServiceDuration = 0;
    let christmasOffer = false;
    if (serviceId) {
      const { data: serviceForValidation, error: serviceValidationError } = await supabase.from("service").select("name, duration_min").eq("id", serviceId).maybeSingle();
      if (serviceValidationError) throw serviceValidationError;
      if (!serviceForValidation) {
        return res.status(400).json({ error: "Invalid service" });
      }
      requestedServiceDuration = Number(serviceForValidation.duration_min ?? 0) || 0;
      christmasOffer = startMinutes !== null && qualifiesForChristmasOffer(serviceForValidation.name, appointment);
    }
    let requestedAddonDuration = 0;
    let complimentaryAddonId;
    let fullProtectionSelected = false;
    if (normalizedAddons.length > 0) {
      const { data: addonsForValidation, error: addonValidationError } = await supabase.from("addon").select("id, slug, duration_min").in("id", normalizedAddons.map((addon) => addon.id));
      if (addonValidationError) throw addonValidationError;
      const missingAddon = normalizedAddons.some(
        (selected) => !addonsForValidation?.some((addon) => addon.id === selected.id)
      );
      if (missingAddon) {
        return res.status(400).json({ error: "Invalid add-on" });
      }
      fullProtectionSelected = addonsForValidation?.some((addon) => addon.slug === "fullProtection") ?? false;
      requestedAddonDuration = normalizedAddons.reduce((total, selected) => {
        const addon = addonsForValidation?.find((row) => row.id === selected.id);
        if (christmasOffer && addon?.slug === "spraySealant") return total;
        return total + scheduledAddonMinutes(Number(addon?.duration_min ?? 0) || 0, extraStaff, addon?.slug) * selected.quantity;
      }, 0);
    }
    if (christmasOffer) {
      const { data: sealant, error: sealantError } = await supabase.from("addon").select("id, duration_min, active").eq("slug", "spraySealant").maybeSingle();
      if (sealantError) throw sealantError;
      if (sealant) {
        normalizedAddons = normalizedAddons.filter((addon) => addon.id !== sealant.id);
        if (!fullProtectionSelected && sealant.active) {
          complimentaryAddonId = sealant.id;
          normalizedAddons.push({ id: sealant.id, quantity: 1 });
          requestedAddonDuration += scheduledAddonMinutes(Number(sealant.duration_min ?? 0) || 0, extraStaff, "spraySealant");
        }
      }
    }
    const totalRequestedDuration = scheduledServiceMinutes(requestedServiceDuration, extraStaff) + requestedAddonDuration;
    if (startMinutes === null || addWorkingDurationMinutes(startMinutes, totalRequestedDuration) > 20 * 60) {
      return res.status(400).json({
        error: "Appointment must finish by 20:00"
      });
    }
    if (!serviceId) return res.status(400).json({ error: "Select a service." });
    const { data: serviceRow, error: serviceError } = await supabase.from("service").select("name,base_price,duration_min").eq("id", serviceId).single();
    if (serviceError) throw serviceError;
    const serviceName = serviceRow.name;
    const serviceBasePrice = serviceRow.base_price == null ? null : Number(serviceRow.base_price);
    let addonRowsForEmail = [];
    let nominalAddonMinutes = 0;
    if (normalizedAddons.length) {
      const { data: addonMeta, error } = await supabase.from("addon").select("id,slug,name,base_price,duration_min").in("id", normalizedAddons.map((a) => a.id));
      if (error) throw error;
      addonRowsForEmail = normalizedAddons.map((selected) => {
        const meta = addonMeta?.find((a) => a.id === selected.id);
        if (!meta) throw new Error("Invalid add-on");
        nominalAddonMinutes += Number(meta.duration_min ?? 0) * selected.quantity;
        return {
          id: meta.id,
          name: meta.name,
          base_price: meta.id === complimentaryAddonId ? 0 : meta.base_price == null ? null : Number(meta.base_price),
          scheduled_minutes: scheduledAddonMinutes(Number(meta.duration_min ?? 0), extraStaff, meta.slug),
          quantity: selected.quantity
        };
      });
    }
    const nominalMinutes = requestedServiceDuration + nominalAddonMinutes;
    const date = formatInTimeZone4(appointment, "Europe/Athens", "yyyy-MM-dd");
    const time = formatInTimeZone4(appointment, "Europe/Athens", "HH:mm");
    if (!Number.isFinite(appointment.getTime()) || appointment.getTime() <= Date.now() || (/* @__PURE__ */ new Date(date + "T12:00:00Z")).getUTCDay() === 0 || startMinutes === null || !getBookingStartTimes(date, serviceName?.toLowerCase().includes("maintenance") ?? false).some((slot) => Number(slot.slice(0, 2)) * 60 + Number(slot.slice(3)) === startMinutes) || addWorkingDurationMinutes(startMinutes, nominalMinutes) > 20 * 60) {
      return res.status(400).json({ error: "Choose a valid future appointment time." });
    }
    const window = appointmentWindow(date, time, 0, [], nominalMinutes);
    const windows = await readBookedWindows(supabase, window.occupiedUntil);
    if (overlapsWindows(Date.parse(window.preferredAt), Date.parse(window.occupiedUntil), windows)) {
      return res.status(409).json({ error: "This time is no longer available. Please choose another." });
    }
    const { data: customerId, error: customerError } = await supabase.rpc("testing_workspace_resolve_client", {
      p: { name, email: bookingEmail, phone, vehicle: vehicleInfo ?? "" }
    });
    if (customerError) {
      if (customerError.message.includes("Conflicting client contacts"))
        return res.status(409).json({ error: "The phone and email match different clients." });
      throw customerError;
    }
    const addonDetails = addonRowsForEmail.map((a) => ({
      id: a.id,
      name: a.name,
      price: (a.base_price ?? 0) * a.quantity
    }));
    const booking = { id: randomUUID() };
    const { error: saveError } = await supabase.rpc("testing_workspace_apply", { p_changes: [{
      kind: "booking",
      op: "create",
      id: booking.id,
      value: {
        id: booking.id,
        clientId: customerId,
        serviceId,
        service: serviceName,
        addons: addonDetails.map((a) => a.id),
        addonDetails,
        linkedAddonDetails: addonDetails,
        servicePrice: serviceBasePrice ?? 0,
        price: (serviceBasePrice ?? 0) + addonDetails.reduce((sum, a) => sum + a.price, 0),
        // The database assertion requires a positive validation interval. occupiedUntil
        // and estimatedMinutes retain the actual duration, including zero.
        ...window,
        durationMinutes: Math.max(1, window.durationMinutes),
        capacity: 1,
        estimatedMinutes: nominalMinutes,
        duration: String(nominalMinutes) + " minutes",
        status: "Pending",
        vehicleName: vehicleInfo ?? null,
        notes: notes ?? "",
        receipt: false
      }
    }] });
    if (saveError) {
      if (/no longer available|studio block/.test(saveError.message))
        return res.status(409).json({ error: "This time is no longer available. Please choose another." });
      throw saveError;
    }
    const addonsHtml = addonRowsForEmail.length === 0 ? "<em>None</em>" : `<ul>${addonRowsForEmail.map((a) => {
      const qty = a.quantity > 1 ? ` &times;${a.quantity}` : "";
      const price = a.base_price != null ? `${a.base_price.toFixed(2)}\u20AC` : "\u2014";
      const minutes = a.scheduled_minutes;
      const dur = minutes ? ` \u2022 +${minutes}m` : "";
      return `<li>${escapeHtml(a.name)}${qty} \u2014 ${escapeHtml(
        price
      )}${escapeHtml(dur)}</li>`;
    }).join("")}</ul>`;
    const preferredHuman = formatPreferredAt(preferred_at);
    const { dateStr, timeStr } = getDateTimeStrings(preferred_at);
    const addonsTotalPrice = addonRowsForEmail.reduce((sum, a) => {
      const price = a.base_price != null ? a.base_price : 0;
      return sum + price * (a.quantity ?? 1);
    }, 0);
    const totalPrice = (serviceBasePrice != null ? serviceBasePrice : 0) + addonsTotalPrice;
    const estimatedPrice = serviceBasePrice == null && addonRowsForEmail.length === 0 ? null : `${totalPrice.toFixed(2)}\u20AC`;
    const estimatedDuration = totalRequestedDuration ? formatDuration(totalRequestedDuration) : null;
    const { data: adminData, error: adminError } = await resend.emails.send({
      from: FROM,
      to: [ADMIN_TO],
      subject: `New Booking: ${name} \u2014 ${preferredHuman}`,
      html: `<h2>New Booking</h2>
      <ul>
        <li><b>Name:</b> ${escapeHtml(name)}</li>
        <li><b>Email:</b> ${escapeHtml(email)}</li>
        <li><b>Phone:</b> ${escapeHtml(phone)}</li>
        <li><b>Date/Time:</b> ${escapeHtml(preferredHuman)}</li>
        <li><b>Status:</b> pending</li>
        <li><b>Service:</b> ${escapeHtml(serviceName ?? serviceId ?? "\u2014")}</li>
        <li><b>Vehicle:</b> ${escapeHtml(vehicleInfo ?? "\u2014")}</li>
        <li><b>Notes:</b> ${escapeHtml(notes ?? "\u2014")}</li>
        <li><b>Booking ID:</b> ${escapeHtml(booking.id)}</li>
      </ul>
      <h3>Selected Add-ons</h3>
      ${addonsHtml}
      `,
      ...!isAdminBooking ? { replyTo: bookingEmail } : {}
    });
    if (adminError) {
      console.error("Resend ADMIN email error:", adminError);
      return res.status(502).json({
        error: "Failed to send admin email",
        details: adminError
      });
    }
    console.log("Resend ADMIN email sent:", adminData);
    if (!isAdminBooking) {
      const { data: clientData, error: clientError } = await resend.emails.send({
        from: FROM,
        to: [email],
        subject: "Booking Confirmed \u2705 \u2014 Prime Detailing Cholargos",
        html: bookingConfirmationHtml({
          name,
          serviceName: serviceName ?? serviceId ?? "\u2014",
          dateStr: dateStr ?? preferredHuman,
          timeStr: timeStr ?? "\u2014",
          preferredHuman,
          estimatedPrice: estimatedPrice ?? "\u2014",
          estimatedDuration: estimatedDuration ?? "\u2014",
          addonsHtml
        }),
        replyTo: ADMIN_TO
      });
      if (clientError) {
        console.error("Resend CLIENT email error:", clientError);
        return res.status(502).json({
          error: "Failed to send client email",
          details: clientError
        });
      }
      console.log("Resend CLIENT email sent:", clientData);
    }
    return res.status(200).json({ ok: true, booking_id: booking.id });
  } catch (err) {
    console.error("api/book error:", err);
    return res.status(500).json({ error: err?.message || "Internal error" });
  }
}
export {
  handler as default
};
