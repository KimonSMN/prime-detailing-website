import type { VercelRequest, VercelResponse } from "@vercel/node";
import { serverSupabase, workspaceIdentity } from "../testingWorkspaceAuth";
import { bookingWindow, checkStart, publicCatalog, selection } from "../testingPublicBooking";
import { getBookingStartTimes } from "../../src/lib/bookingDuration";
import { isBookedDuring, readBookedWindows } from "../bookedWindows";
import { studioMonth } from "../studioBooking";
import { appointmentWindow } from "../testingSchedule";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed." });
  try {
    const identity = await workspaceIdentity(req);
    if (identity?.role !== "admin") return res.status(403).json({ error: "Admin access required." });
    if (typeof req.query.month === "string") {
      const raw = req.query.durationMinutes;
      if (typeof raw !== "string" || !/^\d+$/.test(raw) || Number(raw) < 1 || Number(raw) > 100000)
        return res.status(400).json({ error: "Invalid duration." });
      const days = await studioMonth(serverSupabase(), req.query.month, Number(raw), true);
      return res.status(200).json({ days });
    }
    const date = String(req.query.date ?? "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ error: "Invalid date." });
    const db = serverSupabase();
    const custom = req.query.customMinutes !== undefined;
    const rawMinutes = custom ? req.query.customMinutes : req.query.durationMinutes;
    if (
      rawMinutes !== undefined &&
      (typeof rawMinutes !== "string" ||
        !/^\d+$/.test(rawMinutes) ||
        Number(rawMinutes) < 1 ||
        Number(rawMinutes) > 100000)
    )
      return res.status(400).json({ error: "Invalid duration." });
    const minutes = rawMinutes === undefined ? undefined : Number(rawMinutes);
    const customService = { name: "Custom service", duration_min: 0 };
    const { service, addons } = custom
      ? { service: customService, addons: [] }
      : selection(
          await publicCatalog(db, true),
          String(req.query.serviceId ?? ""),
          String(req.query.addonIds ?? "")
            .split(",")
            .filter(Boolean),
        );
    const maintenance = ["Exterior Maintenance Wash", "Complete Maintenance Detail"].includes(service.name);
    const times = getBookingStartTimes(date, maintenance);
    const candidates = times.map((time) => ({
      time,
      window: !checkStart(date, time, service)
        ? null
        : minutes !== undefined
          ? appointmentWindow(date, time, 0, [], minutes)
          : bookingWindow(date, time, service, addons),
    }));
    const ends = candidates.flatMap((c) => (c.window ? [Date.parse(c.window.occupiedUntil)] : []));
    const bookedWindows = ends.length ? await readBookedWindows(db, new Date(Math.max(...ends) + 1).toISOString()) : [];
    const slots = await Promise.all(
      candidates.map(async ({ time, window }) => {
        if (!window) return { time, status: "unavailable" as const, booked: false };
        // Show the entire occupied interval even when extra staffing permits an override.
        if (isBookedDuring(window.preferredAt, window.occupiedUntil, bookedWindows))
          return { time, status: "booked" as const, booked: true };
        const { error } = await db.rpc("testing_workspace_assert_slot", {
          p_at: window.preferredAt,
          p_minutes: Math.max(1, window.durationMinutes),
          p_capacity: window.capacity,
        });
        if (error && !/no longer available|studio block/.test(error.message)) throw error;
        return { time, status: error ? ("unavailable" as const) : ("available" as const), booked: false };
      }),
    );
    return res.status(200).json({ slots, times: slots.filter((s) => s.status === "available").map((s) => s.time) });
  } catch {
    return res.status(400).json({ error: "Could not check availability." });
  }
}
