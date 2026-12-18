import type { VercelRequest, VercelResponse } from "@vercel/node";
import { notifyBooking } from "../testingNotifications";
import { z } from "zod";
import { serverSupabase, workspaceIdentity } from "../testingWorkspaceAuth";
import { bookingWindow, checkStart, publicCatalog, publicRequest, selection } from "../testingPublicBooking";
import { getBookingStartTimes } from "../../src/lib/bookingDuration.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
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
      const { service, addons } = selection(catalog, String(req.query.serviceId ?? ""), String(req.query.addonIds ?? "").split(",").filter(Boolean));
      const times = getBookingStartTimes(date, bookingServiceCategoryForMaintenance(service.name)).filter((t) => checkStart(date, t, service));
      const available = await Promise.all(times.map(async (time) => {
        const window = bookingWindow(date, time, service, addons);
        const { error } = await db.rpc("testing_workspace_assert_slot", { p_at: window.preferredAt, p_minutes: Math.max(1, window.durationMinutes), p_capacity: window.capacity });
        if (error && !/no longer available|studio block/.test(error.message)) throw error;
        return error ? null : time;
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
    const customer = { name: input.name, email: input.email.toLowerCase(), phone: input.phone, vehicle: input.vehicle,
      vehicles: [{ id: crypto.randomUUID(), name: input.vehicle, color: "", plate: "", notes: "" }] };
    const booking = { requestId: input.requestId, ...window, durationMinutes: Math.max(1, window.durationMinutes), serviceId: service.id, service: service.name, addons: details.map((a) => a.id), addonDetails: details,
      linkedAddonDetails: details, servicePrice, price, duration: String(service.duration_min ?? 0) + " minutes",
      status: "Pending", vehicleName: input.vehicle, notes: input.notes, receipt: false };
    const { data: result, error } = await db.rpc("testing_workspace_public_book", { p_customer: customer, p_booking: booking });
    if (error) throw error;
    let emailSent = false;
    try { if (result.created) emailSent = await notifyBooking({ name: input.name!, email: input.email!, phone: input.phone!, vehicle: input.vehicle!,
      notes: input.notes ?? "", date: input.date!, time: input.time!, service: service.name, addons: details.map((a) => a.name) }); } catch { /* Booking is already saved. */ }
    return res.status(result.created ? 201 : 200).json({ id: result.id, emailSent });
  } catch (error) {
    const message = error instanceof Error ? error.message : String((error as { message?: string })?.message ?? "");
    if (/no longer available|studio block/.test(message)) return res.status(409).json({ error: "That time is no longer available. Please choose another." });
    if (error instanceof z.ZodError || message.startsWith("Invalid")) return res.status(400).json({ error: "Check the appointment details." });
    console.error("Testing booking request failed", message);
    return res.status(500).json({ error: "Could not complete the booking request." });
  }
}
function bookingServiceCategoryForMaintenance(name: string) {
  return ["Exterior Maintenance Wash", "Complete Maintenance Detail"].includes(name);
}
