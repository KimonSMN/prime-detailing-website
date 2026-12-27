import legacyBooking from "./testing-booking-legacy";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { z } from "zod";
import { isAdminBookingEmail } from "../../src/lib/bookingContact";
import {
  bookingEstimate,
  priceFor,
  published,
  sizes,
  studioSchema,
  type StudioQuote,
} from "../../src/lib/studioCatalog";
import { makeInternalBookingEmail } from "../internalBookingEmail";
import { notifyBooking } from "../testingNotifications";
import { serverSupabase, workspaceIdentity } from "../testingWorkspaceAuth";
import {
  catalogKey,
  createQuote,
  decisionSchema,
  metadata,
  readStudio,
  requestSchema,
  studioTimes,
  studioMonth,
} from "../studioBooking";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.query.legacy === "1") return legacyBooking(req, res);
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
        const { data, error } = await metadata(db)
          .select("payload")
          .eq("kind", "booking")
          .like("entity_id", "quote:%")
          .eq("payload->>status", "open")
          .order("updated_at", { ascending: true });
        if (error) throw error;
        return res.status(200).json({ catalog, revision, quotes: data.map((q) => q.payload) });
      }
      if (!req.query.date && !req.query.month) return res.status(200).json({ catalog: published(catalog), revision });
      const selection = bookingEstimate(
        catalog,
        String(req.query.serviceId),
        z.enum(sizes).optional().parse(req.query.size),
        String(req.query.addonIds ?? "")
          .split(",")
          .filter(Boolean),
      );
      if (req.query.month) {
        if (!selection.canUseCalendar) throw new Error("Invalid appointment");
        const days = await studioMonth(db, String(req.query.month), selection.calendarMinutes);
        return res.status(200).json({ days });
      }
      if (!selection.bookable) throw new Error("Invalid appointment");
      const slots = await studioTimes(db, String(req.query.date), selection.minutes!);
      return res.status(200).json({ slots: slots.map(({ time, until }) => ({ time, until })) });
    }
    const body = req.body;
    if (body?.action === "save") {
      if (body.revision !== revision) return stale();
      const next = studioSchema.parse(body.catalog);
      const { data, error } = await metadata(db)
        .update({ payload: next, updated_at: new Date().toISOString() })
        .eq("kind", "catalog")
        .eq("entity_id", catalogKey)
        .eq("updated_at", revision)
        .select("updated_at")
        .maybeSingle();
      if (error) throw error;
      return data ? res.status(200).json({ revision: data.updated_at }) : stale();
    }

    const manual = body?.action === "schedule" || body?.action === "close";
    const decision = manual ? decisionSchema.parse(body) : undefined;
    const updateStatus = async (quote: StudioQuote, status: StudioQuote["status"]) => {
      const { error } = await metadata(db)
        .update({ payload: { ...quote, status }, updated_at: new Date().toISOString() })
        .eq("kind", "booking")
        .eq("entity_id", "quote:" + quote.requestId)
        .eq("payload->>status", "open");
      if (error) throw error;
    };
    let input: z.infer<typeof requestSchema>;
    let quote: StudioQuote | undefined;
    if (decision) {
      const { data, error } = await metadata(db)
        .select("payload")
        .eq("kind", "booking")
        .eq("entity_id", "quote:" + decision.requestId)
        .maybeSingle();
      if (error) throw error;
      if (data?.payload.status !== "open") return res.status(409).json({ error: "This enquiry is no longer open." });
      quote = data.payload as StudioQuote;
      if (decision.action === "close") {
        await updateStatus(quote, "closed");
        return res.status(200).json({ id: quote.requestId });
      }
      input = requestSchema.parse({ ...quote, action: "book", revision, date: decision.date, time: decision.time });
    } else {
      input = requestSchema.parse(body);
      if (input.revision !== revision) return stale();
    }
    const archivedSelection =
      quote &&
      catalog.items.some((item) => item.archived && (item.id === quote.serviceId || quote.addonIds.includes(item.id)));
    const savedSelection = quote?.source === "legacy" || archivedSelection ? quote : undefined;
    const selection = savedSelection
      ? undefined
      : bookingEstimate(catalog, input.serviceId, input.size, input.addonIds);
    const serviceName = savedSelection?.service ?? selection!.service.name;
    if (input.action === "quote") {
      if (input.date || input.time) {
        if (!selection?.canUseCalendar || !input.date || !input.time) throw new Error("Invalid appointment");
        const slots = await studioTimes(db, input.date, selection.calendarMinutes);
        if (!slots.some((slot) => slot.time === input.time))
          return res.status(409).json({ error: "That time is no longer available. Please choose another." });
      }
      const payload = createQuote(input, selection!);
      const { error } = await metadata(db).upsert(
        { kind: "booking", entity_id: "quote:" + input.requestId, payload },
        { onConflict: "kind,entity_id", ignoreDuplicates: true },
      );
      if (error) throw error;
      return res.status(201).json({ id: input.requestId });
    }
    const minutes = decision ? decision.minutes : selection?.minutes;
    const price = decision ? decision.price : selection?.price;
    if ((!manual && !selection?.bookable) || !minutes || price == null || !input.date || !input.time)
      throw new Error("Invalid appointment");
    const slot = (await studioTimes(db, input.date, minutes, manual)).find((s) => s.time === input.time);
    if (!slot) return res.status(409).json({ error: "That time is no longer available. Please choose another." });
    const details = savedSelection
      ? input.addonIds.map((id, i) => ({ id, name: savedSelection.upgrades[i], price: 0 }))
      : selection!.addons.map((a) => ({
          id: a.id,
          name: a.name,
          price: (input.size ? priceFor(a, input.size) : a.sizes ? Math.min(...a.sizes) : a.price) ?? 0,
        }));
    const internal = isAdminBookingEmail(input.email);
    const customer = {
      name: input.name,
      email: internal ? makeInternalBookingEmail() : input.email.toLowerCase(),
      phone: input.phone,
      vehicle: input.vehicle,
      vehicles: [{ id: crypto.randomUUID(), name: input.vehicle, color: "", plate: "", notes: "" }],
    };
    // Use the CRM's custom booking representation. Studio slugs are not legacy service UUIDs.
    const booking = {
      requestId: input.requestId,
      ...slot,
      estimatedMinutes: minutes,
      service: serviceName,
      ...(quote?.source !== "legacy" && { studioServiceId: input.serviceId }),
      vehicleSize: input.size,
      addons: input.addonIds,
      addonDetails: details,
      linkedAddonDetails: [],
      price,
      duration: minutes + " minutes",
      status: "Pending",
      vehicleName: input.vehicle,
      notes: [input.size && "Vehicle size " + input.size, input.notes].filter(Boolean).join("\n"),
      receipt: false,
    };
    const { data: result, error } = await db.rpc("testing_workspace_public_book", {
      p_customer: customer,
      p_booking: booking,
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
          addons: details.map((a) => a.name),
        });
    } catch {
      /* Booking is already saved. */
    }
    return res.status(result.created ? 201 : 200).json({ id: result.id, emailSent });
  } catch (error) {
    const message = error instanceof Error ? error.message : String((error as { message?: string })?.message ?? "");
    if (/no longer available|studio block/.test(message))
      return res.status(409).json({ error: "That time is no longer available. Please choose another." });
    if (error instanceof z.ZodError || message.startsWith("Invalid"))
      return res.status(400).json({ error: "Check the submitted details." });
    console.error("Testing booking request failed", message);
    return res.status(500).json({ error: "Could not complete the request." });
  }
}
