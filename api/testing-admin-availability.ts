import type { VercelRequest, VercelResponse } from "@vercel/node";
import { serverSupabase, workspaceIdentity } from "../server/testingWorkspaceAuth";
import { bookingWindow, checkStart, publicCatalog, selection } from "../server/testingPublicBooking";
import { getBookingStartTimes } from "../src/lib/bookingDuration";
import { zonedTimeToUtc } from "date-fns-tz";
import { isBookedAt, readBookedWindows } from "../server/bookedWindows";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (process.env.TESTING_WORKSPACE_ENABLED !== "true") return res.status(503).json({ error: "Testing backend is not configured." });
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
    const end = zonedTimeToUtc(date + "T00:00:00", "Europe/Athens").getTime() + 26 * 60 * 60 * 1000;
    const bookedWindows = await readBookedWindows(db, new Date(end).toISOString());
    const slots = await Promise.all(times.map(async (time) => {
      if (!checkStart(date, time, service)) return { time, status: "unavailable" as const, booked: false };
      const window = bookingWindow(date, time, service, addons);
      const booked = isBookedAt(window.preferredAt, bookedWindows);
      const { error } = await db.rpc("testing_workspace_assert_slot", { p_at: window.preferredAt, p_minutes: window.durationMinutes, p_capacity: window.capacity });
      if (error && !/no longer available|studio block/.test(error.message)) throw error;
      return { time, status: error ? booked ? "booked" as const : "unavailable" as const : "available" as const, booked };
    }));
    return res.status(200).json({ slots, times: slots.filter((s) => s.status === "available").map((s) => s.time) });
  } catch {
    return res.status(400).json({ error: "Could not check availability." });
  }
}
