// /api/book.ts
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { createClient } from "@supabase/supabase-js";
import { Resend } from "resend";
import { randomUUID } from "node:crypto";
import { makeInternalBookingEmail } from "../internalBookingEmail";
import { isAdminBookingEmail, isBookingEmail } from "../../src/lib/bookingContact";
import { formatInTimeZone } from "date-fns-tz";
import { appointmentWindow } from "../../src/lib/bookingSchedule";
import { readBookedWindows } from "../bookedWindows";
import { overlapsWindows } from "../publicBookingAvailability";
import { bookingConfirmationHtml } from "../bookingEmail";
import { qualifiesForChristmasOffer } from "../../src/lib/christmasOffer.js";
import { getBookingStartTimes, isExtraStaffPeriod, scheduledAddonMinutes, scheduledServiceMinutes } from "../../src/lib/bookingDuration.js";

const SUPABASE_URL = process.env.SUPABASE_URL!;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const ADMIN_TO = process.env.ADMIN_EMAIL!;
const FROM = process.env.RESEND_FROM!;
if (!FROM) throw new Error("Missing RESEND_FROM");

const RESEND_API_KEY = process.env.RESEND_API_KEY!;

const resend = new Resend(RESEND_API_KEY);

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

// Basic HTML escaping so user input can't inject HTML into emails
function escapeHtml(s: unknown) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}



function toPlus2Date(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Date(d.getTime() + 2 * 60 * 60 * 1000);
}

