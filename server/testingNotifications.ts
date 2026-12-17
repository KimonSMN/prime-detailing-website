import { Resend } from "resend";

const escape = (v: unknown) => String(v ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
export async function notifyBooking(input: {
  name: string; email: string; phone: string; vehicle: string; notes: string;
  date: string; time: string; service: string; addons: string[]; confirmed?: boolean;
}) {
  const { RESEND_API_KEY, RESEND_FROM, ADMIN_EMAIL } = process.env;
  if (!RESEND_API_KEY || !RESEND_FROM || !ADMIN_EMAIL) return false;
  const resend = new Resend(RESEND_API_KEY);
  const summary = `<p>${escape(input.service)} · ${escape(input.date)} ${escape(input.time)} (Athens)</p><p>${escape(input.vehicle)}</p><p>${escape(input.addons.join(", ") || "No enhancements")}</p>`;
  const results = await Promise.allSettled([
    resend.emails.send({ from: RESEND_FROM, to: input.email, subject: "Prime Detailing appointment request", html: `<p>Thank you, ${escape(input.name)}. ${input.confirmed ? "Your appointment is confirmed." : "Your request is awaiting confirmation."}</p>${summary}` }),
    resend.emails.send({ from: RESEND_FROM, to: ADMIN_EMAIL, subject: "New appointment request", html: `<p>${escape(input.name)} · ${escape(input.email)} · ${escape(input.phone)}</p>${summary}<p>${escape(input.notes)}</p>` }),
  ]);
  return results.every((r) => r.status === "fulfilled" && !r.value.error);
}
