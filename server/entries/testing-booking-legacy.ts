import { bookingServiceCategory } from "../../src/lib/testingBookingAddons";
import type { StudioQuote } from "../../src/lib/studioCatalog";
import { metadata } from "../studioBooking";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { isAdminBookingEmail } from "../../src/lib/bookingContact";
import { makeInternalBookingEmail } from "../internalBookingEmail";
import { notifyBooking } from "../testingNotifications";
import { z } from "zod";
import { serverSupabase, workspaceIdentity } from "../testingWorkspaceAuth";
import { publicCatalog, publicRequest, selection } from "../testingPublicBooking";
import { testingSlots, testingWindow } from "../testingAvailability";
import { readBookedWindows } from "../bookedWindows";
import { addDays, format, parseISO, endOfMonth } from "date-fns";
import { zonedTimeToUtc } from "date-fns-tz";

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
      if (!req.query.date && !req.query.month) return res.status(200).json({ catalog });
      const month = String(req.query.month ?? "");
      const date = String(req.query.date ?? "");
      if ((month && !/^\d{4}-\d{2}$/.test(month)) || (!month && !/^\d{4}-\d{2}-\d{2}$/.test(date)))
        return res.status(400).json({ error: "Invalid date." });
      const first = month ? month + "-01" : date;
      const parsed = parseISO(first);
      if (!Number.isFinite(parsed.getTime()) || format(parsed, "yyyy-MM-dd") !== first) return res.status(400).json({ error: "Invalid date." });
      const { service, addons } = selection(catalog, String(req.query.serviceId ?? ""), String(req.query.addonIds ?? "").split(",").filter(Boolean));
      const minutes = Number(service.duration_min ?? 0) + addons.reduce((sum, a) => sum + Number(a.duration_min ?? 0), 0);
      const last = month ? endOfMonth(parsed) : parsed;
      const before = zonedTimeToUtc(format(addDays(last, Math.ceil(minutes / 720) * 2 + 2), "yyyy-MM-dd") + "T00:00:00", "Europe/Athens");
      const [windows, blocksResult] = await Promise.all([
        readBookedWindows(db, before.toISOString()),
        db.from("admin_block").select("start_at,minutes").lt("start_at", before.toISOString()),
      ]);
      if (blocksResult.error) throw blocksResult.error;
      const blocks = (blocksResult.data ?? []).map(b => ({ start: Date.parse(b.start_at), end: Date.parse(b.start_at) + Number(b.minutes) * 60000 }));
      if (month) {
        const days: Record<string, string> = {};
        for (let d = parsed; d <= last; d = addDays(d, 1)) {
          const key = format(d, "yyyy-MM-dd");
          const slots = testingSlots(key, minutes, windows, blocks);
          const available = slots.filter(s => s.status === "available").length;
          days[key] = available === 0 ? "full" : available < slots.length ? "limited" : "open";
        }
        return res.status(200).json({ days });
      }
      const slots = testingSlots(date, minutes, windows, blocks);
      return res.status(200).json({ slots, times: slots.filter(s => s.status === "available").map(s => s.time) });
    }
    if (req.body?.action === "enquire") {
      const input = publicRequest.omit({ date: true, time: true }).parse(req.body);
      const { service, addons } = selection(catalog, input.serviceId, input.addonIds);
      const paint = service.category ? service.category === "paint" : bookingServiceCategory(service.name) === 1;
      if (!paint) throw new Error("Invalid enquiry service");
      const payload: StudioQuote = {
        ...input,
        created: new Date().toISOString(),
        source: "legacy",
        service: service.name,
        upgrades: addons.map((a) => a.name),
        price: null,
        status: "open",
      };
      const { error } = await metadata(db).upsert(
        { kind: "booking", entity_id: "quote:" + input.requestId, payload },
        { onConflict: "kind,entity_id", ignoreDuplicates: true },
      );
      if (error) throw error;
      return res.status(201).json({ id: input.requestId });
    }
    const input = publicRequest.parse(req.body);
    const { service, addons } = selection(catalog, input.serviceId, input.addonIds);
    const minutes = Number(service.duration_min ?? 0) + addons.reduce((sum, a) => sum + Number(a.duration_min ?? 0), 0);
    if (!testingSlots(input.date, minutes, [], []).some(s => s.time === input.time && s.status === "available"))
      return res.status(400).json({ error: "Choose a valid future appointment time." });
    if (service.category ? service.category === "paint" : bookingServiceCategory(service.name) === 1)
      return res.status(400).json({ error: "Send an enquiry to arrange a vehicle inspection." });
    const window = testingWindow(input.date, input.time, minutes);
    const details = addons.map((a) => ({ id: a.id, name: a.name, price: a.quote ? 0 : Number(a.base_price ?? 0) }));
    const servicePrice = service.quote ? 0 : Number(service.base_price ?? 0);
    const price = servicePrice + details.reduce((sum, a) => sum + a.price, 0);
    const internal = isAdminBookingEmail(input.email);
    const customer = { name: input.name, email: internal ? makeInternalBookingEmail() : input.email.toLowerCase(), phone: input.phone, vehicle: input.vehicle,
      vehicles: [{ id: crypto.randomUUID(), name: input.vehicle, color: "", plate: "", notes: "" }] };
    const booking = { requestId: input.requestId, ...window, durationMinutes: Math.max(1, window.durationMinutes), serviceId: service.id, service: service.name, addons: details.map((a) => a.id), addonDetails: details,
      linkedAddonDetails: details, servicePrice, price, duration: String(service.duration_min ?? 0) + " minutes",
      status: "Pending", vehicleName: input.vehicle, notes: input.notes, receipt: false };
    const { data: result, error } = await db.rpc("testing_workspace_public_book", { p_customer: customer, p_booking: booking });
    if (error) throw error;
    let emailSent = false;
    try { if (result.created) emailSent = await notifyBooking({ name: input.name!, email: internal ? "" : input.email!, phone: input.phone!, vehicle: input.vehicle!,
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
