import { Resend } from "resend";
import { formatInTimeZone, zonedTimeToUtc } from "date-fns-tz";
import { bookingConfirmationHtml } from "./bookingEmail";
import { OWNER_EMAIL, isInternalBookingEmail } from "../src/lib/bookingContact";

const escape = (v: unknown) => String(v ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");
function durationLabel(minutes: number) {
  const hours = Math.floor(minutes / 60), rest = Math.round(minutes % 60);
  return [hours ? hours + " ώρες" : "", rest ? rest + " λεπτά" : ""].filter(Boolean).join(" ") || "—";
}
export async function notifyBooking(input: {
  name: string; email: string; phone: string; vehicle: string; notes: string;
  date: string; time: string; service: string; addons: string[]; confirmed?: boolean;
  price?: number; durationMinutes?: number; id?: string; suppressClient?: boolean;
}) {
  const { RESEND_API_KEY, RESEND_FROM } = process.env;
  if (!RESEND_API_KEY || !RESEND_FROM) return false;
  const resend = new Resend(RESEND_API_KEY);
  const at = zonedTimeToUtc(input.date + "T" + input.time + ":00", "Europe/Athens");
  const dateStr = formatInTimeZone(at, "Europe/Athens", "EEEE, dd/MM/yyyy");
  const timeStr = formatInTimeZone(at, "Europe/Athens", "HH:mm");
  const preferredHuman = dateStr + " " + timeStr;
  const recipient = isInternalBookingEmail(input.email) ? "" : input.email.trim();
  const addonsHtml = input.addons.length ? "<ul>" + input.addons.map((a) => "<li>" + escape(a) + "</li>").join("") + "</ul>" : "<em>None</em>";
  const summary = `<ul><li><b>Name:</b> ${escape(input.name)}</li><li><b>Email:</b> ${escape(input.email || "—")}</li>
    <li><b>Phone:</b> ${escape(input.phone)}</li><li><b>Date/Time:</b> ${escape(preferredHuman)}</li>
    <li><b>Status:</b> ${input.confirmed ? "confirmed" : "pending"}</li><li><b>Service:</b> ${escape(input.service)}</li>
    <li><b>Vehicle:</b> ${escape(input.vehicle)}</li><li><b>Notes:</b> ${escape(input.notes)}</li><li><b>Booking ID:</b> ${escape(input.id)}</li></ul>
    <h3>Selected Add-ons</h3>${addonsHtml}`;
  const messages = [resend.emails.send({ from: RESEND_FROM, to: OWNER_EMAIL,
    subject: `New Booking: ${input.name} — ${preferredHuman}`, html: "<h2>New Booking</h2>" + summary,
    ...(recipient ? { replyTo: recipient } : {}) })];
  if (recipient && !input.suppressClient && recipient.toLowerCase() !== OWNER_EMAIL.toLowerCase()) {
    const html = input.confirmed ? bookingConfirmationHtml({
      name: input.name, serviceName: input.service, dateStr, timeStr, preferredHuman,
      estimatedPrice: input.price === undefined ? "—" : input.price.toFixed(2) + "€",
      estimatedDuration: input.durationMinutes ? durationLabel(input.durationMinutes) : "—", addonsHtml,
    }) : `<p>Thank you, ${escape(input.name)}. Your request is awaiting confirmation.</p>${summary}`;
    messages.push(resend.emails.send({ from: RESEND_FROM, to: recipient,
      subject: input.confirmed ? "Booking Confirmed ✅ — Prime Detailing Cholargos" : "Prime Detailing appointment request",
      html, replyTo: OWNER_EMAIL }));
  }
  const results = await Promise.allSettled(messages);
  return results.every((r) => r.status === "fulfilled" && !r.value.error);
}