function formatPreferredAt(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;

  return new Intl.DateTimeFormat("el-GR", {
    timeZone: "Europe/Athens",
    weekday: "long",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

function getDateTimeStrings(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { dateStr: iso, timeStr: iso };

  return {
    dateStr: new Intl.DateTimeFormat("el-GR", {
      timeZone: "Europe/Athens",
      weekday: "long",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d),
    timeStr: new Intl.DateTimeFormat("el-GR", {
      timeZone: "Europe/Athens",
      hour: "2-digit",
      minute: "2-digit",
    }).format(d),
  };
}

function formatDuration(mins: number) {
  const m = Math.max(0, Math.round(mins));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return `${r} λεπτά`;
  if (r === 0) return `${h} ώρες`;
  return `${h} ώρες ${r} λεπτά`;
}


function getAthensStartMinutes(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Athens",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const hour = Number(parts.find((part) => part.type === "hour")?.value);
  const minute = Number(parts.find((part) => part.type === "minute")?.value);
  return Number.isFinite(hour) && Number.isFinite(minute)
    ? hour * 60 + minute
    : null;
}

function addWorkingDurationMinutes(startMinutes: number, durationMinutes: number) {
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

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST")
    return res.status(405).json({ error: "Method not allowed" });

  try {
    // ---- Validate envs early (fail fast) ----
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
      addons,
    } = (req.body || {}) as {
      name?: string;
      email?: string;
      phone?: string;
      adminBooking?: boolean;
      vehicleInfo?: string | null;
      notes?: string | null;
      preferred_at?: string;
      serviceId?: string | null;
      addonIds?: string[] | null;
      addons?: { id: string; quantity?: number }[] | null;
    };

    if (!name || !email || !phone || !preferred_at) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const isAdminBooking = isAdminBookingEmail(email);
    const isValidEmail = isBookingEmail(email);
    const bookingEmail = isAdminBooking ? makeInternalBookingEmail() : email.trim().toLowerCase();

    if (!isAdminBooking && !isValidEmail) {
      return res.status(400).json({
        error: "Invalid email",
        details: "Provide a valid email address or use admin for admin bookings.",
      });
    }

    // Normalize add-on selection to an array of { id, quantity }
    let normalizedAddons: { id: string; quantity: number }[] = Array.isArray(
      addons,
    )
      ? addons
          .filter((a) => a && typeof a.id === "string")
          .map((a) => ({
            id: a.id,
            quantity: Math.max(1, Number(a.quantity ?? 1)),
          }))
      : Array.isArray(addonIds)
        ? addonIds
            .filter((id): id is string => typeof id === "string")
            .map((id) => ({ id, quantity: 1 }))
        : [];

    const startMinutes = getAthensStartMinutes(preferred_at);
    const appointment = new Date(preferred_at);
    const extraStaff = startMinutes !== null && isExtraStaffPeriod(appointment);
    if (extraStaff && !getBookingStartTimes(appointment).some((time) => {
      const [hour, minute] = time.split(":").map(Number);
      return hour * 60 + minute === startMinutes;
    })) {
      return res.status(400).json({ error: "Invalid appointment start time" });
    }

    // Validate the hard closing time from database durations before creating rows.
    let requestedServiceDuration = 0;
    let christmasOffer = false;
    if (serviceId) {
      const { data: serviceForValidation, error: serviceValidationError } =
        await supabase
          .from("service")
          .select("name, duration_min")
          .eq("id", serviceId)
          .maybeSingle();
      if (serviceValidationError) throw serviceValidationError;
      if (!serviceForValidation) {
        return res.status(400).json({ error: "Invalid service" });
      }
      requestedServiceDuration = Number(serviceForValidation.duration_min ?? 0) || 0;
      christmasOffer = startMinutes !== null &&
        qualifiesForChristmasOffer(serviceForValidation.name, appointment);
    }

    let requestedAddonDuration = 0;
    let complimentaryAddonId: string | undefined;
    let fullProtectionSelected = false;
    if (normalizedAddons.length > 0) {
      const { data: addonsForValidation, error: addonValidationError } =
        await supabase
          .from("addon")
          .select("id, slug, duration_min")
          .in("id", normalizedAddons.map((addon) => addon.id));
      if (addonValidationError) throw addonValidationError;

      const missingAddon = normalizedAddons.some(
        (selected) => !addonsForValidation?.some((addon) => addon.id === selected.id),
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
      const { data: sealant, error: sealantError } = await supabase
        .from("addon")
        .select("id, duration_min, active")
        .eq("slug", "spraySealant")
        .maybeSingle();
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
    if (
      startMinutes === null ||
      addWorkingDurationMinutes(startMinutes, totalRequestedDuration) > 20 * 60
    ) {
      return res.status(400).json({
        error: "Appointment must finish by 20:00",
      });
    }

    if (!serviceId) return res.status(400).json({ error: "Select a service." });
    const { data: serviceRow, error: serviceError } = await supabase.from("service")
      .select("name,base_price,duration_min").eq("id", serviceId).single();
    if (serviceError) throw serviceError;
    const serviceName: string | null = serviceRow.name;
    const serviceBasePrice = serviceRow.base_price == null ? null : Number(serviceRow.base_price);
    type EmailAddon = { id: string; name: string; base_price: number | null; scheduled_minutes: number; quantity: number };
    let addonRowsForEmail: EmailAddon[] = [];
    let nominalAddonMinutes = 0;
    if (normalizedAddons.length) {
      const { data: addonMeta, error } = await supabase.from("addon")
        .select("id,slug,name,base_price,duration_min").in("id", normalizedAddons.map((a) => a.id));
      if (error) throw error;
      addonRowsForEmail = normalizedAddons.map((selected) => {
        const meta = addonMeta?.find((a) => a.id === selected.id);
        if (!meta) throw new Error("Invalid add-on");
        nominalAddonMinutes += Number(meta.duration_min ?? 0) * selected.quantity;
        return { id: meta.id, name: meta.name,
          base_price: meta.id === complimentaryAddonId ? 0 : meta.base_price == null ? null : Number(meta.base_price),
          scheduled_minutes: scheduledAddonMinutes(Number(meta.duration_min ?? 0), extraStaff, meta.slug),
          quantity: selected.quantity };
      });
    }
    const nominalMinutes = requestedServiceDuration + nominalAddonMinutes;
    const date = formatInTimeZone(appointment, "Europe/Athens", "yyyy-MM-dd");
    const time = formatInTimeZone(appointment, "Europe/Athens", "HH:mm");
    if (!Number.isFinite(appointment.getTime()) || appointment.getTime() <= Date.now() ||
        new Date(date + "T12:00:00Z").getUTCDay() === 0 || startMinutes === null ||
        !getBookingStartTimes(date, serviceName?.toLowerCase().includes("maintenance") ?? false)
          .some((slot) => Number(slot.slice(0, 2)) * 60 + Number(slot.slice(3)) === startMinutes) ||
        addWorkingDurationMinutes(startMinutes, nominalMinutes) > 20 * 60) {
      return res.status(400).json({ error: "Choose a valid future appointment time." });
    }
    const window = appointmentWindow(date, time, 0, [], nominalMinutes);
    const windows = await readBookedWindows(supabase, window.occupiedUntil);
    if (overlapsWindows(Date.parse(window.preferredAt), Date.parse(window.occupiedUntil), windows)) {
      return res.status(409).json({ error: "This time is no longer available. Please choose another." });
    }
    const { data: customerId, error: customerError } = await supabase.rpc("testing_workspace_resolve_client", {
      p: { name, email: bookingEmail, phone, vehicle: vehicleInfo ?? "" },
    });
    if (customerError) {
      if (customerError.message.includes("Conflicting client contacts"))
        return res.status(409).json({ error: "The phone and email match different clients." });
      throw customerError;
    }

    const addonDetails = addonRowsForEmail.map((a) => ({
      id: a.id, name: a.name, price: (a.base_price ?? 0) * a.quantity,
    }));
    const booking = { id: randomUUID() };
    // The database checks the slot and writes the booking and its links in one transaction.
    const { error: saveError } = await supabase.rpc("testing_workspace_apply", { p_changes: [{
      kind: "booking", op: "create", id: booking.id, value: {
        id: booking.id, clientId: customerId, serviceId, service: serviceName, addons: addonDetails.map((a) => a.id),
        addonDetails, linkedAddonDetails: addonDetails, servicePrice: serviceBasePrice ?? 0,
        price: (serviceBasePrice ?? 0) + addonDetails.reduce((sum, a) => sum + a.price, 0),
        // The database assertion requires a positive validation interval. occupiedUntil
        // and estimatedMinutes retain the actual duration, including zero.
        ...window, durationMinutes: Math.max(1, window.durationMinutes), capacity: 1,
        estimatedMinutes: nominalMinutes, duration: String(nominalMinutes) + " minutes",
        status: "Pending", vehicleName: vehicleInfo ?? null, notes: notes ?? "", receipt: false,
      },
    }] });
    if (saveError) {
      if (/no longer available|studio block/.test(saveError.message))
        return res.status(409).json({ error: "This time is no longer available. Please choose another." });
      throw saveError;
    }

    const addonsHtml =
      addonRowsForEmail.length === 0
        ? "<em>None</em>"
        : `<ul>${addonRowsForEmail
            .map((a) => {
              const qty = a.quantity > 1 ? ` &times;${a.quantity}` : "";
              const price =
                a.base_price != null ? `${a.base_price.toFixed(2)}€` : "—";
              const minutes = a.scheduled_minutes;
              const dur = minutes ? ` • +${minutes}m` : "";
              return `<li>${escapeHtml(a.name)}${qty} — ${escapeHtml(
                price,
              )}${escapeHtml(dur)}</li>`;
            })
            .join("")}</ul>`;

    // Human datetime (keeps your +2h fix)
    const preferredHuman = formatPreferredAt(preferred_at);

  const { dateStr, timeStr } = getDateTimeStrings(preferred_at);

    // ---- Estimate price & duration (service + addons) ----
    const addonsTotalPrice = addonRowsForEmail.reduce((sum, a) => {
      const price = a.base_price != null ? a.base_price : 0;
      return sum + price * (a.quantity ?? 1);
    }, 0);

    const totalPrice =
      (serviceBasePrice != null ? serviceBasePrice : 0) + addonsTotalPrice;

    const estimatedPrice =
      serviceBasePrice == null && addonRowsForEmail.length === 0
        ? null
        : `${totalPrice.toFixed(2)}€`;

    const estimatedDuration = totalRequestedDuration
      ? formatDuration(totalRequestedDuration)
      : null;

    // -----------------------------
    // 1) Owner notification
    // -----------------------------
    const { data: adminData, error: adminError } = await resend.emails.send({
      from: FROM,
      to: [ADMIN_TO],
      subject: `New Booking: ${name} — ${preferredHuman}`,
      html: `<h2>New Booking</h2>
      <ul>
        <li><b>Name:</b> ${escapeHtml(name)}</li>
        <li><b>Email:</b> ${escapeHtml(email)}</li>
        <li><b>Phone:</b> ${escapeHtml(phone)}</li>
        <li><b>Date/Time:</b> ${escapeHtml(preferredHuman)}</li>
        <li><b>Status:</b> pending</li>
        <li><b>Service:</b> ${escapeHtml(serviceName ?? serviceId ?? "—")}</li>
        <li><b>Vehicle:</b> ${escapeHtml(vehicleInfo ?? "—")}</li>
        <li><b>Notes:</b> ${escapeHtml(notes ?? "—")}</li>
        <li><b>Booking ID:</b> ${escapeHtml(booking.id)}</li>
      </ul>
      <h3>Selected Add-ons</h3>
      ${addonsHtml}
      `,
      ...(!isAdminBooking ? { replyTo: bookingEmail } : {}),
    });

    if (adminError) {
      console.error("Resend ADMIN email error:", adminError);
      // fail so you see it in logs and UI doesn't lie
      return res.status(502).json({
        error: "Failed to send admin email",
        details: adminError,
      });
    }
    console.log("Resend ADMIN email sent:", adminData);

    if (!isAdminBooking) {
      // -----------------------------
      // 2) CLIENT confirmation email
      // -----------------------------
      const { data: clientData, error: clientError } = await resend.emails.send({
        from: FROM,
        to: [email],
        subject: "Booking Confirmed ✅ — Prime Detailing Cholargos",
        html: bookingConfirmationHtml({
          name, serviceName: serviceName ?? serviceId ?? "—", dateStr: dateStr ?? preferredHuman,
          timeStr: timeStr ?? "—", preferredHuman, estimatedPrice: estimatedPrice ?? "—",
          estimatedDuration: estimatedDuration ?? "—", addonsHtml,
        }),
        replyTo: ADMIN_TO,
      });

      if (clientError) {
        console.error("Resend CLIENT email error:", clientError);
        return res.status(502).json({
          error: "Failed to send client email",
          details: clientError,
        });
      }
      console.log("Resend CLIENT email sent:", clientData);
    }

    return res.status(200).json({ ok: true, booking_id: booking.id });
  } catch (err: any) {
    console.error("api/book error:", err);
    return res.status(500).json({ error: err?.message || "Internal error" });
  }
}
